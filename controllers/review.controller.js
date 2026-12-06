import Review from '../models/review.model.js';
import Product from '../models/Product.model.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/apiError.js';

const syncProductRatings = async (productId) => {
  if (!productId) return;
  if (typeof Product.calcAverageRating === 'function') {
    await Product.calcAverageRating(productId);
  } else if (typeof Review.calcAverageRating === 'function') {
    await Review.calcAverageRating(productId);
  }
};

// @desc    Create a new review for a product
// @route   POST /api/v1/products/:productId/reviews or POST /api/v1/reviews
// @access  Private (Authenticated User)
export const createReview = asyncHandler(async (req, res, next) => {
  const productId = req.params.productId || req.body.product;
  const { rating, comment } = req.body;

  if (!productId) {
    return next(new ApiError('Product ID is required', 400));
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

  const review = await Review.create({
    user: req.user._id,
    product: productId,
    rating,
    comment,
  });

  await syncProductRatings(productId);

  res.status(201).json({
    success: true,
    message: 'Review added successfully',
    data: review,
  });
});

// @desc    Get all reviews (or reviews for a specific product)
// @route   GET /api/v1/products/:productId/reviews or GET /api/v1/reviews
// @access  Public
export const getAllReviews = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.params.productId) {
    filter.product = req.params.productId;
  } else if (req.query.product) {
    filter.product = req.query.product;
  }

  const reviews = await Review.find(filter)
    .populate('user', 'username avatar')
    .populate('product', 'name slug')
    .sort('-createdAt');

  res.status(200).json({
    success: true,
    results: reviews.length,
    data: reviews,
  });
});

// @desc    Get single review by ID
// @route   GET /api/v1/reviews/:id
// @access  Public
export const getReviewById = asyncHandler(async (req, res, next) => {
  const review = await Review.findById(req.params.id)
    .populate('user', 'username avatar')
    .populate('product', 'name slug');

  if (!review) {
    return next(new ApiError('Review not found', 404));
  }

  res.status(200).json({
    success: true,
    data: review,
  });
});

// @desc    Update user's own review
// @route   PATCH /api/v1/reviews/:id
// @access  Private (Review Owner)
export const updateReview = asyncHandler(async (req, res, next) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new ApiError('Review not found', 404));
  }

  if (review.user.toString() !== req.user._id.toString()) {
    return next(new ApiError('You are not authorized to update this review', 403));
  }

  const ratingChanged =
    req.body.rating !== undefined && req.body.rating !== review.rating;

  if (req.body.rating !== undefined) review.rating = req.body.rating;
  if (req.body.comment !== undefined) review.comment = req.body.comment;

  await review.save();

  if (ratingChanged) {
    await syncProductRatings(review.product);
  }

  res.status(200).json({
    success: true,
    message: 'Review updated successfully',
    data: review,
  });
});

// @desc    Delete review (Owner or Admin)
// @route   DELETE /api/v1/reviews/:id
// @access  Private (Review Owner / Admin)
export const deleteReview = asyncHandler(async (req, res, next) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new ApiError('Review not found', 404));
  }

  const isOwner = review.user.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    return next(new ApiError('You are not authorized to delete this review', 403));
  }

  const productId = review.product;
  await Review.findByIdAndDelete(req.params.id);
  await syncProductRatings(productId);

  res.status(200).json({
    success: true,
    message: 'Review deleted successfully',
  });
});
