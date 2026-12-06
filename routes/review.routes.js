const express = require('express');
const router = express.Router({ mergeParams: true });

const {
  createReview,
  getAllReviews,
  getReviewById,
  updateReview,
  deleteReview,
} = require('../controllers/review.controller');

// تأكدي من مطابقة أسماء دوال الميدل وير في ملف middlewares/auth.middleware.js عندك
const authMiddleware = require('../middlewares/auth.middleware');
const protect = authMiddleware.protect || authMiddleware.verifyToken || authMiddleware;

router
  .route('/')
  .get(getAllReviews)
  .post(protect, createReview);

router
  .route('/:id')
  .get(getReviewById)
  .patch(protect, updateReview)
  .delete(protect, deleteReview);

module.exports = router;