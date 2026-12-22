/**
 * ============================================================================
 * File: controllers/wishlist.controller.js
 * Track: Track 07 - Wishlist
 * Owner: Batoul Ahmed
 * Description: Handles user wishlist operations including retrieving, adding,
 *              removing, and clearing saved products.
 * ============================================================================
 */
import mongoose from 'mongoose';
import Wishlist from '../models/Wishlist.model.js';
import Product from '../models/Product.model.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const resolveProductId = (item) => {
  const rawId = item?._id ?? item;
  return rawId ? rawId.toString() : '';
};

const assertValidProductId = (productId) => {
  if (!mongoose.isValidObjectId(productId)) {
    throw new ApiError('Invalid product ID', 400);
  }
};

// @desc    Get current user's wishlist
// @route   GET /wishlists/my
// @access  Private (Authenticated User)
export const getMyWishlist = asyncHandler(async (req, res) => {
  const wishlist = await Wishlist.findOne({
    user: req.user._id,
  });

  if (!wishlist) {
    return res.status(200).json({
      success: true,
      message: 'Your wishlist is empty',
      data: {
        products: [],
      },
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Wishlist retrieved successfully',
    data: wishlist,
  });
});

// @desc    Add product to wishlist
// @route   POST /wishlists/add/:productId
// @access  Private (Authenticated User)
export const addProductToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  assertValidProductId(productId);

  const product = await Product.findById(productId);

  if (!product || product.isActive === false) {
    throw new ApiError('Product not found or unavailable', 404);
  }

  const existingWishlist = await Wishlist.findOne({ user: req.user._id }).setOptions({
    skipPopulate: true,
  });

  if (existingWishlist) {
    const alreadyExists = existingWishlist.products.some(
      (item) => resolveProductId(item) === product._id.toString()
    );
    if (alreadyExists) {
      throw new ApiError('Product already exists in wishlist', 400);
    }
  }

  let wishlist;
  try {
    wishlist = await Wishlist.findOneAndUpdate(
      {
        user: req.user._id,
        products: { $ne: product._id },
      },
      {
        $addToSet: { products: product._id },
        $setOnInsert: { user: req.user._id },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );
  } catch (error) {
    if (error?.code === 11000 || error?.cause?.code === 11000) {
      throw new ApiError('Product already exists in wishlist', 400);
    }
    throw error;
  }

  await wishlist.populate('products');

  return res.status(200).json({
    success: true,
    message: 'Product added to wishlist successfully',
    data: wishlist,
  });
});

// @desc    Remove product from wishlist
// @route   DELETE /wishlists/remove/:productId
// @access  Private (Authenticated User)
export const removeProductFromWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  assertValidProductId(productId);

  const wishlist = await Wishlist.findOne({
    user: req.user._id,
  });

  if (!wishlist) {
    throw new ApiError('Wishlist not found', 404);
  }

  const productExists = wishlist.products.some(
    (item) => resolveProductId(item) === productId
  );

  if (!productExists) {
    throw new ApiError('Product not found in wishlist', 404);
  }

  wishlist.products = wishlist.products.filter(
    (item) => resolveProductId(item) !== productId
  );

  await wishlist.save();
  await wishlist.populate('products');

  return res.status(200).json({
    success: true,
    message: 'Product removed from wishlist successfully',
    data: wishlist,
  });
});

// @desc    Clear user's wishlist
// @route   DELETE /wishlists/clear
// @access  Private (Authenticated User)
export const clearWishlist = asyncHandler(async (req, res) => {
  const wishlist = await Wishlist.findOne({
    user: req.user._id,
  });

  if (!wishlist) {
    throw new ApiError('Wishlist not found', 404);
  }

  const updated = await Wishlist.findOneAndUpdate(
    { user: req.user._id },
    { $set: { products: [] } },
    {
      returnDocument: 'after',
      new: true,
      setOptions: { skipPopulate: true },
    }
  );

  return res.status(200).json({
    success: true,
    message: 'Wishlist cleared successfully',
    data: updated,
  });
});