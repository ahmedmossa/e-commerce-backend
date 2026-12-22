/**
 * ============================================================================
 * File: routes/cart.routes.js
 * Track: Track 06 - Cart
 * Owner: Rahma Shoaib
 * Description: Defines protected cart API routes for retrieving the cart,
 *              managing items, applying or removing coupons, and clearing it.
 * ============================================================================
 */
import express from "express";

import {
  getCart,
  addItem,
  updateItem,
  removeItem,
  applyCoupon,
  removeCoupon,
  clearCart,
} from "../controllers/cart.controller.js";

import { protect } from "../middlewares/auth.middleware.js";

import {
  addItemValidator,
  updateItemValidator,
  removeItemValidator,
} from "../validations/cart.validation.js";

import {
  applyCouponValidator,
} from "../validations/coupon.validation.js";

const router = express.Router();

router.use(protect);

router.get("/", getCart);

// Add product to cart
router.post(
  "/items",
  addItemValidator,
  addItem
);

// Update product quantity
router.patch(
  "/items",
  updateItemValidator,
  updateItem
);

// Remove product from cart
router.delete(
  "/items/:productId",
  removeItemValidator,
  removeItem
);

// Apply coupon
router.post(
  "/coupon",
  applyCouponValidator,
  applyCoupon
);

// Remove coupon
router.delete("/coupon", removeCoupon);

// Clear cart
router.delete("/clear", clearCart);

export default router;
