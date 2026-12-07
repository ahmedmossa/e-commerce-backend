import { v2 as cloudinary } from 'cloudinary';
import Product from '../models/Product.model.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/apiError.js';
import ApiFeatures from '../utils/apiFeatures.js';

const extractPublicId = (img) => {
  if (!img) return null;
  if (typeof img === 'object' && img.public_id) return img.public_id;

  const url = typeof img === 'string' ? img : img.url;
  if (!url) return null;

  const match = url.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-zA-Z0-9]+)?$/);
  return match ? match[1] : null;
};

const destroyCloudinaryImages = async (images = []) => {
  const publicIds = images
    .map(extractPublicId)
    .filter(Boolean);

  if (publicIds.length === 0) return;

  await Promise.allSettled(
    publicIds.map((publicId) => cloudinary.uploader.destroy(publicId))
  );
};

// @desc    Get all products with pagination, filtering, search, and sorting
// @route   GET /api/v1/products
// @access  Public
export const getProducts = asyncHandler(async (req, res) => {
  const countFilterFeatures = new ApiFeatures(Product.find(), req.query)
    .filter()
    .search('Products');
  const countDocuments = await countFilterFeatures.mongooseQuery.countDocuments();

  const features = new ApiFeatures(Product.find(), req.query)
    .filter()
    .search('Products')
    .sort()
    .limitFields()
    .paginate(countDocuments);

  const products = await features.mongooseQuery;

  res.status(200).json({
    success: true,
    results: products.length,
    paginationResult: features.paginationResult,
    data: products,
  });
});

// @desc    Get single product by ID
// @route   GET /api/v1/products/:id
// @access  Public
export const getProduct = asyncHandler(async (req, res, next) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    return next(new ApiError('Product not found', 404));
  }

  res.status(200).json({
    success: true,
    data: product,
  });
});

// @desc    Create a new product
// @route   POST /api/v1/products
// @access  Private (Admin)
export const createProduct = asyncHandler(async (req, res) => {
  req.body.createdBy = req.user._id;

  if (req.files) {
    if (req.files.imageCover?.[0]) {
      req.body.imageCover = req.files.imageCover[0].path;
    }
    if (Array.isArray(req.files.images) && req.files.images.length > 0) {
      req.body.images = req.files.images.map((file) => ({
        public_id: file.filename,
        url: file.path,
      }));
    }
  }

  const newProduct = await Product.create(req.body);

  res.status(201).json({
    success: true,
    message: 'Product created successfully',
    data: newProduct,
  });
});

// @desc    Update a product (including Cloudinary images removal/addition)
// @route   PUT /api/v1/products/:id
// @access  Private (Admin)
export const updateProduct = asyncHandler(async (req, res, next) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    return next(new ApiError('Product not found for update', 404));
  }

  let imagesToRemove = [];
  if (req.body.removeImages) {
    try {
      imagesToRemove = Array.isArray(req.body.removeImages)
        ? req.body.removeImages
        : JSON.parse(req.body.removeImages);
    } catch {
      imagesToRemove = String(req.body.removeImages)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }

  const removeSet = new Set(imagesToRemove);
  let currentImages = Array.isArray(product.images) ? [...product.images] : [];

  if (removeSet.size > 0) {
    const matchedToDelete = currentImages.filter(
      (img) => removeSet.has(img.public_id) || removeSet.has(img.url)
    );
    await destroyCloudinaryImages(matchedToDelete);
    currentImages = currentImages.filter(
      (img) => !removeSet.has(img.public_id) && !removeSet.has(img.url)
    );
  }

  if (req.files?.imageCover?.[0]) {
    if (product.imageCover) {
      await destroyCloudinaryImages([product.imageCover]);
    }
    req.body.imageCover = req.files.imageCover[0].path;
  }

  if (Array.isArray(req.files?.images) && req.files.images.length > 0) {
    const uploadedImages = req.files.images.map((file) => ({
      public_id: file.filename,
      url: file.path,
    }));
    currentImages = [...currentImages, ...uploadedImages];
  }

  delete req.body.removeImages;

  const updatePayload = { ...req.body };
  if (removeSet.size > 0 || (Array.isArray(req.files?.images) && req.files.images.length > 0)) {
    updatePayload.images = currentImages;
  }

  const updatedProduct = await Product.findByIdAndUpdate(
    req.params.id,
    updatePayload,
    {
      new: true,
      runValidators: true,
    }
  );

  res.status(200).json({
    success: true,
    message: 'Product updated successfully',
    data: updatedProduct,
  });
});

// @desc    Delete a product and remove its Cloudinary images
// @route   DELETE /api/v1/products/:id
// @access  Private (Admin)
export const deleteProduct = asyncHandler(async (req, res, next) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    return next(new ApiError('Product not found for deletion', 404));
  }

  const imagesToDelete = [
    ...(Array.isArray(product.images) ? product.images : []),
    ...(product.imageCover ? [product.imageCover] : []),
  ];

  await destroyCloudinaryImages(imagesToDelete);
  await product.deleteOne();

  res.status(204).send();
});
// Search active products with text search, filtering, sorting, and pagination
// GET /api/v1/products/search
export const searchProducts = asyncHandler(async (req, res) => {
  const baseFilter = { isActive: true };

  const countFeatures = new ApiFeatures(Product.find(baseFilter), req.query)
    .filter()
    .search('Products');
  const countDocuments = await countFeatures.mongooseQuery.clone().countDocuments();

  const features = new ApiFeatures(Product.find(baseFilter), req.query)
    .filter()
    .sort()
    .limitFields()
    .search('Products')
    .paginate(countDocuments);

  const products = await features.mongooseQuery;

  res.status(200).json({
    status: 'success',
    results: products.length,
    data: { products },
  });
});
