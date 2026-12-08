import { jest } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import connectDB from '../../config/db.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';


const { default: PaymentLog } = await import('../../models/paymentLog.model.js');

const paymentIntentsCreateMock = jest.fn().mockResolvedValue({
  id: 'pi_test_123456',
  client_secret: 'pi_test_123456_secret_abc',
  amount: 114000,
  currency: 'egp',
  status: 'requires_payment_method',
});

const paymentIntentsRetrieveMock = jest.fn();
const paymentIntentsCancelMock = jest.fn();
const constructEventMock = jest.fn();

jest.unstable_mockModule('../../config/stripe.js', () => ({
  default: {
    paymentIntents: {
      create: paymentIntentsCreateMock,
      retrieve: paymentIntentsRetrieveMock,
      cancel: paymentIntentsCancelMock,
    },
    webhooks: {
      constructEvent: constructEventMock,
    },
  },
}));

const { default: app } = await import('../../index.js');
const { default: Category } = await import('../../models/category.model.js');
const { default: Product } = await import('../../models/Product.model.js');
const { default: Cart } = await import('../../models/Cart.model.js');
const { default: Order } = await import('../../models/Order.model.js');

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
    isActive: true,
    createdBy: ownerId,
  });
};

describe('Orders, Payments & Admin Integration Endpoints', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDatabase();
    jest.clearAllMocks();
    paymentIntentsCreateMock.mockResolvedValue({
      id: 'pi_test_123456',
      client_secret: 'pi_test_123456_secret_abc',
      amount: 114000,
      currency: 'egp',
      status: 'requires_payment_method',
    });
  });

  test('Orders flow -> GET /orders/my empty & GET /orders/my/:id 404/400 validation', async () => {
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
    expect([400, 404]).toContain(invalidIdRes.status);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app)
      .get(`/orders/my/${missingId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  test('Full order lifecycle -> POST /orders, PATCH /orders/my/:id/cancel restores stock, and admin status transitions', async () => {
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

    // Reject invalid status transition before confirmation/processing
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

    // Customer cancels confirmed order -> stock should be restored (+2)
    const cancelRes = await request(app)
      .patch(`/orders/my/${createdOrder._id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');

    const restoredProduct = await Product.findById(product._id);
    expect(restoredProduct.stock).toBe(12);
  });

  test('PaymentIntent endpoint -> POST /payment/create-payment-intent rejects cash order and succeeds for stripe order', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer, token: customerToken } = await createAuthenticatedUser({ role: 'customer' });
    const product = await createSampleProduct(admin._id, { price: 1000, stock: 10 });

    const cashOrder = await Order.create({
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
      totalPrice: 1140,
    });

    const cashIntentRes = await request(app)
      .post('/payment/create-payment-intent')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: cashOrder._id.toString() });
    expect(cashIntentRes.status).toBe(400);

    const stripeOrder = await Order.create({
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
      paymentMethod: 'stripe',
      paymentStatus: 'pending',
      subtotal: 1000,
      shippingFee: 0,
      tax: 140,
      discount: 0,
      totalPrice: 1140,
    });

    const stripeIntentRes = await request(app)
      .post('/payment/create-payment-intent')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: stripeOrder._id.toString() });

    expect([200, 201]).toContain(stripeIntentRes.status);
    expect(stripeIntentRes.body.success).toBe(true);
    expect(stripeIntentRes.body.data.paymentIntentId).toBe('pi_test_123456');
    expect(paymentIntentsCreateMock).toHaveBeenCalledTimes(1);
  });

  test('Admin dashboard & resources endpoints -> protected against customer (403) and accessible to admin', async () => {
    const { token: customerToken } = await createAuthenticatedUser({ role: 'customer' });
    const { user: admin, token: adminToken } = await createAuthenticatedUser({ role: 'admin' });

    const forbiddenRes = await request(app)
      .get('/admin/dashboard')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbiddenRes.status).toBe(403);

    const dashRes = await request(app)
      .get('/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.success).toBe(true);
    expect(dashRes.body.data).toHaveProperty('totalOrders');
    expect(dashRes.body.data).toHaveProperty('totalCustomers');

    const usersRes = await request(app)
      .get('/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(usersRes.status).toBe(200);

    const ordersRes = await request(app)
      .get('/admin/orders')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ordersRes.status).toBe(200);

    const product = await createSampleProduct(admin._id);
    await Cart.create({
      user: admin._id,
      items: [
        {
          product: product._id,
          name: product.name,
          image: product.imageCover,
          price: product.price,
          quantity: 1,
        },
      ],
    });

    const cartsRes = await request(app)
      .get('/admin/carts')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(cartsRes.status).toBe(200);

    const wishlistsRes = await request(app)
      .get('/admin/wishlists')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(wishlistsRes.status).toBe(200);
  });

  test('Stripe webhook -> rejects missing signature with 400', async () => {
    const res = await request(app)
      .post('/payment/webhook')
      .send({ type: 'payment_intent.succeeded' });

    expect(res.status).toBe(400);
  });

test('Protected routes return 401 without token and invalid Order prices fail validation', async () => {
    const unauthRes = await request(app).get('/orders/my');
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.success).toBe(false);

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
        totalPrice: 9999, // mismatched totalPrice
      })
    ).rejects.toThrow();
  });

  test('Stripe webhook -> processes payment_intent.succeeded once (idempotent) and marks order paid', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer } = await createAuthenticatedUser({ role: 'customer' });
    const product = await createSampleProduct(admin._id, { price: 1000, stock: 10 });

    const paymentIntentId = 'pi_test_webhook_999';
    const eventId = 'evt_test_webhook_unique_1';

    const order = await Order.create({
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
      paymentMethod: 'stripe',
      paymentStatus: 'pending',
      subtotal: 1000,
      shippingFee: 0,
      tax: 140,
      discount: 0,
      totalPrice: 1140,
    });

    await PaymentLog.create({
      user: customer._id,
      order: order._id,
      paymentIntentId,
      amount: 114000,
      currency: 'egp',
      status: 'pending',
    });

    constructEventMock.mockReturnValue({
      id: eventId,
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: paymentIntentId,
          amount: 114000,
          currency: 'egp',
          status: 'succeeded',
        },
      },
    });

    const firstRes = await request(app)
      .post('/payment/webhook')
      .set('stripe-signature', 't=123,v1=valid_sig')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ id: eventId, type: 'payment_intent.succeeded' }));

    expect(firstRes.status).toBe(200);

    const paidOrder = await Order.findById(order._id);
    expect(paidOrder.paymentStatus).toBe('paid');
    expect(paidOrder.transactionId).toBe(paymentIntentId);
    expect(paidOrder.paidAt).toBeDefined();

    // Duplicate event delivery should be safely ignored via idempotency
    const secondRes = await request(app)
      .post('/payment/webhook')
      .set('stripe-signature', 't=123,v1=valid_sig')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ id: eventId, type: 'payment_intent.succeeded' }));

    expect(secondRes.status).toBe(200);
  });


  test('Order model & direct order creation sanity check', async () => {
    const { user: customer } = await createAuthenticatedUser({ role: 'customer' });
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const product = await createSampleProduct(admin._id, { price: 1000, stock: 10 });

    const order = await Order.create({
      user: customer._id,
      items: [
        {
          product: product._id,
          name: product.name,
          image: product.imageCover,
          price: product.price,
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
      totalPrice: 1140,
    });

    expect(order._id).toBeDefined();
    expect(order.status).toBe('pending');
    expect(order.totalPrice).toBe(1140);
  });
});