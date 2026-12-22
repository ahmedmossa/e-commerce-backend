/**
 * ============================================================================
 * File: validations/cart.validation.js
 * Track: Track 06 - Cart
 * Owner: Rahma Shoaib
 * Description: Validates cart requests, including product IDs and quantities,
 *              and handles validation errors.
 * ============================================================================
 */
import { body, param, validationResult } from "express-validator";
import ApiError from "../utils/apiError.js";

export const validateCartRequest = (req, _res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const detailsMessage = errors
      .array()
      .map((err) => err.msg)
      .join(", ");

    return next(
      new ApiError(
        detailsMessage || "Validation failed",
        400
      )
    );
  }

  return next();
};

const productIdValidator = () =>
  body("productId")
    .isString()
    .withMessage("Product ID must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Product ID is required")
    .bail()
    .isMongoId()
    .withMessage("Invalid product ID")
    .customSanitizer((value) => value.toLowerCase());

const quantityValidator = () =>
  body("quantity")
    .custom((value) => {
      if (
        !["number", "string"].includes(typeof value) ||
        String(value).trim() === "" ||
        !Number.isSafeInteger(Number(value)) ||
        Number(value) < 1
      ) {
        throw new Error(
          "Quantity must be a whole number of at least 1"
        );
      }

      return true;
    })
    .customSanitizer((value) => Number(value));

const rejectUnknownBodyFields = (allowedFields) =>
  body().custom((_, { req }) => {
    const unknownKeys = Object.keys(req.body || {}).filter(
      (key) => !allowedFields.includes(key)
    );
    if (unknownKeys.length > 0) {
      throw new Error(
        `Unknown fields are not allowed: ${unknownKeys.join(", ")}`
      );
    }
    return true;
  });

export const addItemValidator = [
  rejectUnknownBodyFields(["productId", "quantity"]),

  productIdValidator(),

  quantityValidator().optional(),

  validateCartRequest,
];

export const updateItemValidator = [
  rejectUnknownBodyFields(["productId", "quantity"]),

  productIdValidator(),

  quantityValidator(),

  validateCartRequest,
];

export const removeItemValidator = [
  param("productId")
    .trim()
    .isMongoId()
    .withMessage("Invalid product ID"),

  validateCartRequest,
];
