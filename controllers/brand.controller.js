/**
 * ============================================================================
 * File: controllers/brand.controller.js
 * Track: Track 04 - Media & Categories, Brands
 * Owner: Mohamed Abosamra (Team Member)
 * Description: Handles CRUD operations for product brands, including
 *              brand creation, retrieval, updates, deletion, image uploads,
 *              validation, unified error handling, and Cloudinary cleanup.
 * ============================================================================
 */
import mongoose from "mongoose";
import Brand from "../models/brand.model.js";
import uploadToCloudinary from "../utils/cloudinaryUpload.js";
import cloudinary from "../config/cloudinary.js";
import asyncHandler from "../utils/asyncHandler.js";
import * as apiErrorModule from "../utils/apiError.js";

const ApiError =
  apiErrorModule.default ||
  apiErrorModule.ApiError ||
  class FallbackApiError extends Error {
    constructor(message, statusCode = 500) {
      super(message);
      this.statusCode = statusCode;
      this.status = `${statusCode}`.startsWith("4") ? "fail" : "error";
      this.isOperational = true;
    }
  };

const isDuplicateKeyError = (error) =>
  error?.code === 11000 || error?.cause?.code === 11000;

const safeDestroyImage = async (publicId, label = "brand image") => {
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

// Create Brand
export const createBrand = asyncHandler(async (req, res, next) => {
  let uploadedImage;

  try {
    const { name, description } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return next(new ApiError("Brand name is required", 400));
    }

    if (!req.file) {
      return next(new ApiError("Brand image is required", 400));
    }

    uploadedImage = await uploadToCloudinary(req.file.buffer, "brands");

    if (!uploadedImage?.url || !uploadedImage?.public_id) {
      return next(new ApiError("Image upload failed", 500));
    }

    const cleanName = name.trim();
    const brand = await Brand.create({
      name: cleanName,
      description,
      image: {
        url: uploadedImage.url,
        public_id: uploadedImage.public_id,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Brand created successfully",
      brand,
    });
  } catch (error) {
    await safeDestroyImage(uploadedImage?.public_id, "uploaded brand image");

    if (isDuplicateKeyError(error)) {
      return next(new ApiError("Brand name already exists", 409));
    }

    return next(error);
  }
});

// Get All Brands
export const getAllBrands = asyncHandler(async (req, res) => {
  const brands = await Brand.find();

  return res.status(200).json({
    success: true,
    message: "Brands fetched successfully",
    brands,
  });
});

// Get Brand By ID
export const getBrandById = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return next(new ApiError("Invalid brand ID", 400));
  }

  const brand = await Brand.findById(id);

  if (!brand) {
    return next(new ApiError("Brand not found", 404));
  }

  return res.status(200).json({
    success: true,
    message: "Brand fetched successfully",
    brand,
  });
});

// Update Brand
export const updateBrand = asyncHandler(async (req, res, next) => {
  let newPublicId;

  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return next(new ApiError("Invalid brand ID", 400));
    }

    const brand = await Brand.findById(id);

    if (!brand) {
      return next(new ApiError("Brand not found", 404));
    }

    const { name, description } = req.body;

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return next(new ApiError("Brand name must be a non-empty string", 400));
      }
      brand.name = name.trim();
    }

    if (description !== undefined) {
      brand.description = description;
    }

    let oldPublicId;

    if (req.file) {
      const image = await uploadToCloudinary(req.file.buffer, "brands");

      if (!image?.url || !image?.public_id) {
        return next(new ApiError("Image upload failed", 500));
      }

      newPublicId = image.public_id;
      oldPublicId = brand.image?.public_id;

      brand.image = {
        url: image.url,
        public_id: image.public_id,
      };
    }

    await brand.save();

    if (oldPublicId) {
      await safeDestroyImage(oldPublicId, "old brand image");
    }

    return res.status(200).json({
      success: true,
      message: "Brand updated successfully",
      brand,
    });
  } catch (error) {
    await safeDestroyImage(newPublicId, "newly uploaded brand image");

    if (isDuplicateKeyError(error)) {
      return next(new ApiError("Brand name already exists", 409));
    }

    return next(error);
  }
});

// Delete Brand
export const deleteBrand = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return next(new ApiError("Invalid brand ID", 400));
  }

  const brand = await Brand.findById(id);

  if (!brand) {
    return next(new ApiError("Brand not found", 404));
  }

  const imagePublicId = brand.image?.public_id;
  const deletedBrand = await Brand.findByIdAndDelete(id);

  if (!deletedBrand) {
    return next(new ApiError("Brand not found", 404));
  }

  await safeDestroyImage(imagePublicId, "brand image");

  return res.status(200).json({
    success: true,
    message: "Brand deleted successfully",
  });
});