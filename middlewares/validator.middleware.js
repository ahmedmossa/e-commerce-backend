/**
 * ============================================================================
 * File: middlewares/validator.middleware.js
 * Track: Shared Infrastructure / Validation Layer
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Generic Joi validation middleware supporting `body`, `params`,
 *              and `query` request segments with unified 400 ApiError handling.
 * ============================================================================
 */

import ApiError from '../utils/apiError.js';

/**
 * Validates a specified request segment against a Joi schema.
 *
 * @param {import('joi').ObjectSchema} schema - Compiled Joi object schema.
 * @param {'body'|'params'|'query'} [source='body'] - Request property to validate.
 * @returns {import('express').RequestHandler} Express middleware handler.
 */
const validate = (schema, source = 'body') => (req, _res, next) => {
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

export default validate;