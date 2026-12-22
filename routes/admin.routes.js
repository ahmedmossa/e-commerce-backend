/**
 * ============================================================================
 * File: routes/admin.routes.js
 * Track: Track 10 - Analytics & Admin Dashboard
 * Owner: Eithar Ahmed
 * Description: Express router for admin dashboard endpoints. Enforces
 *              authentication, role-based authorization, and input validation
 *              using express-validator middlewares.
 * ============================================================================
 */

import express from 'express';
import { protect, allowedTo } from '../middlewares/auth.middleware.js';
import {
  mongoIdValidator,
  getUsersQueryValidator,
  updateUserRoleValidator,
  getOrdersQueryValidator,
  updateOrderStatusValidator,
    paginationQueryValidator,
} from '../validations/admin.validation.js';

import {
  getDashboardStats,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  deleteOrder,
  getAllCarts,
  getAllWishlists,
} from '../controllers/admin.controller.js';

const router = express.Router();

// حماية جميع مسارات لوحة تحكم الأدمن
router.use(protect, allowedTo('admin'));

// Dashboard
router.get('/dashboard', getDashboardStats);

// Users Management
router.get('/users', getUsersQueryValidator, getAllUsers);
router.get('/users/:id', mongoIdValidator, getUserById);
router.patch('/users/:id', updateUserRoleValidator, updateUser);
router.delete('/users/:id', mongoIdValidator, deleteUser);

// Orders Management
router.get('/orders', getOrdersQueryValidator, getAllOrders);
router.get('/orders/:id', mongoIdValidator, getOrderById);
router.patch('/orders/:id/status', updateOrderStatusValidator, updateOrderStatus);
router.delete('/orders/:id', mongoIdValidator, deleteOrder);

// Carts & Wishlists
router.get('/carts', paginationQueryValidator, getAllCarts);
router.get('/wishlists', paginationQueryValidator, getAllWishlists);

export default router;