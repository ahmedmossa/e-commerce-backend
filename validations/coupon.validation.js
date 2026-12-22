/**
 * ============================================================================
 * File: validations/coupon.validation.js
 * Track: Track 06 - Cart
 * Owner: Rahma Shoaib
 * Description: Validates coupon application requests, including coupon code
 *              format, length, and allowed characters.
 * ============================================================================
 */
import { body } from "express-validator";
import { validateCartRequest } from "./cart.validation.js";

export const applyCouponValidator = [
  body().custom((_, { req }) => {
    const unknownKeys = Object.keys(req.body || {}).filter(
      (key) => key !== "code"
    );
    if (unknownKeys.length > 0) {
      throw new Error(
        `Unknown fields are not allowed: ${unknownKeys.join(", ")}`
      );
    }
    return true;
  }),

  body("code")
    .isString()
    .withMessage("Coupon code must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Coupon code is required")
    .bail()
    .isAlphanumeric()
    .withMessage(
      "Coupon code must contain letters and numbers only"
    )
    .bail()
    .isLength({ min: 3, max: 20 })
    .withMessage(
      "Coupon code must be between 3 and 20 characters"
    )
    .bail()
    .toUpperCase(),

  validateCartRequest,
];
