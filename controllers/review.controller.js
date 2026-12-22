
import mongoose from 'mongoose';
import Review from '../models/review.model.js';
import Product from '../models/Product.model.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/apiError.js';

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const resolveReviewId = (req, next) => {
  const reviewId = req.params.rid || req.params.id;
  if (!reviewId || !isValidObjectId(reviewId)) {
    next(new ApiError('Invalid Review ID format', 400));
    return null;
  }
  return reviewId;
};

const ensureProductMatch = (req, review, next) => {
  const { productId } = req.params;
  if (!productId) return true;

  if (!isValidObjectId(productId)) {
    next(new ApiError('Invalid Product ID format', 400));
    return false;
  }

  const reviewProductId = review.product?._id || review.product;
  if (reviewProductId.toString() !== productId.toString()) {
    next(new ApiError('Review does not belong to the specified product', 404));
    return false;
  }

  return true;
};

const getPaginationParams = (query = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

const recalculateProductRatings = async (productId) => {
  if (!productId || !isValidObjectId(productId)) {
    return;
  }

  if (typeof Review.calcAverageRating === 'function') {
    await Review.calcAverageRating(productId);
  }
};

// @desc    Create a new review for a product
// @route   POST /products/:productId/reviews or POST /reviews
// @access  Private (Authenticated User)
export const createReview = asyncHandler(async (req, res, next) => {
  if (!req.user?._id) {
    return next(new ApiError('Authentication required', 401));
  }

  const productId = req.params.productId || req.body.product;
  const { rating, comment } = req.body;

  if (!productId) {
    return next(new ApiError('Product ID is required', 400));
  }

  if (!isValidObjectId(productId)) {
    return next(new ApiError('Invalid Product ID format', 400));
  }

  const product = await Product.findById(productId);
  if (!product) {
    return next(new ApiError('Product not found', 404));
  }

  const existingReview = await Review.findOne({
    product: productId,
    user: req.user._id,
  });

  if (existingReview) {
    return next(new ApiError('You have already reviewed this product', 400));
  }

  let review;
  try {
    review = await Review.create({
      user: req.user._id,
      product: productId,
      rating,
      comment,
    });
  } catch (error) {
    if (error?.code === 11000 || error?.cause?.code === 11000) {
      return next(new ApiError('You have already reviewed this product', 400));
    }
    throw error;
  }

  await recalculateProductRatings(productId);

  res.status(201).json({
    success: true,
    message: 'Review added successfully',
    data: review,
  });
});

// @desc    Get all reviews (or reviews for a specific product) with pagination
// @route   GET /products/:productId/reviews or GET /reviews
// @access  Public
export const getAllReviews = asyncHandler(async (req, res, next) => {
  const filter = {};
  const productId = req.params.productId || req.query.product;

  if (productId) {
    if (!isValidObjectId(productId)) {
      return next(new ApiError('Invalid Product ID format', 400));
    }
    filter.product = productId;
  }

  const { page, limit, skip } = getPaginationParams(req.query);
  const total = await Review.countDocuments(filter);

  const reviews = await Review.find(filter)
    .populate('user', 'username avatar')
    .populate('product', 'name slug')
    .sort('-createdAt')
    .skip(skip)
    .limit(limit);

  res.status(200).json({
    success: true,
    results: reviews.length,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
    data: reviews,
  });
});

// @desc    Get single review by ID
// @route   GET /products/:productId/reviews/:id or GET /reviews/:rid
// @access  Public
export const getReviewById = asyncHandler(async (req, res, next) => {
  const reviewId = resolveReviewId(req, next);
  if (!reviewId) return;

  const review = await Review.findById(reviewId)
    .populate('user', 'username avatar')
    .populate('product', 'name slug');

  if (!review) {
    return next(new ApiError('Review not found', 404));
  }

  if (!ensureProductMatch(req, review, next)) return;

  res.status(200).json({
    success: true,
    data: review,
  });
});

// @desc    Update user's own review
// @route   PATCH /products/:productId/reviews/:id or PATCH /reviews/:rid
// @access  Private (Review Owner)
export const updateReview = asyncHandler(async (req, res, next) => {
  if (!req.user?._id) {
    return next(new ApiError('Authentication required', 401));
  }

  const reviewId = resolveReviewId(req, next);
  if (!reviewId) return;

  const review = await Review.findById(reviewId);

  if (!review) {
    return next(new ApiError('Review not found', 404));
  }

  if (!ensureProductMatch(req, review, next)) return;

  if (review.user.toString() !== req.user._id.toString()) {
    return next(new ApiError('You are not authorized to update this review', 403));
  }

  if (req.body.rating !== undefined) review.rating = req.body.rating;
  if (req.body.comment !== undefined) review.comment = req.body.comment;

  await review.save();
  await recalculateProductRatings(review.product);

  res.status(200).json({
    success: true,
    message: 'Review updated successfully',
    data: review,
  });
});

// @desc    Delete review (Owner or Admin)
// @route   DELETE /products/:productId/reviews/:id or DELETE /reviews/:rid
// @access  Private (Review Owner / Admin)
export const deleteReview = asyncHandler(async (req, res, next) => {
  if (!req.user?._id) {
    return next(new ApiError('Authentication required', 401));
  }

  const reviewId = resolveReviewId(req, next);
  if (!reviewId) return;

  const review = await Review.findById(reviewId);

  if (!review) {
    return next(new ApiError('Review not found', 404));
  }

  if (!ensureProductMatch(req, review, next)) return;

  const isOwner = review.user.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    return next(new ApiError('You are not authorized to delete this review', 403));
  }

  const productId = review.product;

  await Review.findByIdAndDelete(reviewId);
  await recalculateProductRatings(productId);

  res.status(200).json({
    success: true,
    message: 'Review deleted successfully',
  });
});
