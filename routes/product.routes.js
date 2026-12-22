import express from 'express';

import {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
} from '../controllers/product.controller.js';

import {
  getProductValidator,
  createProductValidator,
  updateProductValidator,
  deleteProductValidator,
} from '../validations/product.validation.js';

import { protect, allowedTo } from '../middlewares/auth.middleware.js';
import {
  uploadMixOfImages,
  validateImageContent,
} from '../middlewares/upload.middleware.js';
import reviewRouter from './review.routes.js';

const router = express.Router();

// Mount Review Routes (Nested Route) BEFORE admin-only middleware
router.use('/:productId/reviews', reviewRouter);

// Public Routes
// GET /products
router.get('/', getProducts);

// GET /products/search (must be defined before /:id)
router.get('/search', searchProducts);

// GET /products/:id
router.get('/:id', getProductValidator, getProduct);

// Protected Admin Routes for Products (Create, Update, Delete)
router.use(protect, allowedTo('admin'));


router.route('/')
  .post(uploadMixOfImages, validateImageContent, createProductValidator, createProduct);

// PUT /products/update/:id
router.put(
  '/update/:id',
  uploadMixOfImages,
  validateImageContent,
  updateProductValidator,
  updateProduct
);

router.delete('/:id', deleteProductValidator, deleteProduct);

export default router;