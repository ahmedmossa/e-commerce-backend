import asyncHandler from 'express-async-handler';
import slugify from 'slugify';
import Product from '../models/Product.model.js';
import ApiError from '../utils/ApiError.js';
import ApiFeatures from '../utils/apiFeatures.js';
import cloudinary from '../config/cloudinary.js';

const parsePublicIds = (input) => {
  if (!input) return [];
  if (Array.isArray(input)) return input.filter(Boolean);
  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) return parsed.filter(Boolean);
    } catch {
      return input
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return [];
};

const extractPublicIdFromUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  try {
    const cleanUrl = url.split('?')[0];
    const uploadMarker = '/upload/';
    const markerIndex = cleanUrl.indexOf(uploadMarker);
    if (markerIndex === -1) return null;

    let pathAfterUpload = cleanUrl.slice(markerIndex + uploadMarker.length);
    // إزالة نسخة التحويل إن وجدت مثل v1712345678/
    pathAfterUpload = pathAfterUpload.replace(/^v\d+\//, '');
    // إزالة الامتداد
    return pathAfterUpload.replace(/\.[^/.]+$/, '');
  } catch {
    return null;
  }
};

const destroyCloudinaryImages = async (publicIds = []) => {
  const validIds = [...new Set(publicIds.filter(Boolean))];
  if (validIds.length === 0) return;

  await Promise.allSettled(
    validIds.map((publicId) => cloudinary.uploader.destroy(publicId))
  );
};

// Get all products with pagination, filtering, and sorting
// GET /api/v1/products
export const getProducts = asyncHandler(async (req, res, next) => {
  const baseFeatures = new ApiFeatures(Product.find(), req.query)
    .filter()
    .search('Products');

  const filteredCount = await baseFeatures.mongooseQuery
    .clone()
    .countDocuments();

  const features = new ApiFeatures(baseFeatures.mongooseQuery, req.query)
    .sort()
    .limitFields()
    .paginate(filteredCount);

  const products = await features.mongooseQuery;

  res.status(200).json({
    status: 'success',
    results: products.length,
    paginationResult: features.paginationResult,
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
  const uploadedPublicIds = [];

  try {
    req.body.createdBy = req.user._id;

    if (req.files) {
      if (req.files.imageCover && req.files.imageCover[0]) {
        req.body.imageCover = req.files.imageCover[0].path;
        if (req.files.imageCover[0].filename) {
          uploadedPublicIds.push(req.files.imageCover[0].filename);
        }
      }

      if (req.files.images && req.files.images.length > 0) {
        req.body.images = req.files.images.map((file) => {
          if (file.filename) uploadedPublicIds.push(file.filename);
          return {
            url: file.path,
            public_id: file.filename,
          };
        });
      }
    }

    const newProduct = await Product.create(req.body);

    res.status(201).json({
      status: 'success',
      data: { product: newProduct },
    });
  } catch (err) {
    await destroyCloudinaryImages(uploadedPublicIds);
    return next(err);
  }
});

// Update a product (delete selected images by public_id & append new uploaded images)
// PUT /api/v1/products/:id
export const updateProduct = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const newlyUploadedIds = [];

  const product = await Product.findById(id);
  if (!product) {
    return next(new ApiError('Product not found for update', 404));
  }

  try {
    const oldCoverPublicId = extractPublicIdFromUrl(product.imageCover);

    if (req.files && req.files.imageCover && req.files.imageCover[0]) {
      req.body.imageCover = req.files.imageCover[0].path;
      if (req.files.imageCover[0].filename) {
        newlyUploadedIds.push(req.files.imageCover[0].filename);
      }
    }

    if (req.body.name) {
      req.body.slug = slugify(req.body.name, { lower: true, strict: true });
    }

    const idsToDelete = parsePublicIds(
      req.body.deletedImages || req.body.deleteImages || req.body.removeImages
    );

    let currentImages = Array.isArray(product.images) ? [...product.images] : [];

    if (idsToDelete.length > 0) {
      await destroyCloudinaryImages(idsToDelete);
      currentImages = currentImages.filter(
        (img) => !idsToDelete.includes(img.public_id)
      );
    }

    if (req.files && req.files.images && req.files.images.length > 0) {
      const newImages = req.files.images.map((file) => {
        if (file.filename) newlyUploadedIds.push(file.filename);
        return {
          url: file.path,
          public_id: file.filename,
        };
      });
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

    // حذف الغلاف القديم فقط بعد نجاح التحديث إذا تم رفع غلاف جديد
    if (
      req.files &&
      req.files.imageCover &&
      req.files.imageCover[0] &&
      oldCoverPublicId
    ) {
      await destroyCloudinaryImages([oldCoverPublicId]);
    }

    res.status(200).json({
      status: 'success',
      data: { product: updatedProduct },
    });
  } catch (err) {
    await destroyCloudinaryImages(newlyUploadedIds);
    return next(err);
  }
});

// Delete a product (with Cloudinary images removal)
// DELETE /api/v1/products/:id
export const deleteProduct = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const product = await Product.findById(id);

  if (!product) {
    return next(new ApiError('Product not found for deletion', 404));
  }

  const publicIdsToRemove = [];

  if (Array.isArray(product.images) && product.images.length > 0) {
    for (const img of product.images) {
      if (img && img.public_id) {
        publicIdsToRemove.push(img.public_id);
      }
    }
  }

  const coverPublicId = extractPublicIdFromUrl(product.imageCover);
  if (coverPublicId) {
    publicIdsToRemove.push(coverPublicId);
  }

  await destroyCloudinaryImages(publicIdsToRemove);
  await product.deleteOne();

  res.status(204).send();
});