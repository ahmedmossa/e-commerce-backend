/**
 * ============================================================================
 * File: controllers/user.controller.js
 * Track: Track 03 - User Profiles, Address Book & Users Management
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Controller handlers for authenticated user profile retrieval and
 *              updates, shipping address book CRUD operations, and documented
 *              `/users` management endpoints (`/add`, `/all`, `/:id`) with
 *              strict field allowlisting and role/ownership authorization.
 * ============================================================================
 */

import mongoose from 'mongoose';
import User from '../models/User.model.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const MAX_ADDRESSES = 10;

const ALLOWED_PROFILE_FIELDS = Object.freeze(['username', 'phone', 'avatar']);

const ALLOWED_ADMIN_USER_UPDATE_FIELDS = Object.freeze([
  'username',
  'phone',
  'avatar',
  'role',
  'isVerified',
]);

const ALLOWED_ADDRESS_FIELDS = Object.freeze([
  'label',
  'fullName',
  'phone',
  'country',
  'city',
  'street',
  'address',
  'postalCode',
  'isDefault',
]);

/**
 * Resolves and validates the authenticated user's identifier from `req.user`.
 *
 * @param {import('express').Request} req - Express request object.
 * @returns {string} Authenticated user ID.
 */
const resolveUserId = (req) => {
  const userId = req.user?._id ?? req.user?.id;
  if (!userId) {
    throw new ApiError('Unauthorized access', 401);
  }
  return String(userId);
};

/**
 * Validates whether a given string is a valid 24-hex MongoDB ObjectId.
 *
 * @param {string} id - Candidate identifier.
 * @param {string} [label='ID'] - Entity name for error reporting.
 */
const assertValidObjectId = (id, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(`Invalid ${label} format`, 400);
  }
};

/**
 * Picks only explicitly allowed, defined properties from a plain object.
 *
 * @param {Record<string, unknown>} source - Untrusted input object.
 * @param {readonly string[]} allowedKeys - Allowlisted property names.
 * @returns {Record<string, unknown>} Sanitized key-value map.
 */
const pickAllowedFields = (source = {}, allowedKeys = []) => {
  const sanitized = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      sanitized[key] = source[key];
    }
  }
  return sanitized;
};

/**
 * Formats a User document into a clean, safe response object.
 *
 * @param {import('mongoose').Document & Record<string, any>} user - Mongoose User document.
 * @returns {Record<string, unknown>} Safe user representation.
 */
const sanitizeUser = (user) => ({
  id: user._id,
  username: user.username,
  email: user.email,
  phone: user.phone ?? null,
  avatar: user.avatar ?? null,
  role: user.role,
  isVerified: Boolean(user.isVerified),
  addresses: user.addresses ?? [],
  createdAt: user.createdAt,
});

/**
 * Normalizes `isDefault` flags across the user's saved addresses:
 * - If addresses exist and none is marked default, promotes index 0 to default.
 * - If multiple addresses are marked default, keeps the first one and unsets others.
 *
 * @param {string} userId - Authenticated user ID.
 * @returns {Promise<Array<Record<string, any>>>} Normalized addresses array.
 */
const normalizeDefaultAddress = async (userId) => {
  const user = await User.findById(userId).select('addresses');
  if (!user) {
    return [];
  }

  const addresses = user.addresses ?? [];
  if (addresses.length === 0) {
    return addresses;
  }

  const defaults = addresses.filter((addr) => Boolean(addr.isDefault));

  if (defaults.length === 0) {
    addresses[0].isDefault = true;
    await user.save();
    return user.addresses;
  }

  if (defaults.length > 1) {
    const primaryId = String(defaults[0]._id);
    let changed = false;

    for (const addr of addresses) {
      const shouldBeDefault = String(addr._id) === primaryId;
      if (Boolean(addr.isDefault) !== shouldBeDefault) {
        addr.isDefault = shouldBeDefault;
        changed = true;
      }
    }

    if (changed) {
      await user.save();
    }
  }

  return user.addresses;
};

// ─────────────────────────────────────────────────────────────────────────────
// Profile Endpoints
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Retrieves the authenticated user's profile.
 * Route: GET /users/profile
 *
 * @type {import('express').RequestHandler}
 */
export const getProfile = asyncHandler(async (req, res) => {
  const userId = resolveUserId(req);
  const user = await User.findById(userId);

  if (!user) {
    throw new ApiError('User not found', 404);
  }

  res.status(200).json({
    success: true,
    data: sanitizeUser(user),
  });
});

/**
 * Updates allowed profile attributes (`username`, `phone`, `avatar`) for the current user.
 * Route: PATCH /users/profile
 *
 * @type {import('express').RequestHandler}
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const userId = resolveUserId(req);
  const updates = pickAllowedFields(req.body, ALLOWED_PROFILE_FIELDS);

  if (Object.keys(updates).length === 0) {
    throw new ApiError('At least one valid profile field must be provided', 400);
  }

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  );

  if (!updatedUser) {
    throw new ApiError('User not found', 404);
  }

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: sanitizeUser(updatedUser),
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Address Book Endpoints
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Lists all shipping addresses saved on the authenticated user's account.
 * Route: GET /users/addresses
 *
 * @type {import('express').RequestHandler}
 */
export const getAddresses = asyncHandler(async (req, res) => {
  const userId = resolveUserId(req);
  const user = await User.findById(userId).select('addresses');

  if (!user) {
    throw new ApiError('User not found', 404);
  }

  const addresses = user.addresses ?? [];

  res.status(200).json({
    success: true,
    results: addresses.length,
    data: addresses,
  });
});

/**
 * Adds a new shipping address to the authenticated user's address book.
 * Automatically sets the first address as default, or promotes the new address
 * when `isDefault: true` is requested.
 * Route: POST /users/addresses
 *
 * @type {import('express').RequestHandler}
 */
export const addAddress = asyncHandler(async (req, res) => {
  const userId = resolveUserId(req);
  const payload = pickAllowedFields(req.body, ALLOWED_ADDRESS_FIELDS);

  const user = await User.findById(userId).select('addresses');
  if (!user) {
    throw new ApiError('User not found', 404);
  }

  const currentAddresses = user.addresses ?? [];
  if (currentAddresses.length >= MAX_ADDRESSES) {
    throw new ApiError(`You can save up to ${MAX_ADDRESSES} addresses only`, 400);
  }

  const makeDefault = payload.isDefault === true || currentAddresses.length === 0;

  if (makeDefault && currentAddresses.length > 0) {
    await User.updateOne(
      { _id: userId },
      { $set: { 'addresses.$[].isDefault': false } }
    );
  }

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $push: { addresses: { ...payload, isDefault: makeDefault } } },
    { returnDocument: 'after', runValidators: true }
  ).select('addresses');

  if (!updatedUser) {
    throw new ApiError('User not found', 404);
  }

  const createdAddress = updatedUser.addresses[updatedUser.addresses.length - 1];

  res.status(201).json({
    success: true,
    message: 'Address added successfully',
    data: createdAddress,
  });
});

/**
 * Updates an existing shipping address belonging to the authenticated user.
 * Route: PATCH /users/addresses/:addressId
 *
 * @type {import('express').RequestHandler}
 */
export const updateAddress = asyncHandler(async (req, res) => {
  const userId = resolveUserId(req);
  const { addressId } = req.params;

  assertValidObjectId(addressId, 'address ID');

  const updates = pickAllowedFields(req.body, ALLOWED_ADDRESS_FIELDS);
  if (Object.keys(updates).length === 0) {
    throw new ApiError('At least one valid address field must be provided', 400);
  }

  const user = await User.findById(userId).select('addresses');
  if (!user) {
    throw new ApiError('User not found', 404);
  }

  if (!user.addresses.id(addressId)) {
    throw new ApiError('Address not found', 404);
  }

  if (updates.isDefault === true) {
    await User.updateOne(
      { _id: userId },
      { $set: { 'addresses.$[].isDefault': false } }
    );
  }

  const setPayload = {};
  for (const [key, value] of Object.entries(updates)) {
    setPayload[`addresses.$.${key}`] = value;
  }

  const updatedUser = await User.findOneAndUpdate(
    { _id: userId, 'addresses._id': addressId },
    { $set: setPayload },
    { returnDocument: 'after', runValidators: true }
  ).select('addresses');

  if (!updatedUser) {
    throw new ApiError('Address not found', 404);
  }

  const normalizedAddresses = await normalizeDefaultAddress(userId);
  const updatedAddress = normalizedAddresses.find(
    (addr) => String(addr._id) === String(addressId)
  );

  if (!updatedAddress) {
    throw new ApiError('Address not found', 404);
  }

  res.status(200).json({
    success: true,
    message: 'Address updated successfully',
    data: updatedAddress,
  });
});

/**
 * Removes a shipping address from the authenticated user's address book
 * and ensures another address becomes default if needed.
 * Route: DELETE /users/addresses/:addressId
 *
 * @type {import('express').RequestHandler}
 */
export const deleteAddress = asyncHandler(async (req, res) => {
  const userId = resolveUserId(req);
  const { addressId } = req.params;

  assertValidObjectId(addressId, 'address ID');

  const user = await User.findById(userId).select('addresses');
  if (!user) {
    throw new ApiError('User not found', 404);
  }

  if (!user.addresses.id(addressId)) {
    throw new ApiError('Address not found', 404);
  }

  const pulledUser = await User.findByIdAndUpdate(
    userId,
    { $pull: { addresses: { _id: addressId } } },
    { returnDocument: 'after' }
  ).select('addresses');

  if (!pulledUser) {
    throw new ApiError('User not found', 404);
  }

  const remainingAddresses = await normalizeDefaultAddress(userId);

  res.status(200).json({
    success: true,
    message: 'Address deleted successfully',
    results: remainingAddresses.length,
    data: remainingAddresses,
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Users Management Endpoints (Documented `/users` Contract)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Creates a new user account from the admin panel.
 * Route: POST /users/add
 * Access: Admin
 *
 * @type {import('express').RequestHandler}
 */
export const addUser = asyncHandler(async (req, res) => {
  const { username, email, password, phone, avatar, role, isVerified } = req.body;

  if (!username || !email || !password) {
    throw new ApiError('username, email, and password are required', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError('Email is already registered', 409);
  }

  const createdUser = await User.create({
    username: String(username).trim(),
    email: normalizedEmail,
    password: String(password),
    ...(phone !== undefined ? { phone } : {}),
    ...(avatar !== undefined ? { avatar } : {}),
    ...(role !== undefined ? { role } : {}),
    isVerified: isVerified !== undefined ? Boolean(isVerified) : true,
  });

  res.status(201).json({
    success: true,
    message: 'User created successfully',
    data: sanitizeUser(createdUser),
  });
});

/**
 * Retrieves all registered users with pagination and optional role/search filters.
 * Route: GET /users/all
 * Access: Admin
 *
 * @type {import('express').RequestHandler}
 */
export const getAllUsers = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.role && ['customer', 'admin'].includes(req.query.role)) {
    filter.role = req.query.role;
  }
  if (req.query.search && String(req.query.search).trim()) {
    const keyword = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { username: { $regex: keyword, $options: 'i' } },
      { email: { $regex: keyword, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: users.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: users.map(sanitizeUser),
  });
});

/**
 * Retrieves a single user by ID.
 * Route: GET /users/:id
 * Access: Admin
 *
 * @type {import('express').RequestHandler}
 */
export const getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertValidObjectId(id, 'user ID');

  const user = await User.findById(id);
  if (!user) {
    throw new ApiError('User not found', 404);
  }

  res.status(200).json({
    success: true,
    data: sanitizeUser(user),
  });
});

/**
 * Updates user data by ID (allowed for the account owner or an admin).
 * Route: PATCH /users/:id
 * Access: User (owner) / Admin
 *
 * @type {import('express').RequestHandler}
 */
export const updateUserById = asyncHandler(async (req, res) => {
  const requesterId = resolveUserId(req);
  const { id } = req.params;
  assertValidObjectId(id, 'user ID');

  const isAdmin = req.user?.role === 'admin';
  const isOwner = requesterId === String(id);

  if (!isAdmin && !isOwner) {
    throw new ApiError('You do not have permission to update this user', 403);
  }

  if (Object.prototype.hasOwnProperty.call(req.body, 'password')) {
    throw new ApiError('Use the password reset or change-password endpoints to update password', 400);
  }

  const allowedKeys = isAdmin ? ALLOWED_ADMIN_USER_UPDATE_FIELDS : ALLOWED_PROFILE_FIELDS;
  const updates = pickAllowedFields(req.body, allowedKeys);

  if (Object.keys(updates).length === 0) {
    throw new ApiError('At least one valid user field must be provided', 400);
  }

  if (isAdmin && isOwner && updates.role && updates.role !== req.user.role) {
    throw new ApiError('You cannot change your own role', 400);
  }

  const updatedUser = await User.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  );

  if (!updatedUser) {
    throw new ApiError('User not found', 404);
  }

  res.status(200).json({
    success: true,
    message: 'User updated successfully',
    data: sanitizeUser(updatedUser),
  });
});

/**
 * Deletes a user account by ID from the admin panel.
 * Route: DELETE /users/:id
 * Access: Admin
 *
 * @type {import('express').RequestHandler}
 */
export const deleteUserById = asyncHandler(async (req, res) => {
  const requesterId = resolveUserId(req);
  const { id } = req.params;
  assertValidObjectId(id, 'user ID');

  if (requesterId === String(id)) {
    throw new ApiError('You cannot delete your own account', 400);
  }

  const deletedUser = await User.findByIdAndDelete(id);
  if (!deletedUser) {
    throw new ApiError('User not found', 404);
  }

  res.status(200).json({
    success: true,
    message: 'User deleted successfully',
  });
});