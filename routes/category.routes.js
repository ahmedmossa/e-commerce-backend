/**
 * ============================================================================
 * File: routes/category.routes.js
 * Track: Track 04 - Media & Categories, Brands
 * Owner: Mohamed Abosamra (Team Member)
 * Description: Defines API routes for category management, including
 *              creating, retrieving, updating, and deleting categories,
 *              with image upload middleware.
 * ============================================================================
 */
import { Router } from "express";
import { protect, allowedTo } from '../middlewares/auth.middleware.js';

import {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
} from "../controllers/category.controller.js";

import upload, {
  validateImageContent,
} from "../middlewares/upload.middleware.js";

const router = Router();

// Create Category
router.post(
  "/",
  protect,
allowedTo("admin"),
  upload.single("image"),
  validateImageContent,
  createCategory
);

// Get All Categories
router.get("/", getAllCategories);

// Get Category By ID
router.get("/:id", getCategoryById);

// Update Category
router.patch(
  "/:id",
  protect,
allowedTo("admin"),
  upload.single("image"),
  validateImageContent,
  updateCategory
);

// Delete Category
router.delete(
  "/:id", 
  protect,
allowedTo("admin"),
deleteCategory);

export default router;
