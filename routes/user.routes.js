/**
 * ============================================================================
 * File: routes/user.routes.js
 * Track: Track 03 - User Profiles, Address Book & Users Management
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Express router defining authenticated endpoints for managing the
 *              current user's profile, shipping address book, and documented
 *              `/users` CRUD routes (`/add`, `/all`, `/:id`), wired with Joi
 *              request validation, role checks, and controller handlers.
 * Mounted at: /users (in index.js)
 * ============================================================================
 */

import express from 'express';
import authMiddleware, { allowedTo } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validator.middleware.js';
import {
  getProfile,
  updateProfile,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  addUser,
  getAllUsers,
  getUserById,
  updateUserById,
  deleteUserById,
} from '../controllers/user.controller.js';
import {
  updateProfileSchema,
  addAddressSchema,
  updateAddressSchema,
  addressIdParamSchema,
  userIdParamSchema,
  addUserSchema,
  updateUserByIdSchema,
} from '../validations/user.validation.js';

const router = express.Router();

// Protect all /users routes
router.use(authMiddleware);

/**
 * Profile endpoints:
 * - GET   /users/profile  -> Fetch authenticated user's profile
 * - PATCH /users/profile  -> Update authenticated user's profile fields
 */
router
  .route('/profile')
  .get(getProfile)
  .patch(validate(updateProfileSchema, 'body'), updateProfile);

/**
 * Address book collection endpoints:
 * - GET  /users/addresses -> List all saved shipping addresses
 * - POST /users/addresses -> Add a new shipping address
 */
router
  .route('/addresses')
  .get(getAddresses)
  .post(validate(addAddressSchema, 'body'), addAddress);

/**
 * Single address item endpoints:
 * - PATCH  /users/addresses/:addressId -> Update an existing shipping address
 * - DELETE /users/addresses/:addressId -> Remove a shipping address
 */
router
  .route('/addresses/:addressId')
  .patch(
    validate(addressIdParamSchema, 'params'),
    validate(updateAddressSchema, 'body'),
    updateAddress
  )
  .delete(validate(addressIdParamSchema, 'params'), deleteAddress);

/**
 * Users management endpoints (Documented `/users` contract):
 * - POST   /users/add -> Create a new user (Admin, Joi-validated)
 * - GET    /users/all -> List all users with pagination/filters (Admin)
 * - GET    /users/:id -> Retrieve single user by ID (Admin)
 * - PATCH  /users/:id -> Update user data (Owner or Admin, Joi-validated)
 * - DELETE /users/:id -> Delete user by ID (Admin)
 */
router.post('/add', allowedTo('admin'), validate(addUserSchema, 'body'), addUser);
router.get('/all', allowedTo('admin'), getAllUsers);

router
  .route('/:id')
  .get(allowedTo('admin'), validate(userIdParamSchema, 'params'), getUserById)
  .patch(
    validate(userIdParamSchema, 'params'),
    validate(updateUserByIdSchema, 'body'),
    updateUserById
  )
  .delete(allowedTo('admin'), validate(userIdParamSchema, 'params'), deleteUserById);

export default router;