import express from 'express';
import {
  createReview,
  getAllReviews,
  getReviewById,
  updateReview,
  deleteReview,
} from '../controllers/review.controller.js';
import * as authMiddleware from '../middlewares/auth.middleware.js';

const router = express.Router({ mergeParams: true });
const protect = authMiddleware.protect || authMiddleware.verifyToken || authMiddleware.default;

router
  .route('/')
  .get(getAllReviews)
  .post(protect, createReview);

router
  .route('/:id')
  .get(getReviewById)
  .patch(protect, updateReview)
  .delete(protect, deleteReview);

export default router;