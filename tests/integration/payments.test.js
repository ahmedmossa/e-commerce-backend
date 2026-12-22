/**
 * ============================================================================
 * File: tests/integration/payments.test.js
 * Track: Track 09 - Stripe Payments & Webhooks
 * Owner: Deema Sameh / Ahmed Ibrahim Mossa (QA)
 * Description: Integration tests for /payment endpoints covering PaymentIntent
 *              creation/reuse/replacement, eligibility checks, webhook
 *              signature checks, succeeded/failed events, and idempotency.
 * ============================================================================
 */
import { jest } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import connectDB from '../../config/db.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';

const paymentIntentsCreateMock = jest.fn();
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
const { default: Order } = await import('../../models/Order.model.js');
const { default: PaymentLog } = await import('../../models/paymentLog.model.js');

const validShippingAddress = {
  fullName: 'Ahmed Mossa',
  phone: '01012345678',
  country: 'Saudi Arabia',
  city: 'Jeddah',
  address: 'Prince Sultan St, Al Rawdah',
  postalCode: '23434',
};

const createSampleProduct = async (ownerId, overrides = {}) => {
  let category = await Category.findOne({ name: 'PaymentsCategory' });
  if (!category) {
    category = await Category.create({
      name: 'PaymentsCategory',
      image: { url: 'https://example.com/pay-cat.png', public_id: 'pay_cat_pid' },
    });
  }

  return Product.create({
    name: overrides.name || 'Payment Test Product',
    description: overrides.description || 'Detailed description for payment test product',
    price: overrides.price ?? 1000,
    stock: overrides.stock ?? 25,
    imageCover: 'https://example.com/pay-prod.jpg',
    images: [{ public_id: 'pay_prod_1', url: 'https://example.com/pay-prod.jpg' }],
    category: category._id,
    isActive: overrides.isActive ?? true,
    createdBy: ownerId,
  });
};

const createSampleOrder = async (userId, product, overrides = {}) =>
  Order.create({
    user: userId,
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
    paymentMethod: overrides.paymentMethod ?? 'stripe',
    paymentStatus: overrides.paymentStatus ?? 'pending',
    status: overrides.status ?? 'pending',
    subtotal: 1000,
    shippingFee: 0,
    tax: 140,
    discount: 0,
    totalPrice: 1140,
  });

describe('Payments Integration Endpoints (/payment)', () => {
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

  test('POST /payment/create-payment-intent -> requires auth (401), validates orderId & eligibility (400), and succeeds for stripe order', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer, token: customerToken } = await createAuthenticatedUser({
      role: 'customer',
    });
    const product = await createSampleProduct(admin._id, { price: 1000, stock: 10 });

    const unauthRes = await request(app)
      .post('/payment/create-payment-intent')
      .send({ orderId: new mongoose.Types.ObjectId().toString() });
    expect(unauthRes.status).toBe(401);

    const invalidIdRes = await request(app)
      .post('/payment/create-payment-intent')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: 'not-a-valid-id' });
    expect(invalidIdRes.status).toBe(400);

    const cashOrder = await createSampleOrder(customer._id, product, {
      paymentMethod: 'cash',
    });
    const cashIntentRes = await request(app)
      .post('/payment/create-payment-intent')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: cashOrder._id.toString() });
    expect(cashIntentRes.status).toBe(400);

    const paidOrder = await createSampleOrder(customer._id, product, {
      paymentMethod: 'stripe',
      paymentStatus: 'paid',
    });
    const paidIntentRes = await request(app)
      .post('/payment/create-payment-intent')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: paidOrder._id.toString() });
    expect(paidIntentRes.status).toBe(400);

    const stripeOrder = await createSampleOrder(customer._id, product, {
      paymentMethod: 'stripe',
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

  test('POST /payment/create-payment-intent -> reuses valid PaymentIntent (200) and cancels/replaces when intent is canceled', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer, token: customerToken } = await createAuthenticatedUser({
      role: 'customer',
    });
    const product = await createSampleProduct(admin._id, { price: 1000, stock: 10 });
    const order = await createSampleOrder(customer._id, product, { paymentMethod: 'stripe' });

    const existingLog = await PaymentLog.create({
      user: customer._id,
      order: order._id,
      paymentIntentId: 'pi_existing_reusable',
      amount: 114000,
      currency: 'egp',
      status: 'pending',
    });

    paymentIntentsRetrieveMock.mockResolvedValueOnce({
      id: 'pi_existing_reusable',
      client_secret: 'pi_existing_reusable_secret',
      amount: 114000,
      currency: 'egp',
      status: 'requires_payment_method',
    });

    const reuseRes = await request(app)
      .post('/payment/create-payment-intent')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: order._id.toString() });

    expect(reuseRes.status).toBe(200);
    expect(reuseRes.body.data.paymentIntentId).toBe('pi_existing_reusable');
    expect(paymentIntentsCreateMock).not.toHaveBeenCalled();

    // Now simulate existing PaymentIntent canceled on Stripe -> creates new one and marks previous pending log cancelled
    paymentIntentsRetrieveMock.mockResolvedValueOnce({
      id: 'pi_existing_reusable',
      client_secret: 'pi_existing_reusable_secret',
      amount: 114000,
      currency: 'egp',
      status: 'canceled',
    });

    paymentIntentsCreateMock.mockResolvedValueOnce({
      id: 'pi_replacement_new',
      client_secret: 'pi_replacement_new_secret',
      amount: 114000,
      currency: 'egp',
      status: 'requires_payment_method',
    });

    const replaceRes = await request(app)
      .post('/payment/create-payment-intent')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: order._id.toString() });

    expect(replaceRes.status).toBe(201);
    expect(replaceRes.body.data.paymentIntentId).toBe('pi_replacement_new');

    const refreshedPrevLog = await PaymentLog.findById(existingLog._id);
    expect(refreshedPrevLog.status).toBe('cancelled');
  });

  test('POST /payment/webhook -> rejects missing signature (400), marks failed on payment_failed, and processes payment_intent.succeeded idempotently', async () => {
    const missingSigRes = await request(app)
      .post('/payment/webhook')
      .send({ type: 'payment_intent.succeeded' });
    expect(missingSigRes.status).toBe(400);

    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer } = await createAuthenticatedUser({ role: 'customer' });
    const product = await createSampleProduct(admin._id, { price: 1000, stock: 10 });
    const order = await createSampleOrder(customer._id, product, { paymentMethod: 'stripe' });

    const paymentIntentId = 'pi_test_webhook_999';
    const failEventId = 'evt_test_webhook_failed_1';
    const successEventId = 'evt_test_webhook_succeeded_1';

    await PaymentLog.create({
      user: customer._id,
      order: order._id,
      paymentIntentId,
      amount: 114000,
      currency: 'egp',
      status: 'pending',
    });

    constructEventMock.mockReturnValueOnce({
      id: failEventId,
      type: 'payment_intent.payment_failed',
      data: {
        object: {
          id: paymentIntentId,
          amount: 114000,
          currency: 'egp',
          status: 'requires_payment_method',
        },
      },
    });

    const failRes = await request(app)
      .post('/payment/webhook')
      .set('stripe-signature', 't=123,v1=valid_sig')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ id: failEventId, type: 'payment_intent.payment_failed' }));
    expect(failRes.status).toBe(200);

    const failedOrder = await Order.findById(order._id);
    expect(failedOrder.paymentStatus).toBe('failed');

    // Prepare a fresh pending PaymentLog attempt for succeeded event
    await PaymentLog.create({
      user: customer._id,
      order: order._id,
      paymentIntentId,
      amount: 114000,
      currency: 'egp',
      status: 'pending',
    });

    constructEventMock.mockReturnValue({
      id: successEventId,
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

    const successPayload = JSON.stringify({
      id: successEventId,
      type: 'payment_intent.succeeded',
    });

    const firstSuccessRes = await request(app)
      .post('/payment/webhook')
      .set('stripe-signature', 't=123,v1=valid_sig')
      .set('Content-Type', 'application/json')
      .send(successPayload);
    expect(firstSuccessRes.status).toBe(200);

    const paidOrder = await Order.findById(order._id);
    expect(paidOrder.paymentStatus).toBe('paid');
    expect(paidOrder.transactionId).toBe(paymentIntentId);
    expect(paidOrder.paidAt).toBeDefined();

    // Duplicate delivery with same event ID should be safely ignored
    const duplicateSuccessRes = await request(app)
      .post('/payment/webhook')
      .set('stripe-signature', 't=123,v1=valid_sig')
      .set('Content-Type', 'application/json')
      .send(successPayload);
    expect(duplicateSuccessRes.status).toBe(200);
  });
});