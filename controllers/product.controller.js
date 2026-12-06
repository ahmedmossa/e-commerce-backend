import asyncHandler from 'express-async-handler';
import Product from '../models/Product.model.js';
import ApiError from '../utils/ApiError.js';
import ApiFeatures from '../utils/apiFeatures.js';
<<<<<<< HEAD

// Get all products with pagination, filtering, and sorting
// GET /api/v1/products
export const getProducts = asyncHandler(async (req, res, next) => {
  // Build query using ApiFeatures
=======
import cloudinary from '../config/cloudinary.js';

const parsePublicIds = (input) => {
  if (!input) return [];
  if (Array.isArray(input)) return input;
  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return input
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return [];
};

// Get all products with pagination, filtering, and sorting
// GET /api/v1/products
export const getProducts = asyncHandler(async (req, res, next) => {
  const countDocuments = await Product.countDocuments();

>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
  const features = new ApiFeatures(Product.find(), req.query)
    .filter()
    .sort()
    .limitFields()
<<<<<<< HEAD
    .search()
    .paginate();

  // Execute query
  const products = await features.query;
=======
    .search('Products')
    .paginate(countDocuments);

  const products = await features.mongooseQuery;
>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60

  res.status(200).json({
    status: 'success',
    results: products.length,
<<<<<<< HEAD
=======
    paginationResult: features.paginationResult,
>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
    data: { products },
  });
});

// Get one product by ID
// GET /api/v1/products/:id
export const getProduct = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const product = await Product.findById(id);

  if (!product) {
    return next(new ApiError('Product not found', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { product },
  });
});

// Create a new product
// POST /api/v1/products
export const createProduct = asyncHandler(async (req, res, next) => {
<<<<<<< HEAD
  // 1. ربط المنتج بالـ Admin المسجل حالياً من خلال توكن الحماية
  req.body.createdBy = req.user._id;

  // 2. معالجة الصور المرفوعة عبر Multer/Cloudinary
=======
  req.body.createdBy = req.user._id;

>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
  if (req.files) {
    if (req.files.imageCover) {
      req.body.imageCover = req.files.imageCover[0].path;
    }
    if (req.files.images) {
      req.body.images = req.files.images.map((file) => ({
        url: file.path,
        public_id: file.filename,
      }));
    }
  }

<<<<<<< HEAD
  // 3. إنشاء المنتج في قاعدة البيانات
=======
>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
  const newProduct = await Product.create(req.body);

  res.status(201).json({
    status: 'success',
    data: { product: newProduct },
  });
});

<<<<<<< HEAD
// Update a product
=======
// Update a product (delete selected images by public_id & append new uploaded images)
>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
// PUT /api/v1/products/:id
export const updateProduct = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

<<<<<<< HEAD
  const updatedProduct = await Product.findByIdAndUpdate(
    id,
    req.body,
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedProduct) {
    return next(new ApiError('Product not found for update', 404));
  }

=======
  const product = await Product.findById(id);
  if (!product) {
    return next(new ApiError('Product not found for update', 404));
  }

  if (req.files && req.files.imageCover && req.files.imageCover[0]) {
    req.body.imageCover = req.files.imageCover[0].path;
  }

  const idsToDelete = parsePublicIds(
    req.body.deletedImages || req.body.deleteImages || req.body.removeImages
  );

  let currentImages = Array.isArray(product.images) ? [...product.images] : [];

  if (idsToDelete.length > 0) {
    await Promise.all(
      idsToDelete.map((publicId) => cloudinary.uploader.destroy(publicId))
    );
    currentImages = currentImages.filter(
      (img) => !idsToDelete.includes(img.public_id)
    );
  }

  if (req.files && req.files.images && req.files.images.length > 0) {
    const newImages = req.files.images.map((file) => ({
      url: file.path,
      public_id: file.filename,
    }));
    currentImages.push(...newImages);
  }

  if (
    idsToDelete.length > 0 ||
    (req.files && req.files.images && req.files.images.length > 0)
  ) {
    req.body.images = currentImages;
  }

  const updatedProduct = await Product.findByIdAndUpdate(id, req.body, {
    new: true,
    runValidators: true,
  });

>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
  res.status(200).json({
    status: 'success',
    data: { product: updatedProduct },
  });
});

<<<<<<< HEAD
// Delete a product (with Cloudinary images removal check)
=======
// Delete a product (with Cloudinary images removal)
>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
// DELETE /api/v1/products/:id
export const deleteProduct = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const product = await Product.findById(id);

  if (!product) {
    return next(new ApiError('Product not found for deletion', 404));
  }

<<<<<<< HEAD
=======
  if (Array.isArray(product.images) && product.images.length > 0) {
    await Promise.all(
      product.images
        .filter((img) => img && img.public_id)
        .map((img) => cloudinary.uploader.destroy(img.public_id))
    );
  }

>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
  await product.deleteOne();

  res.status(204).send();
});