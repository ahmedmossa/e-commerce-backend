
import express from 'express';

import {
    getMyWishlist,
    addProductToWishlist,
    removeProductFromWishlist,
    clearWishlist
} from '../controllers/wishlist.controller.js';

import { protect } from '../middlewares/auth.middleware.js';

const router = express.Router();

// Get current user's wishlist
router.get('/my', protect, getMyWishlist);

// Add product to wishlist
router.post('/add/:productId', protect, addProductToWishlist);

// Remove product from wishlist
router.delete('/remove/:productId', protect, removeProductFromWishlist);

// Clear user's wishlist
router.delete('/clear', protect, clearWishlist);

export default router;
