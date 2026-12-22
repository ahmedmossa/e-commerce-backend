import { v2 as cloudinary } from 'cloudinary';
import Product from '../models/Product.model.js';
import Category from '../models/category.model.js';
import Brand from '../models/brand.model.js';
import SubCategory from '../models/subCategory.model.js';

const assertCatalogReferencesExist = async ({ category, brand, subcategory }) => {
  if (category) {
    const exists = await Category.exists({ _id: category });
    if (!exists) throw new ApiError('Category not found', 404);
  }
  if (brand) {
    const exists = await Brand.exists({ _id: brand });
    if (!exists) throw new ApiError('Brand not found', 404);
  }
  if (subcategory) {
    const exists = await SubCategory.exists({ _id: subcategory });
    if (!exists) throw new ApiError('SubCategory not found', 404);
  }
};

import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/apiError.js';
import ApiFeatures from '../utils/apiFeatures.js';
import uploadToCloudinary from '../utils/cloudinaryUpload.js';

const PROTECTED_CREATE_FIELDS = ['sold', 'averageRating', 'numReviews'];
const PROTECTED_UPDATE_FIELDS = [
  'sold',
  'averageRating',
  'numReviews',
  'createdBy',
  'removeImages',
];

const sanitizePayload = (body = {}, blockedFields = []) => {
  const cleaned = { ...body };
  for (const field of blockedFields) {
    delete cleaned[field];
  }
  return cleaned;
};

const normalizeTags = (tags) => {
  if (tags === undefined) return undefined;
  if (Array.isArray(tags)) {
    return tags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof tags === 'string') {
    return tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return tags;
};

const extractPublicId = (img) => {
  if (!img) return null;
  if (typeof img === 'object' && img.public_id) return img.public_id;

  const url = typeof img === 'string' ? img : img.url;
  if (!url) return null;

  const match = url.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-zA-Z0-9]+)?$/);
  return match ? match[1] : null;
};

const destroyCloudinaryImages = async (images = []) => {
  const publicIds = [
    ...new Set(images.map(extractPublicId).filter(Boolean)),
  ];

  if (publicIds.length === 0) return;

  await Promise.allSettled(
    publicIds.map((publicId) => cloudinary.uploader.destroy(publicId))
  );
};

const uploadProductFiles = async (files) => {
  const uploadedIds = [];
  let coverUrl = null;
  const galleryImages = [];

  try {
    if (files?.imageCover?.[0]) {
      const coverFile = files.imageCover[0];
      if (coverFile.buffer) {
        const uploaded = await uploadToCloudinary(coverFile.buffer, 'products/covers');
        coverUrl = uploaded.url;
        if (uploaded.public_id) uploadedIds.push(uploaded.public_id);
      } else if (coverFile.path) {
        coverUrl = coverFile.path;
      }
    }

    if (Array.isArray(files?.images) && files.images.length > 0) {
      for (const file of files.images) {
        if (file.buffer) {
          const uploaded = await uploadToCloudinary(file.buffer, 'products/gallery');
          galleryImages.push({
            public_id: uploaded.public_id,
            url: uploaded.url,
          });
          if (uploaded.public_id) uploadedIds.push(uploaded.public_id);
        } else if (file.path) {
          galleryImages.push({
            public_id: file.filename || extractPublicId(file.path) || file.path,
            url: file.path,
          });
        }
      }
    }

    return { coverUrl, galleryImages, uploadedIds };
  } catch (error) {
    if (uploadedIds.length > 0) {
      await destroyCloudinaryImages(uploadedIds);
    }
    throw error;
  }
};

// @desc    Get all products with pagination, filtering, search, and sorting
// @route   GET /products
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
// @route   GET /products/:id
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
// @route   POST /products
// @access  Private (Admin)
export const createProduct = asyncHandler(async (req, res) => {
  const payload = {
    ...sanitizePayload(req.body, PROTECTED_CREATE_FIELDS),
    createdBy: req.user._id,
  };
  let uploadedIds = [];

  if (req.files) {
    const uploaded = await uploadProductFiles(req.files);
    uploadedIds = uploaded.uploadedIds;
    if (uploaded.coverUrl) {
      payload.imageCover = uploaded.coverUrl;
    }
    if (uploaded.galleryImages.length > 0) {
      payload.images = uploaded.galleryImages;
    }
  }

  if (payload.tags !== undefined) {
    payload.tags = normalizeTags(payload.tags);
  }

  try {
    await assertCatalogReferencesExist(payload);
    const newProduct = await Product.create(payload);

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: newProduct,
    });
  } catch (error) {
    if (uploadedIds.length > 0) {
      await destroyCloudinaryImages(uploadedIds);
    }
    throw error;
  }
});

// @desc    Update a product (including Cloudinary images removal/addition)
// @route   PUT /products/update/:id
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
  const matchedToDelete =
    removeSet.size > 0
      ? currentImages.filter(
          (img) => removeSet.has(img.public_id) || removeSet.has(img.url)
        )
      : [];

  if (removeSet.size > 0) {
    currentImages = currentImages.filter(
      (img) => !removeSet.has(img.public_id) && !removeSet.has(img.url)
    );
  }

  const oldCoverImage = product.imageCover;
  let uploadedIds = [];
  const updatePayload = sanitizePayload(req.body, PROTECTED_UPDATE_FIELDS);

  if (updatePayload.tags !== undefined) {
    updatePayload.tags = normalizeTags(updatePayload.tags);
  }

  if (req.files) {
    const uploaded = await uploadProductFiles(req.files);
    uploadedIds = uploaded.uploadedIds;

    if (uploaded.coverUrl) {
      updatePayload.imageCover = uploaded.coverUrl;
    }
    if (uploaded.galleryImages.length > 0) {
      currentImages = [...currentImages, ...uploaded.galleryImages];
    }
  }

  if (
    removeSet.size > 0 ||
    (Array.isArray(req.files?.images) && req.files.images.length > 0)
  ) {
    updatePayload.images = currentImages;
  }

  let updatedProduct;
  try {
    updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      updatePayload,
      {
        returnDocument: 'after',
        runValidators: true,
      }
    );
  } catch (error) {
    if (uploadedIds.length > 0) {
      await destroyCloudinaryImages(uploadedIds);
    }
    throw error;
  }

  if (matchedToDelete.length > 0) {
    await destroyCloudinaryImages(matchedToDelete);
  }

  if (
    req.files?.imageCover?.[0] &&
    oldCoverImage &&
    oldCoverImage !== updatedProduct?.imageCover
  ) {
    await destroyCloudinaryImages([oldCoverImage]);
  }

  res.status(200).json({
    success: true,
    message: 'Product updated successfully',
    data: updatedProduct,
  });
});

// @desc    Delete a product and remove its Cloudinary images
// @route   DELETE /products/:id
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

  await product.deleteOne();
  await destroyCloudinaryImages(imagesToDelete);

  res.status(204).send();
});

// @desc    Search active products with text search, filtering, sorting, and pagination
// @route   GET /products/search
// @access  Public
export const searchProducts = asyncHandler(async (req, res) => {
  const baseFilter = { isActive: true };

  const countFeatures = new ApiFeatures(Product.find(baseFilter), req.query)
    .filter()
    .search('Products');
  const countDocuments = await countFeatures.mongooseQuery.countDocuments();

  const features = new ApiFeatures(Product.find(baseFilter), req.query)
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
