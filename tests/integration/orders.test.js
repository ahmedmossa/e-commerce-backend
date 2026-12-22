/**
 * ============================================================================
 * File: tests/integration/orders.test.js
 * Track: Track 08 - Orders
 * Owner: Omar Abo El Magd / Ahmed Ibrahim Mossa (QA)
 * Description: Integration tests for /orders endpoints covering order creation
 *              from cart, price/tax/shipping calculations, status transitions,
 *              cancellation with stock restoration, and admin order oversight.
 * ============================================================================
 */
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../index.js';
import connectDB from '../../config/db.js';
import Category from '../../models/category.model.js';
import Product from '../../models/Product.model.js';
import Cart from '../../models/Cart.model.js';
import Order from '../../models/Order.model.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';

const validShippingAddress = {
  fullName: 'Ahmed Mossa',
  phone: '01012345678',
  country: 'Saudi Arabia',
  city: 'Jeddah',
  address: 'Prince Sultan St, Al Rawdah',
  postalCode: '23434',
};

const createSampleProduct = async (ownerId, overrides = {}) => {
  let category = await Category.findOne({ name: 'OrdersCategory' });
  if (!category) {
    category = await Category.create({
      name: 'OrdersCategory',
      image: { url: 'https://example.com/ord-cat.png', public_id: 'ord_cat_pid' },
    });
  }

  return Product.create({
    name: overrides.name || 'Order Test Product',
    description: overrides.description || 'Detailed description for order test product',
    price: overrides.price ?? 1000,
    stock: overrides.stock ?? 25,
    imageCover: 'https://example.com/ord-prod.jpg',
    images: [{ public_id: 'ord_prod_1', url: 'https://example.com/ord-prod.jpg' }],
    category: category._id,
    isActive: overrides.isActive ?? true,
    createdBy: ownerId,
  });
};

describe('Orders Integration Endpoints (/orders)', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  test('Protected routes return 401 without token, GET /orders/my returns empty list, and GET /orders/my/:id validates 400/404', async () => {
    const unauthRes = await request(app).get('/orders/my');
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.success).toBe(false);

    const { token: userToken } = await createAuthenticatedUser({ role: 'customer' });

    const listRes = await request(app)
      .get('/orders/my')
      .set('Authorization', `Bearer ${userToken}`);
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.data)).toBe(true);
    expect(listRes.body.data.length).toBe(0);

    const invalidIdRes = await request(app)
      .get('/orders/my/not-a-valid-id')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invalidIdRes.status).toBe(400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app)
      .get(`/orders/my/${missingId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  test('Full order lifecycle -> POST /orders clears cart, enforces status transitions, and PATCH /orders/my/:id/cancel restores stock', async () => {
    const { user: admin, token: adminToken } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer, token: customerToken } = await createAuthenticatedUser({ role: 'customer' });

    const product = await createSampleProduct(admin._id, { price: 1000, stock: 10 });

    await Cart.create({
      user: customer._id,
      items: [
        {
          product: product._id,
          name: product.name,
          image: product.imageCover,
          price: product.price,
          quantity: 2,
        },
      ],
    });

    const createRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shippingAddress: validShippingAddress,
        paymentMethod: 'cash',
        customerNote: 'Please call before delivery',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    const createdOrder = createRes.body.data;
    expect(createdOrder.subtotal).toBe(2000);
    expect(createdOrder.shippingFee).toBe(0);
    expect(createdOrder.tax).toBe(280);
    expect(createdOrder.totalPrice).toBe(2280);

    const cartAfterOrder = await Cart.findOne({ user: customer._id });
    expect(cartAfterOrder.items.length).toBe(0);

    // Reject invalid status transition (pending -> delivered directly)
    const invalidTransitionRes = await request(app)
      .patch(`/orders/admin/${createdOrder._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'delivered' });
    expect(invalidTransitionRes.status).toBe(400);

    // Valid transition: pending -> confirmed
    const confirmRes = await request(app)
      .patch(`/orders/admin/${createdOrder._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'confirmed', adminNote: 'Confirmed by admin' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.status).toBe('confirmed');

    // Customer cancels confirmed order -> stock is restored (+2)
    const cancelRes = await request(app)
      .patch(`/orders/my/${createdOrder._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');

    const restoredProduct = await Product.findById(product._id);
    expect(restoredProduct.stock).toBe(12);
  });

  test('Order edge cases -> rejects empty cart or inactive product in cart, updates adminNote, and marks cash order paid on delivered', async () => {
    const { user: admin, token: adminToken } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer, token: customerToken } = await createAuthenticatedUser({ role: 'customer' });

    // Empty cart -> 400
    const emptyCartRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ shippingAddress: validShippingAddress });
    expect(emptyCartRes.status).toBe(400);

    // Inactive product in cart -> 400
    const inactiveProduct = await createSampleProduct(admin._id, {
      name: 'Unavailable Order Item',
      price: 500,
      stock: 5,
    });
    await Product.findByIdAndUpdate(inactiveProduct._id, { isActive: false });

    await Cart.create({
      user: customer._id,
      items: [
        {
          product: inactiveProduct._id,
          name: inactiveProduct.name,
          image: inactiveProduct.imageCover,
          price: 500,
          quantity: 1,
        },
      ],
    });

    const inactiveCartOrderRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ shippingAddress: validShippingAddress });
    expect(inactiveCartOrderRes.status).toBe(400);

    // Valid active product -> create cash order and progress to delivered (sets paymentStatus = paid)
    await Product.findByIdAndUpdate(inactiveProduct._id, { isActive: true });
    const validOrderRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shippingAddress: validShippingAddress,
        paymentMethod: 'cash',
      });
    expect(validOrderRes.status).toBe(201);
    const orderId = validOrderRes.body.data._id;

    // Update adminNote only
    const noteRes = await request(app)
      .patch(`/orders/admin/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNote: 'Priority delivery' });
    expect(noteRes.status).toBe(200);
    expect(noteRes.body.data.adminNote).toBe('Priority delivery');

    // pending -> confirmed -> processing -> shipped -> delivered
    await request(app)
      .patch(`/orders/admin/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'confirmed' });

    await request(app)
      .patch(`/orders/admin/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'processing' });

    await request(app)
      .patch(`/orders/admin/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'shipped' });

    const deliveredRes = await request(app)
      .patch(`/orders/admin/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'delivered' });

    expect(deliveredRes.status).toBe(200);
    expect(deliveredRes.body.data.status).toBe('delivered');
    expect(deliveredRes.body.data.paymentStatus).toBe('paid');
    expect(deliveredRes.body.data.paidAt).toBeTruthy();
  });

  test('Order model price validation rejects mismatched totalPrice', async () => {
    const { user: customer } = await createAuthenticatedUser({ role: 'customer' });
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const product = await createSampleProduct(admin._id, { price: 1000, stock: 10 });

    await expect(
      Order.create({
        user: customer._id,
        items: [
          {
            product: product._id,
            name: product.name,
            image: product.imageCover,
            price: 1000,
            quantity: 1,
          },
        ],
        shippingAddress: validShippingAddress,
        paymentMethod: 'cash',
        paymentStatus: 'pending',
        subtotal: 1000,
        shippingFee: 0,
        tax: 140,
        discount: 0,
        totalPrice: 9999,
      })
    ).rejects.toThrow();
  });
});