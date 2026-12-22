/**
 * ============================================================================
 * File: controllers/category.controller.js
 * Track: Track 04 - Media & Categories, Brands
 * Owner: Mohamed Abosamra (Team Member)
 * Description: Controller handlers for category management, including CRUD
 *              operations and image upload, update, and deletion using
 *              Cloudinary.
 * ============================================================================
 */
import mongoose from "mongoose";
import Category from "../models/category.model.js";
import SubCategory from "../models/subCategory.model.js";
import uploadToCloudinary from "../utils/cloudinaryUpload.js";
import cloudinary from "../config/cloudinary.js";
import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/apiError.js";

const isDuplicateKeyError = (error) =>
  error?.code === 11000 || error?.cause?.code === 11000;

const safeDestroyImage = async (publicId, label = "category image") => {
  if (!publicId) return;
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    if (result?.result && result.result !== "ok" && result.result !== "not found") {
      console.error(`Unexpected Cloudinary deletion result for ${label}:`, result);
    }
  } catch (cleanupError) {
    console.error(`Failed to delete ${label}:`, cleanupError);
  }
};

export const createCategory = asyncHandler(async (req, res, next) => {
  let uploadedImage;

  try {
    const { name, description } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return next(new ApiError("Category name is required", 400));
    }

    const cleanName = name.trim();

    if (!req.file) {
      return next(new ApiError("Category image is required", 400));
    }

    uploadedImage = await uploadToCloudinary(req.file.buffer, "categories");

    if (!uploadedImage?.url || !uploadedImage?.public_id) {
      return next(new ApiError("Image upload failed", 500));
    }

    const category = await Category.create({
      name: cleanName,
      description,
      image: {
        url: uploadedImage.url,
        public_id: uploadedImage.public_id,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    await safeDestroyImage(uploadedImage?.public_id, "uploaded category image");

    if (isDuplicateKeyError(error)) {
      return next(new ApiError("Category name already exists", 409));
    }

    return next(error);
  }
});

export const getAllCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find();

  return res.status(200).json({
    success: true,
    message: "Categories fetched successfully",
    categories,
  });
});

export const getCategoryById = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return next(new ApiError("Invalid category ID", 400));
  }

  const category = await Category.findById(id);

  if (!category) {
    return next(new ApiError("Category not found", 404));
  }

  return res.status(200).json({
    success: true,
    message: "Category fetched successfully",
    category,
  });
});

export const updateCategory = asyncHandler(async (req, res, next) => {
  let newPublicId;

  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return next(new ApiError("Invalid category ID", 400));
    }

    const category = await Category.findById(id);

    if (!category) {
      return next(new ApiError("Category not found", 404));
    }

    const { name, description } = req.body;
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return next(new ApiError("Category name must be a non-empty string", 400));
      }
      category.name = name.trim();
    }
    if (description !== undefined) {
      category.description = description;
    }

    let oldPublicId;

    if (req.file) {
      const image = await uploadToCloudinary(req.file.buffer, "categories");
      if (!image?.url || !image?.public_id) {
        return next(new ApiError("Image upload failed", 500));
      }
      newPublicId = image.public_id;
      oldPublicId = category.image?.public_id;
      category.image = {
        url: image.url,
        public_id: image.public_id,
      };
    }

    await category.save();

    if (oldPublicId) {
      await safeDestroyImage(oldPublicId, "old category image");
    }

    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      category,
    });
  } catch (error) {
    await safeDestroyImage(newPublicId, "newly uploaded category image");

    if (isDuplicateKeyError(error)) {
      return next(new ApiError("Category name already exists", 409));
    }

    return next(error);
  }
});

export const deleteCategory = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return next(new ApiError("Invalid category ID", 400));
  }

  const category = await Category.findById(id);

  if (!category) {
    return next(new ApiError("Category not found", 404));
  }

  const subCategories = await SubCategory.find({ category: id });

  if (subCategories.length > 0) {
    return next(
      new ApiError("Cannot delete category because it has subcategories", 400)
    );
  }

  const imagePublicId = category.image?.public_id;
  const deletedCategory = await Category.findByIdAndDelete(id);

  if (!deletedCategory) {
    return next(new ApiError("Category not found", 404));
  }

  await safeDestroyImage(imagePublicId, "category image");

  return res.status(200).json({
    success: true,
    message: "Category deleted successfully",
  });
});