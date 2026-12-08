/**
 * ============================================================================
 * File: routes/brand.routes.js
 * Track: Track 04 - Media & Categories, Brands
 * Owner: Mohamed Abosamra (Team Member)
 * Description: Defines API routes for brand management, including
 *              CRUD operations and image upload middleware.
 * ============================================================================
 */
import { Router } from "express";
import { protect, allowedTo } from '../middlewares/auth.middleware.js';

import {
  createBrand,
  getAllBrands,
  getBrandById,
  updateBrand,
  deleteBrand,
} from "../controllers/brand.controller.js";

import upload, {
  validateImageContent,
} from "../middlewares/upload.middleware.js";

const router = Router();

// Create Brand
router.post(
  "/",
  protect,
allowedTo("admin"),
  upload.single("image"),
  validateImageContent,
  createBrand
);

// Get All Brands
router.get("/", getAllBrands);

// Get Brand By ID
router.get("/:id", getBrandById);

// Update Brand
router.patch(
  "/:id",
  protect,
allowedTo("admin"),
  upload.single("image"),
  validateImageContent,
  updateBrand
);

// Delete Brand
router.delete(
  "/:id",
  protect,
allowedTo("admin"),
 deleteBrand);

export default router;
