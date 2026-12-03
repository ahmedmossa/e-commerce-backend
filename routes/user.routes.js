/**
 * ============================================================================
 * File: routes/user.routes.js
 * Track: Track 03 - User Profiles & Address Book
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Express router defining authenticated endpoints for managing the
 *              current user's profile and shipping address book under `/users`,
 *              wired with Joi request validation and controller handlers.
 * Mounted at: /users (in index.js)
 * ============================================================================
 */

import express from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import validate from '../middlewares/validator.middleware.js';
import {
  getProfile,
  updateProfile,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
} from '../controllers/user.controller.js';
import {
  updateProfileSchema,
  addAddressSchema,
  updateAddressSchema,
  addressIdParamSchema,
} from '../validations/user.validation.js';

const router = express.Router();

// Protect all /users profile and address book routes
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

export default router;