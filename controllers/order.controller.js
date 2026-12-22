/**
 * ============================================================================
 * File: controllers/order.controller.js
 * Track: Track 08 - Orders
 * Owner: Omar Abo El Magd
 * Description: Handles order creation from cart, user order queries, order
 *              cancellation with stock restoration, and admin order oversight.
 * ============================================================================
 */
import mongoose from "mongoose";
import Order, {
  OrderStatuses,
  PaymentMethods,
  AllowedStatusTransitions,
} from "../models/Order.model.js";
import Cart from "../models/Cart.model.js";
import Product from "../models/Product.model.js";
import ApiError from "../utils/apiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const round2 = (value) => Number(Number(value).toFixed(2));

const getQuerySource = (req) => req.validatedQuery || req.query || {};

const getPagination = (querySource) => {
  const page = Number(querySource.page ?? 1);
  const limit = Number(querySource.limit ?? 10);
  return {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, 100) : 10,
  };
};

const getStringFilter = (value) => {
  if (typeof value !== "string") return undefined;
  const cleanValue = value.trim();
  return cleanValue || undefined;
};

let orderTransactionsSupported = null;

const isUnsupportedTransactionError = (error) => {
  const message = String(error?.message || "");
  const causeMessage = String(error?.cause?.message || "");
  const originalMessage = String(error?.originalError?.message || "");
  return (
    error?.code === 20 ||
    error?.cause?.code === 20 ||
    error?.originalError?.code === 20 ||
    /transaction numbers are only allowed on a replica set member or mongos/i.test(
      message
    ) ||
    /transaction numbers are only allowed on a replica set member or mongos/i.test(
      causeMessage
    ) ||
    /transaction numbers are only allowed on a replica set member or mongos/i.test(
      originalMessage
    )
  );
};

const runOrderTransaction = async (callback) => {
  if (orderTransactionsSupported === false) {
    return callback(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await callback(session);
    });
    orderTransactionsSupported = true;
    return result;
  } catch (error) {
    if (isUnsupportedTransactionError(error)) {
      orderTransactionsSupported = false;
      return callback(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

const sessionOpts = (session) => (session ? { session } : {});

const handleErrorResponse = (res, error) => {
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }
  if (
    error?.name === "ValidationError" ||
    error?.name === "CastError" ||
    error?.code === 11000
  ) {
    return res.status(400).json({
      success: false,
      message:
        error?.name === "CastError" ? "Invalid identifier format" : error.message,
    });
  }
  console.error("Order Controller Error:", error);
  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};

const calculateOrderPrices = (subtotal, discount = 0) => {
  const cleanSubtotal = Number(subtotal);
  const cleanDiscount = Number(discount);
  if (!Number.isFinite(cleanSubtotal) || cleanSubtotal < 0) {
    throw new ApiError("Invalid subtotal amount", 400);
  }
  if (
    !Number.isFinite(cleanDiscount) ||
    cleanDiscount < 0 ||
    cleanDiscount > cleanSubtotal
  ) {
    throw new ApiError("Invalid discount amount", 400);
  }
  const roundedSubtotal = round2(cleanSubtotal);
  const roundedDiscount = round2(cleanDiscount);
  const shippingFee = roundedSubtotal >= 1000 ? 0 : 50;
  const tax = round2(roundedSubtotal * 0.14);
  const totalPrice = round2(
    roundedSubtotal + shippingFee + tax - roundedDiscount
  );
  if (!Number.isFinite(totalPrice) || totalPrice < 0) {
    throw new ApiError("Invalid total price", 400);
  }
  return {
    subtotal: roundedSubtotal,
    shippingFee,
    tax,
    discount: roundedDiscount,
    totalPrice,
  };
};

const buildOrderItems = (cartItems) => {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    throw new ApiError("Your cart is empty", 400);
  }
  return cartItems.map((item) => {
    const productDoc = item.product;
    const productId = productDoc?._id ?? item.product;
    if (
      !productDoc ||
      !productId ||
      !mongoose.isValidObjectId(productId) ||
      productDoc.isActive === false
    ) {
      throw new ApiError(
        "One or more cart items reference a missing or unavailable product",
        400
      );
    }
    const rawPrice = item.price ?? productDoc.price;
    if (rawPrice === null || rawPrice === undefined || rawPrice === "") {
      throw new ApiError("Invalid product price", 400);
    }
    const price = Number(rawPrice);
    const quantity = Number(item.quantity);
    if (
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      throw new ApiError("Invalid item price or quantity", 400);
    }
    const productName = productDoc.name || item.name;
    if (typeof productName !== "string" || !productName.trim()) {
      throw new ApiError("Invalid product name", 400);
    }
    const firstImage = productDoc.images?.[0];
    return {
      product: productId,
      name: productName,
      image: firstImage?.url || productDoc.imageCover || item.image || "",
      price: round2(price),
      quantity,
    };
  });
};

const groupQuantitiesByProduct = (items) => {
  const grouped = new Map();
  for (const item of items) {
    const key = String(item.product);
    if (grouped.has(key)) {
      grouped.get(key).quantity += item.quantity;
    } else {
      grouped.set(key, {
        product: item.product,
        name: item.name || key,
        quantity: item.quantity,
      });
    }
  }
  return Array.from(grouped.values());
};

const restoreOrderStock = async (order, session) => {
  if (order.stockRestored) {
    return;
  }
  const groupedItems = groupQuantitiesByProduct(order.items || []);
  for (const item of groupedItems) {
    const result = await Product.updateOne(
      { _id: item.product },
      { $inc: { stock: item.quantity } },
      sessionOpts(session)
    );
    if (result.matchedCount !== 1) {
      throw new ApiError(
        `Cannot restore stock for product: ${item.name}`,
        409
      );
    }
  }
  order.stockRestored = true;
};

export const createOrder = asyncHandler(async (req, res) => {
  try {
    const createdOrder = await runOrderTransaction(async (session) => {
      const cartQuery = Cart.findOne({ user: req.user._id }).populate(
        "items.product"
      );
      if (session) cartQuery.session(session);
      const cart = await cartQuery;

      if (!cart || !cart.items?.length) {
        throw new ApiError("Your cart is empty", 400);
      }
      const items = buildOrderItems(cart.items);
      const subtotal = round2(
        items.reduce((sum, item) => sum + item.price * item.quantity, 0)
      );

      let discount = Number(cart.discountAmount ?? 0);
      if (cart.coupon?.code) {
        if (cart.coupon.discountType === "percentage") {
          discount = round2((subtotal * Number(cart.coupon.discountValue || 0)) / 100);
        } else if (cart.coupon.discountType === "fixed") {
          discount = round2(Number(cart.coupon.discountValue || 0));
        }
      }
      discount = Math.min(Math.max(round2(discount), 0), subtotal);

      const prices = calculateOrderPrices(subtotal, discount);
      const paymentMethod = req.body.paymentMethod || "cash";
      if (!PaymentMethods.includes(paymentMethod)) {
        throw new ApiError("Invalid payment method", 400);
      }
      if (!req.body.shippingAddress) {
        throw new ApiError("Shipping address is required", 400);
      }
      const groupedItems = groupQuantitiesByProduct(items);
      for (const item of groupedItems) {
        const updatedProduct = await Product.findOneAndUpdate(
          { _id: item.product, isActive: true },
          { $inc: { sold: item.quantity } },
          { returnDocument: "after", ...sessionOpts(session) }
        );
        if (!updatedProduct) {
          throw new ApiError(`Product unavailable: ${item.name}`, 400);
        }
      }

      const [order] = await Order.create(
        [
          {
            user: req.user._id,
            items,
            shippingAddress: req.body.shippingAddress,
            paymentMethod,
            paymentStatus: "pending",
            ...prices,
            customerNote: req.body.customerNote || "",
          },
        ],
        sessionOpts(session)
      );

      cart.items = [];
      cart.coupon = undefined;
      await cart.save(sessionOpts(session));

      return order;
    });

    return res.status(201).json({
      success: true,
      message: "Order created successfully",
      data: createdOrder,
    });
  } catch (error) {
    return handleErrorResponse(res, error);
  }
});

export const getMyOrders = async (req, res) => {
  try {
    const querySource = getQuerySource(req);
    const { page, limit } = getPagination(querySource);
    const filter = { user: req.user._id };
    const status = getStringFilter(querySource.status);
    if (status) {
      if (!OrderStatuses.includes(status)) {
        throw new ApiError("Invalid order status", 400);
      }
      filter.status = status;
    }
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Order.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      data: orders,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return handleErrorResponse(res, error);
  }
};

export const getMyOrderById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError("Invalid order ID", 400);
    }
    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!order) {
      throw new ApiError("Order not found", 404);
    }
    return res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    return handleErrorResponse(res, error);
  }
};

export const cancelOrder = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError("Invalid order ID", 400);
    }
    const cancelledOrder = await runOrderTransaction(async (session) => {
      const orderQuery = Order.findOne({
        _id: req.params.id,
        user: req.user._id,
      });
      if (session) orderQuery.session(session);
      const order = await orderQuery;

      if (!order) {
        throw new ApiError("Order not found", 404);
      }
      if (!["pending", "confirmed"].includes(order.status)) {
        throw new ApiError(
          "Only pending or confirmed orders can be cancelled",
          400
        );
      }
      order.status = "cancelled";
      order.cancelledAt = new Date();
      await order.save(sessionOpts(session));
      await restoreOrderStock(order, session);
      return order;
    });

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      data: cancelledOrder,
    });
  } catch (error) {
    return handleErrorResponse(res, error);
  }
};

export const adminGetOrders = async (req, res) => {
  try {
    const querySource = getQuerySource(req);
    const { page, limit } = getPagination(querySource);
    const filter = {};
    const status = getStringFilter(querySource.status);
    const user = getStringFilter(querySource.user);
    if (status) {
      if (!OrderStatuses.includes(status)) {
        throw new ApiError("Invalid order status", 400);
      }
      filter.status = status;
    }
    if (user) {
      if (!mongoose.isValidObjectId(user)) {
        throw new ApiError("Invalid user ID", 400);
      }
      filter.user = user;
    }
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate("user", "username email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Order.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      data: orders,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return handleErrorResponse(res, error);
  }
};

export const adminGetOrderById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError("Invalid order ID", 400);
    }
    const order = await Order.findById(req.params.id).populate(
      "user",
      "username email"
    );
    if (!order) {
      throw new ApiError("Order not found", 404);
    }
    return res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    return handleErrorResponse(res, error);
  }
};

export const adminUpdateOrderStatus = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new ApiError("Invalid order ID", 400);
    }
    const updatedOrder = await runOrderTransaction(async (session) => {
      const orderQuery = Order.findById(req.params.id);
      if (session) orderQuery.session(session);
      const order = await orderQuery;

      if (!order) {
        throw new ApiError("Order not found", 404);
      }
      const oldStatus = order.status;
      const newStatus = req.body.status;
      if (newStatus !== undefined) {
        if (!OrderStatuses.includes(newStatus)) {
          throw new ApiError("Invalid order status", 400);
        }
        if (
          newStatus !== oldStatus &&
          !AllowedStatusTransitions[oldStatus]?.includes(newStatus)
        ) {
          throw new ApiError(
            `Cannot change order status from ${oldStatus} to ${newStatus}`,
            400
          );
        }
        if (newStatus !== oldStatus) {
          order.status = newStatus;
          if (newStatus === "cancelled" && !order.stockRestored) {
            order.cancelledAt = new Date();
            await restoreOrderStock(order, session);
          }
          if (newStatus === "delivered") {
            order.deliveredAt = new Date();
            if (
              order.paymentMethod === "cash" &&
              order.paymentStatus === "pending"
            ) {
              order.paymentStatus = "paid";
              order.paidAt = new Date();
            }
          }
        }
      }
      if (req.body.adminNote !== undefined) {
        order.adminNote = req.body.adminNote;
      }
      await order.save(sessionOpts(session));
      return order;
    });

    return res.status(200).json({
      success: true,
      message: "Order updated successfully",
      data: updatedOrder,
    });
  } catch (error) {
    return handleErrorResponse(res, error);
  }
};