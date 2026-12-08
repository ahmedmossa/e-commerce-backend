/**
 * ============================================================================
 * File: middlewares/validator.middleware.js
 * Track: Shared Infrastructure / Validation Layer
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Generic Joi validation middleware supporting `body`, `params`,
 *              and `query` request segments with unified 400 ApiError handling.
 * ============================================================================
 */

import { validationResult } from 'express-validator';
import ApiError from '../utils/apiError.js';

/**
 * express-validator result middleware returning a unified 400 ApiError.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 */
const validatorMiddleware = (req, _res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const message = errors
      .array()
      .map((err) => err.msg)
      .join(', ');

    return next(new ApiError(message, 400));
  }

  return next();
};

/**
 * Validates a specified request segment against a Joi schema.
 *
 * @param {import('joi').ObjectSchema} schema - Compiled Joi object schema.
 * @param {'body'|'params'|'query'} [source='body'] - Request property to validate.
 * @returns {import('express').RequestHandler} Express middleware handler.
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const { error, value } = schema.validate(req[source], {
    abortEarly: false,
    stripUnknown: false,
  });

  if (error) {
    const formattedErrors = error.details
      .map((detail) => detail.message.replace(/["]/g, ''))
      .join(' | ');

    return next(new ApiError(`Validation failed: ${formattedErrors}`, 400));
  }

  req[source] = value;
  return next();
};

export default validatorMiddleware;