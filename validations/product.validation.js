import { check } from 'express-validator';
import Product from '../models/Product.model.js';
import validatorMiddleware from '../middlewares/validator.middleware.js';

const ALLOWED_CREATE_BODY_FIELDS = new Set([
  'name',
  'sku',
  'description',
  'shortDescription',
  'price',
  'discountPrice',
  'stock',
  'imageCover',
  'images',
  'category',
  'subcategory',
  'brand',
  'tags',
  'featured',
  'isActive',
]);

// Kept for backward compatibility with products.test.js (controller strips them via sanitizePayload)
const PROTECTED_UPDATE_COMPAT_FIELDS = [
  'sold',
  'averageRating',
  'numReviews',
  'createdBy',
];

const ALLOWED_UPDATE_BODY_FIELDS = new Set([
  ...ALLOWED_CREATE_BODY_FIELDS,
  'removeImages',
  ...PROTECTED_UPDATE_COMPAT_FIELDS,
]);

export const createProductValidator = [
  check('name')
    .notEmpty()
    .withMessage('Product name is required')
    .isLength({ min: 3, max: 200 })
    .withMessage('Name must be between 3 and 200 characters'),

  check('description')
    .notEmpty()
    .withMessage('Product description is required')
    .isLength({ min: 10 })
    .withMessage('Description must be at least 10 characters'),

  check('shortDescription')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Short description cannot exceed 500 characters'),

  check('price')
    .notEmpty()
    .withMessage('Product price is required')
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number or zero'),

  check('discountPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Discount price must be a positive number or zero')
    .custom((val, { req }) => {
      if (val !== undefined && req.body.price !== undefined) {
        if (Number(val) >= Number(req.body.price)) {
          throw new Error('Discount price must be lower than regular price');
        }
      }
      return true;
    }),

  check('stock')
    .notEmpty()
    .withMessage('Product stock is required')
    .isInt({ min: 0 })
    .withMessage('Stock must be a non-negative integer'),

  check('imageCover').custom((val, { req }) => {
    const hasFile = Boolean(req.files?.imageCover?.[0]);
    if (!val && !hasFile) {
      throw new Error('Product cover image is required');
    }
    return true;
  }),

  check('category')
    .notEmpty()
    .withMessage('Product category is required')
    .isMongoId()
    .withMessage('Invalid category ID'),

  check('subcategory')
    .optional()
    .isMongoId()
    .withMessage('Invalid subcategory ID'),

  check('brand')
    .optional()
    .isMongoId()
    .withMessage('Invalid brand ID format'),

  check('sku')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('SKU must be a non-empty string'),

  check('tags')
    .optional()
    .custom((val) => Array.isArray(val) || typeof val === 'string')
    .withMessage('Tags must be an array or comma-separated string'),

  check('featured')
    .optional()
    .isBoolean()
    .withMessage('Featured must be a boolean'),

  check('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),

  check().custom((_, { req }) => {
    const unknownKeys = Object.keys(req.body || {}).filter(
      (key) => !ALLOWED_CREATE_BODY_FIELDS.has(key)
    );
    if (unknownKeys.length > 0) {
      throw new Error(`Unknown fields are not allowed: ${unknownKeys.join(', ')}`);
    }
    return true;
  }),

  validatorMiddleware,
];

export const getProductValidator = [
  check('id').isMongoId().withMessage('Invalid product ID'),

  validatorMiddleware,
];

export const updateProductValidator = [
  check('id').isMongoId().withMessage('Invalid product ID'),

  check('name')
    .optional()
    .notEmpty()
    .isLength({ min: 3, max: 200 })
    .withMessage('Name must be between 3 and 200 characters'),

  check('description')
    .optional()
    .notEmpty()
    .isLength({ min: 10 })
    .withMessage('Description must be at least 10 characters'),

  check('shortDescription')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Short description cannot exceed 500 characters'),

  check('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number or zero')
    .custom(async (val, { req }) => {
      if (val === undefined) return true;

      let effectiveDiscount = req.body.discountPrice;
      if (effectiveDiscount === undefined) {
        const product = await Product.findById(req.params.id).select('discountPrice').lean();
        effectiveDiscount = product?.discountPrice;
      }

      if (
        effectiveDiscount !== undefined &&
        effectiveDiscount !== null &&
        Number(val) <= Number(effectiveDiscount)
      ) {
        throw new Error('Price must be greater than discount price');
      }
      return true;
    }),

  check('discountPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Discount price must be a positive number or zero')
    .custom(async (val, { req }) => {
      if (val === undefined) return true;

      let basePrice = req.body.price;
      if (basePrice === undefined) {
        const product = await Product.findById(req.params.id).select('price');
        basePrice = product?.price;
      }

      if (basePrice !== undefined && Number(val) >= Number(basePrice)) {
        throw new Error('Discount price must be lower than regular price');
      }
      return true;
    }),

  check('stock')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Stock must be a non-negative integer'),

  check('category')
    .optional()
    .isMongoId()
    .withMessage('Invalid category ID'),

  check('subcategory')
    .optional()
    .isMongoId()
    .withMessage('Invalid subcategory ID'),

  check('brand')
    .optional()
    .isMongoId()
    .withMessage('Invalid brand ID format'),

  check('sku')
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage('SKU must be a non-empty string'),

  check('tags')
    .optional()
    .custom((val) => Array.isArray(val) || typeof val === 'string')
    .withMessage('Tags must be an array or comma-separated string'),

  check('featured')
    .optional()
    .isBoolean()
    .withMessage('Featured must be a boolean'),

  check('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),

  check().custom((_, { req }) => {
    const unknownKeys = Object.keys(req.body || {}).filter(
      (key) => !ALLOWED_UPDATE_BODY_FIELDS.has(key)
    );
    if (unknownKeys.length > 0) {
      throw new Error(`Unknown fields are not allowed: ${unknownKeys.join(', ')}`);
    }
    return true;
  }),

  validatorMiddleware,
];

export const deleteProductValidator = [
  check('id').isMongoId().withMessage('Invalid product ID'),

  validatorMiddleware,
];