/**
 * ============================================================================
 * File: validations/admin.validation.js
 * Track: Track 10 - Analytics & Admin Dashboard
 * Description: Validation rules for admin routes (Users, Orders) using
 *              express-validator. Ensures valid ObjectIds, allowed roles/statuses,
 *              and sanitized query parameters.
 * ============================================================================
 */

import { param, body, query, matchedData } from 'express-validator';
import validatorMiddleware from '../middlewares/validator.middleware.js';

const ALLOWED_ROLES = ['customer', 'admin'];
const ALLOWED_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'returned'
];

const attachValidatedData = (req, _res, next) => {
  req.validatedData = matchedData(req, {
    includeOptionals: true,
  });
  next();
};

export const mongoIdValidator = [
  param('id')
    .trim()
    .isMongoId()
    .withMessage('Invalid ID format'),
  validatorMiddleware,
  attachValidatedData,
];

export const getUsersQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be an integer between 1 and 100')
    .toInt(),
  query('role')
    .optional()
    .trim()
    .isIn(ALLOWED_ROLES)
    .withMessage('Invalid role filter'),
  validatorMiddleware,
  attachValidatedData,
];

export const updateUserRoleValidator = [
  param('id')
    .trim()
    .isMongoId()
    .withMessage('Invalid user ID format'),
  body('role')
    .trim()
    .notEmpty()
    .withMessage('Role is required')
    .isIn(ALLOWED_ROLES)
    .withMessage(`Role must be one of: ${ALLOWED_ROLES.join(', ')}`),
  body()
    .custom((value) => {
      const allowedKeys = new Set(['role']);
      const extraKeys = Object.keys(value || {}).filter((k) => !allowedKeys.has(k));
      if (extraKeys.length > 0) {
        throw new Error(`Unexpected fields: ${extraKeys.join(', ')}`);
      }
      return true;
    }),
  validatorMiddleware,
  attachValidatedData,
];

export const getOrdersQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be an integer between 1 and 100')
    .toInt(),
  query('status')
    .optional()
    .trim()
    .isIn(ALLOWED_ORDER_STATUSES)
    .withMessage('Invalid order status filter'),
  query('from')
    .optional()
    .isISO8601()
    .withMessage('from must be a valid ISO date'),
  query('to')
    .optional()
    .isISO8601()
    .withMessage('to must be a valid ISO date'),
  validatorMiddleware,
  attachValidatedData,
];

export const updateOrderStatusValidator = [
  param('id')
    .trim()
    .isMongoId()
    .withMessage('Invalid order ID format'),
  body('status')
    .trim()
    .notEmpty()
    .withMessage('Order status is required')
    .isIn(ALLOWED_ORDER_STATUSES)
    .withMessage(`Status must be one of: ${ALLOWED_ORDER_STATUSES.join(', ')}`),
  body()
    .custom((value) => {
      const allowedKeys = new Set(['status']);
      const extraKeys = Object.keys(value || {}).filter((k) => !allowedKeys.has(k));
      if (extraKeys.length > 0) {
        throw new Error(`Unexpected fields: ${extraKeys.join(', ')}`);
      }
      return true;
    }),
  validatorMiddleware,
  attachValidatedData,
];