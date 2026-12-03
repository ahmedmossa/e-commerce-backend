/**
 * ============================================================================
 * File: controllers/user.controller.js
 * Track: Track 03 - User Profiles & Address Book
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Controller handlers for authenticated user profile retrieval and
 *              updates, plus shipping address book CRUD operations with strict
 *              field allowlisting and default-address consistency guarantees.
 * ============================================================================
 */

import mongoose from 'mongoose';
import User from '../models/User.model.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const MAX_ADDRESSES = 10;

const ALLOWED_PROFILE_FIELDS = Object.freeze(['username', 'phone', 'avatar']);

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
    { new: true, runValidators: true }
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
    { new: true, runValidators: true }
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
    { new: true, runValidators: true }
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
    { new: true }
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