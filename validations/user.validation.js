/**
 * ============================================================================
 * File: validations/user.validation.js
 * Track: Track 03 - User Profiles & Address Book
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Production-grade Joi validation schemas for user profile updates
 *              and shipping address book operations. Enforces strict field
 *              whitelisting, MongoDB ObjectId verification, and clean error
 *              reporting aligned with Core Team 6 & Swagger contracts.
 * ============================================================================
 */

import Joi from 'joi';

/**
 * Regular expressions for reusable domain constraints.
 */
const PATTERNS = Object.freeze({
  MONGO_OBJECT_ID: /^[0-9a-fA-F]{24}$/,
  PHONE_E164_OR_LOCAL: /^[+]?[0-9\s()-]{7,20}$/,
  POSTAL_CODE: /^[a-zA-Z0-9\s-]{3,15}$/,
});

/**
 * Custom Joi validator for 24-character hexadecimal MongoDB ObjectIds.
 *
 * @param {string} value - Candidate identifier string from request parameters.
 * @param {import('joi').CustomHelpers} helpers - Joi custom validation helpers.
 * @returns {string|import('joi').ErrorReport} Validated ObjectId or Joi error report.
 */
const validateObjectId = (value, helpers) => {
  if (!PATTERNS.MONGO_OBJECT_ID.test(value)) {
    return helpers.error('any.invalid');
  }
  return value;
};

/**
 * Shared validation rules for shipping address fields.
 */
const addressFields = {
  label: Joi.string().trim().min(2).max(40).messages({
    'string.min': 'Address label must be at least 2 characters',
    'string.max': 'Address label must not exceed 40 characters',
  }),
  fullName: Joi.string().trim().min(2).max(100).messages({
    'string.empty': 'Recipient full name cannot be empty',
    'string.min': 'Recipient full name must be at least 2 characters',
    'string.max': 'Recipient full name must not exceed 100 characters',
  }),
  phone: Joi.string().trim().pattern(PATTERNS.PHONE_E164_OR_LOCAL).messages({
    'string.empty': 'Phone number cannot be empty',
    'string.pattern.base': 'Phone number format is invalid (7-20 digits allowed)',
  }),
  country: Joi.string().trim().min(2).max(80).messages({
    'string.empty': 'Country cannot be empty',
    'string.min': 'Country must be at least 2 characters',
    'string.max': 'Country must not exceed 80 characters',
  }),
  city: Joi.string().trim().min(2).max(80).messages({
    'string.empty': 'City cannot be empty',
    'string.min': 'City must be at least 2 characters',
    'string.max': 'City must not exceed 80 characters',
  }),
  street: Joi.string().trim().min(2).max(200).messages({
    'string.min': 'Street must be at least 2 characters',
    'string.max': 'Street must not exceed 200 characters',
  }),
  address: Joi.string().trim().min(2).max(250).messages({
    'string.min': 'Detailed address must be at least 2 characters',
    'string.max': 'Detailed address must not exceed 250 characters',
  }),
  postalCode: Joi.string()
    .trim()
    .pattern(PATTERNS.POSTAL_CODE)
    .allow('', null)
    .messages({
      'string.pattern.base': 'Postal code format is invalid',
    }),
  isDefault: Joi.boolean().messages({
    'boolean.base': 'isDefault must be a boolean value (true or false)',
  }),
};

/**
 * Validates route parameter `addressId` as a valid MongoDB ObjectId.
 * Used in: PATCH /users/addresses/:addressId, DELETE /users/addresses/:addressId
 */
export const addressIdParamSchema = Joi.object({
  addressId: Joi.string()
    .trim()
    .custom(validateObjectId, 'MongoDB ObjectId validation')
    .required()
    .messages({
      'string.empty': 'Address ID is required',
      'any.invalid': 'Invalid address ID format',
      'any.required': 'Address ID is required',
    }),
})
  .unknown(false)
  .messages({
    'object.unknown': 'Unexpected route parameter: {#label}',
  });

/**
 * Validates payload for updating the authenticated user's profile.
 * Strictly blocks sensitive attributes (role, isVerified, password, email, tokens).
 * Used in: PATCH /users/profile
 */
export const updateProfileSchema = Joi.object({
  username: Joi.string().trim().min(2).max(60).messages({
    'string.empty': 'Username cannot be empty',
    'string.min': 'Username must be at least 2 characters',
    'string.max': 'Username must not exceed 60 characters',
  }),
  phone: Joi.string()
    .trim()
    .pattern(PATTERNS.PHONE_E164_OR_LOCAL)
    .allow('', null)
    .messages({
      'string.pattern.base': 'Phone number format is invalid (7-20 digits allowed)',
    }),
  avatar: Joi.string()
    .trim()
    .uri({ scheme: ['http', 'https'] })
    .allow('', null)
    .messages({
      'string.uri': 'Avatar must be a valid HTTP or HTTPS URL',
    }),
})
  .min(1)
  .unknown(false)
  .messages({
    'object.min': 'At least one profile field (username, phone, or avatar) must be provided',
    'object.unknown': 'Field "{#label}" is not allowed to be updated via profile endpoint',
  });

/**
 * Validates payload for adding a new shipping address to the user's address book.
 * Requires `address` as a mandatory field while preserving optional `street`,
 * `label`, `postalCode`, and `isDefault` fields.
 * Used in: POST /users/addresses
 */
export const addAddressSchema = Joi.object({
  label: addressFields.label.optional(),
  fullName: addressFields.fullName.required().messages({
    'any.required': 'Recipient full name is required',
  }),
  phone: addressFields.phone.required().messages({
    'any.required': 'Phone number is required',
  }),
  country: addressFields.country.required().messages({
    'any.required': 'Country is required',
  }),
  city: addressFields.city.required().messages({
    'any.required': 'City is required',
  }),
  street: addressFields.street.optional(),
  address: addressFields.address.required().messages({
    'any.required': 'Detailed address is required',
  }),
  postalCode: addressFields.postalCode.optional(),
  isDefault: addressFields.isDefault.optional(),
})
  .unknown(false)
  .messages({
    'object.unknown': 'Field "{#label}" is not allowed in shipping address',
  });

/**
 * Validates payload for partially updating an existing shipping address.
 * Used in: PATCH /users/addresses/:addressId
 */
export const updateAddressSchema = Joi.object({
  label: addressFields.label,
  fullName: addressFields.fullName,
  phone: addressFields.phone,
  country: addressFields.country,
  city: addressFields.city,
  street: addressFields.street,
  address: addressFields.address,
  postalCode: addressFields.postalCode,
  isDefault: addressFields.isDefault,
})
  .min(1)
  .unknown(false)
  .messages({
    'object.min': 'At least one address field must be provided for update',
    'object.unknown': 'Field "{#label}" is not allowed in shipping address',
  });

/**
 * Validates route parameter `id` as a valid MongoDB ObjectId.
 * Used in: GET /users/:id, PATCH /users/:id, DELETE /users/:id
 */
export const userIdParamSchema = Joi.object({
  id: Joi.string()
    .trim()
    .custom(validateObjectId, 'MongoDB ObjectId validation')
    .required()
    .messages({
      'string.empty': 'User ID is required',
      'any.invalid': 'Invalid user ID format',
      'any.required': 'User ID is required',
    }),
})
  .unknown(false)
  .messages({
    'object.unknown': 'Unexpected route parameter: {#label}',
  });

/**
 * Validates payload for creating a user via admin endpoint.
 * Used in: POST /users/add
 */
export const addUserSchema = Joi.object({
  username: Joi.string().trim().min(2).max(60).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().min(8).max(30).required(),
  phone: Joi.string().trim().pattern(PATTERNS.PHONE_E164_OR_LOCAL).allow('', null).optional(),
  avatar: Joi.string().trim().uri({ scheme: ['http', 'https'] }).allow('', null).optional(),
  role: Joi.string().valid('customer', 'admin').default('customer'),
  isVerified: Joi.boolean().default(true),
})
  .unknown(false)
  .messages({
    'object.unknown': 'Field "{#label}" is not allowed when creating a user',
  });

/**
 * Validates payload for updating a user by ID (owner or admin).
 * Used in: PATCH /users/:id
 */
export const updateUserByIdSchema = Joi.object({
  username: Joi.string().trim().min(2).max(60),
  phone: Joi.string().trim().pattern(PATTERNS.PHONE_E164_OR_LOCAL).allow('', null),
  avatar: Joi.string().trim().uri({ scheme: ['http', 'https'] }).allow('', null),
  role: Joi.string().valid('customer', 'admin'),
  isVerified: Joi.boolean(),
})
  .min(1)
  .unknown(false)
  .messages({
    'object.min': 'At least one valid user field must be provided',
    'object.unknown': 'Field "{#label}" is not allowed to be updated',
  });