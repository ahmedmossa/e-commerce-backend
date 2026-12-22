/**
 * ============================================================================
 * File: validations/order.validation.js
 * Track: Track 08 - Orders
 * Owner: Omar Abo El Magd
 * Description: Joi validation schemas for order creation, order IDs, user/admin
 *              order queries, and admin status updates.
 * ============================================================================
 */
import Joi from "joi";
import { OrderStatuses, PaymentMethods } from "../models/Order.model.js";

const objectId = Joi.string().hex().length(24);

const shippingAddressSchema = Joi.object({
  fullName: Joi.string().trim().min(3).max(100).required(),
  phone: Joi.alternatives()
    .try(Joi.string().trim().min(7).max(20), Joi.number())
    .required(),
  country: Joi.string().trim().min(2).max(60).required(),
  city: Joi.string().trim().min(2).max(60).required(),
  address: Joi.string().trim().min(5).max(250).required(),
  postalCode: Joi.alternatives()
    .try(Joi.string().trim().min(2).max(20), Joi.number())
    .required(),
});

export const createOrderSchema = Joi.object({
  shippingAddress: shippingAddressSchema.required(),
  paymentMethod: Joi.string()
    .valid(...PaymentMethods)
    .default("cash"),
  customerNote: Joi.string().trim().max(1000).allow("").default(""),
});

export const orderIdParamSchema = Joi.object({
  id: objectId.required(),
});

export const myOrdersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  status: Joi.string().valid(...OrderStatuses),
});

export const adminOrdersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  status: Joi.string().valid(...OrderStatuses),
  user: objectId,
});

export const updateOrderStatusSchema = Joi.object({
  status: Joi.string().valid(...OrderStatuses),
  adminNote: Joi.string().trim().max(1000).allow(""),
}).or("status", "adminNote");
