/**
 * ============================================================================
 * File: controllers/admin.controller.js
 * Track: Track 10 - Analytics & Admin Dashboard
 * Owner: Eithar Ahmed
 * Description: Production-grade controller for admin operations including
 *              dashboard analytics, user management, order management,
 *              and retrieving paginated active carts and wishlists. Utilizes
 *              asyncHandler and ApiError for unified error handling.
 * ============================================================================
 */

import User from '../models/User.model.js';
import Order, { OrderStatuses, AllowedStatusTransitions } from '../models/Order.model.js';
import Product from '../models/Product.model.js';
import Cart from '../models/Cart.model.js';
import Wishlist from '../models/Wishlist.model.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/apiError.js';

const getQueryInput = (req) => req.validatedData || req.validatedQuery || req.query || {};

const getPagination = (source) => {
  const page = Math.max(parseInt(source.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(source.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

// ==================== Dashboard ====================

// @desc    Get Dashboard Stats
// @route   GET /admin/dashboard
// @access  Admin
export const getDashboardStats = asyncHandler(async (req, res, next) => {
  // 1. إجمالي الإيرادات
  const revenueResult = await Order.aggregate([
    { $match: { status: 'delivered' } },
    { $group: { _id: null, total: { $sum: '$totalPrice' } } },
  ]);
  const totalRevenue = revenueResult[0]?.total || 0;

  // 2. معدل النمو (Growth Rate)
  const now = new Date();
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  const thisMonthRevenueResult = await Order.aggregate([
    { $match: { status: 'delivered', createdAt: { $gte: startOfThisMonth } } },
    { $group: { _id: null, total: { $sum: '$totalPrice' } } },
  ]);
  const thisMonthRevenue = thisMonthRevenueResult[0]?.total || 0;

  const lastMonthRevenueResult = await Order.aggregate([
    {
      $match: {
        status: 'delivered',
        createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth },
      },
    },
    { $group: { _id: null, total: { $sum: '$totalPrice' } } },
  ]);
  const lastMonthRevenue = lastMonthRevenueResult[0]?.total || 0;

  let growthRate = 0;
  if (lastMonthRevenue > 0) {
    growthRate = ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100;
  } else if (thisMonthRevenue > 0) {
    growthRate = 100;
  }

  // 3. عدد الطلبات + إحصائيات الحالات
  const totalOrders = await Order.countDocuments();

  const orderCountsResult = await Order.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const statusMap = {};
  orderCountsResult.forEach((item) => {
    statusMap[item._id] = item.count;
  });

  const ordersSummary = {
    total: totalOrders,
    pending: statusMap.pending || 0,
    confirmed: statusMap.confirmed || 0,
    processing: statusMap.processing || 0,
    shipped: statusMap.shipped || 0,
    delivered: statusMap.delivered || 0,
    cancelled: statusMap.cancelled || 0,
    returned: statusMap.returned || 0,
  };

  const ordersByStatus = orderCountsResult.map((item) => ({
    _id: item._id,
    count: item.count,
  }));

  // 4. أفضل 5 منتجات مبيعاً
  const topProducts = await Order.aggregate([
    { $match: { status: 'delivered' } },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        name: { $first: '$items.name' },
        image: { $first: '$items.image' },
        totalSold: { $sum: '$items.quantity' },
        revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
      },
    },
    { $sort: { totalSold: -1 } },
    { $limit: 5 },
    { $project: { _id: 1, name: 1, image: 1, totalSold: 1, revenue: 1 } },
  ]);

  // 5. إيرادات آخر 7 أيام
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const dailyRevenue = await Order.aggregate([
    { $match: { createdAt: { $gte: sevenDaysAgo }, status: 'delivered' } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        revenue: { $sum: '$totalPrice' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 1, revenue: 1, orders: 1 } },
  ]);

  // 6. آخر 5 طلبات
  const recentOrders = await Order.find()
    .sort({ createdAt: -1 })
    .limit(5)
    .populate({ path: 'user', select: 'username email', strictPopulate: false });

  // 7. عدد العملاء
  const totalCustomers = await User.countDocuments({ role: 'customer' });

  res.status(200).json({
    success: true,
    dashboard: {
      orders: ordersSummary,
      revenue: {
        total: totalRevenue,
        thisMonth: thisMonthRevenue,
        lastMonth: lastMonthRevenue,
        growthPercent: lastMonthRevenue > 0 || thisMonthRevenue > 0 ? growthRate : null,
      },
      recentOrders,
      topProducts,
      ordersByStatus,
      dailyRevenue,
      totalCustomers,
    },
  });
});

// ==================== Users Management ====================

// @desc    Get all users
// @route   GET /admin/users
// @access  Admin
export const getAllUsers = asyncHandler(async (req, res, next) => {
  const query = getQueryInput(req);
  const { page, limit, skip } = getPagination(query);
  const filter = query.role ? { role: query.role } : {};

  const [users, totalUsers] = await Promise.all([
    User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: users.length,
    total: totalUsers,
    page,
    pages: Math.ceil(totalUsers / limit),
    data: users,
  });
});

// @desc    Get single user
// @route   GET /admin/users/:id
// @access  Admin
export const getUserById = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id).select('-password');
  if (!user) {
    throw new ApiError('User not found', 404);
  }
  res.status(200).json({ success: true, data: user });
});

// @desc    Update user role
// @route   PATCH /admin/users/:id
// @access  Admin
export const updateUser = asyncHandler(async (req, res, next) => {
  const { role } = req.validatedData || req.body;
  if (req.params.id === req.user._id.toString()) {
    throw new ApiError('You cannot change your own role', 400);
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { role },
    { returnDocument: 'after', runValidators: true }
  ).select('-password');

  if (!user) {
    throw new ApiError('User not found', 404);
  }
  res.status(200).json({ success: true, data: user });
});

// @desc    Delete user
// @route   DELETE /admin/users/:id
// @access  Admin
export const deleteUser = asyncHandler(async (req, res, next) => {
  if (req.params.id === req.user._id.toString()) {
    throw new ApiError('You cannot delete yourself', 400);
  }

  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) {
    throw new ApiError('User not found', 404);
  }
  res.status(200).json({ success: true, message: 'User deleted successfully' });
});

// ==================== Orders Management ====================

// @desc    Get all orders
// @route   GET /admin/orders
// @access  Admin
export const getAllOrders = asyncHandler(async (req, res, next) => {
  const query = getQueryInput(req);
  const { page, limit, skip } = getPagination(query);
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }

  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) {
      const fromDate = new Date(query.from);
      if (!Number.isNaN(fromDate.getTime())) {
        filter.createdAt.$gte = fromDate;
      }
    }
    if (query.to) {
      const toDate = new Date(query.to);
      if (!Number.isNaN(toDate.getTime())) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.to).trim())) {
          toDate.setUTCHours(23, 59, 59, 999);
        }
        filter.createdAt.$lte = toDate;
      }
    }
  }

  const [orders, totalOrders] = await Promise.all([
    Order.find(filter)
      .populate({ path: 'user', select: 'username email', strictPopulate: false })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: orders.length,
    total: totalOrders,
    page,
    pages: Math.ceil(totalOrders / limit),
    data: orders,
  });
});

// @desc    Get single order
// @route   GET /admin/orders/:id
// @access  Admin
export const getOrderById = asyncHandler(async (req, res, next) => {
  const order = await Order.findById(req.params.id)
    .populate({ path: 'user', select: 'username email', strictPopulate: false });

  if (!order) {
    throw new ApiError('Order not found', 404);
  }
  res.status(200).json({ success: true, data: order });
});

// @desc    Update order status
// @route   PATCH /admin/orders/:id/status
// @access  Admin
export const updateOrderStatus = asyncHandler(async (req, res, next) => {
  const { status, adminNote } = req.validatedData || req.body;

  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new ApiError('Order not found', 404);
  }

  const oldStatus = order.status;

  if (status !== undefined) {
    if (!OrderStatuses.includes(status)) {
      throw new ApiError('Invalid order status', 400);
    }

    if (
      status !== oldStatus &&
      !AllowedStatusTransitions[oldStatus]?.includes(status)
    ) {
      throw new ApiError(
        `Cannot change order status from ${oldStatus} to ${status}`,
        400
      );
    }

    if (status !== oldStatus) {
      order.status = status;

      if (status === 'cancelled') {
        order.cancelledAt = new Date();
        const grouped = new Map();
        for (const item of order.items || []) {
          const key = String(item.product);
          grouped.set(key, (grouped.get(key) || 0) + Number(item.quantity || 0));
        }
        for (const [productId, qty] of grouped.entries()) {
          if (qty > 0) {
            await Product.updateOne(
              { _id: productId },
              { $inc: { stock: qty } }
            );
          }
        }
      }

      if (status === 'delivered') {
        order.deliveredAt = new Date();
        if (order.paymentMethod === 'cash' && order.paymentStatus === 'pending') {
          order.paymentStatus = 'paid';
          order.paidAt = new Date();
        }
      }
    }
  }

  if (adminNote !== undefined) {
    order.adminNote = adminNote;
  }

  await order.save();

  res.status(200).json({
    success: true,
    message: `Status updated to ${order.status}`,
    data: order,
  });
});

// @desc    Delete order
// @route   DELETE /admin/orders/:id
// @access  Admin
export const deleteOrder = asyncHandler(async (req, res, next) => {
  const order = await Order.findByIdAndDelete(req.params.id);
  if (!order) {
    throw new ApiError('Order not found', 404);
  }
  res.status(200).json({ success: true, message: 'Order deleted successfully' });
});

// ==================== Carts Management ====================

// @desc    Get all carts
// @route   GET /admin/carts
// @access  Admin
export const getAllCarts = asyncHandler(async (req, res, next) => {
  const query = getQueryInput(req);
  const { page, limit, skip } = getPagination(query);

  const [carts, totalCarts] = await Promise.all([
    Cart.find()
      .populate({ path: 'user', select: 'username email', strictPopulate: false })
      .populate({ path: 'items.product', select: 'name price images', strictPopulate: false })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Cart.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    count: carts.length,
    total: totalCarts,
    page,
    pages: Math.ceil(totalCarts / limit),
    data: carts,
  });
});

// ==================== Wishlists Management ====================

// @desc    Get all wishlists
// @route   GET /admin/wishlists
// @access  Admin
export const getAllWishlists = asyncHandler(async (req, res, next) => {
  const query = getQueryInput(req);
  const { page, limit, skip } = getPagination(query);

  const [wishlists, totalWishlists] = await Promise.all([
    Wishlist.find()
      .populate({ path: 'user', select: 'username email', strictPopulate: false })
      .populate({ path: 'products', select: 'name price images', strictPopulate: false })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Wishlist.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    count: wishlists.length,
    total: totalWishlists,
    page,
    pages: Math.ceil(totalWishlists / limit),
    data: wishlists,
  });
});