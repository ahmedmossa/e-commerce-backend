/**
 * ============================================================================
 * File: controllers/payment.controller.js
 * Track: Track 09 - Stripe Payments & Webhooks
 * Owner: Deema Sameh
 * Description: Creates or reuses Stripe PaymentIntents for eligible orders,
 *              records payment attempts in PaymentLog, and processes signed
 *              Stripe webhook events idempotently.
 * ============================================================================
 */
import mongoose from 'mongoose';
import Order from '../models/Order.model.js';
import PaymentLog from '../models/paymentLog.model.js';
import stripe from '../config/stripe.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const buildSafeStripeSnapshot = (intentOrEventObject) => {
  if (!intentOrEventObject || typeof intentOrEventObject !== 'object') {
    return undefined;
  }

  return {
    id: intentOrEventObject.id,
    object: intentOrEventObject.object,
    amount: intentOrEventObject.amount,
    currency: intentOrEventObject.currency,
    status: intentOrEventObject.status,
    payment_method_types: intentOrEventObject.payment_method_types,
    created: intentOrEventObject.created,
  };
};

// Create or reuse Stripe PaymentIntent
export const createPaymentIntent = asyncHandler(async (req, res, next) => {
  const { orderId } = req.body;

  // 1. Validate orderId
  if (!orderId || !mongoose.isValidObjectId(orderId)) {
    return next(new ApiError('Valid Order ID is required', 400));
  }

  // 2. Find order and verify ownership
  const order = await Order.findOne({
    _id: orderId,
    user: req.user._id,
  });

  if (!order) {
    return next(new ApiError('Order not found', 404));
  }

  // 3. Validate order eligibility
  if (order.status === 'cancelled') {
    return next(new ApiError('Cannot pay for a cancelled order', 400));
  }

  if (order.paymentStatus === 'paid') {
    return next(new ApiError('This order has already been paid', 400));
  }

  if (order.paymentStatus === 'refunded') {
    return next(new ApiError('This order has already been refunded', 400));
  }

  if (order.paymentMethod !== 'stripe') {
    return next(new ApiError('This order does not use Stripe payment', 400));
  }

  // 4. Calculate amount from database
  const amount = Math.round(order.totalPrice * 100);

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return next(new ApiError('Invalid payment amount', 400));
  }

  const currency = 'egp';

  // 5. Find the latest payment attempt
  const latestPaymentLog = await PaymentLog.findOne({ order: order._id }).sort({
  createdAt: -1,
  _id: -1,
});
  let paymentIntent = null;
  let createNewIntent = true;

  // 6. Check whether an existing PaymentIntent can be reused
  if (latestPaymentLog) {
    paymentIntent = await stripe.paymentIntents.retrieve(
      latestPaymentLog.paymentIntentId
    );

    if (paymentIntent.status === 'succeeded') {
      return next(new ApiError('This payment has already succeeded', 409));
    }

    if (paymentIntent.status === 'processing') {
      return next(new ApiError('Payment is still processing', 409));
    }

    const isExpired =
      Date.now() - new Date(latestPaymentLog.createdAt).getTime() >
      24 * 60 * 60 * 1000;

    const amountChanged = paymentIntent.amount !== amount;

    const canReuse =
      !['canceled', 'succeeded', 'processing'].includes(paymentIntent.status) &&
      !isExpired &&
      !amountChanged;

    if (canReuse) {
      createNewIntent = false;
    } else {
      if (paymentIntent.status !== 'canceled') {
        try {
          await stripe.paymentIntents.cancel(paymentIntent.id);
        } catch (error) {
          return next(
            new ApiError('Unable to cancel the existing PaymentIntent', 409)
          );
        }
      }

      await PaymentLog.updateMany(
        {
          order: order._id,
          paymentIntentId: paymentIntent.id,
          status: 'pending',
        },
        { $set: { status: 'cancelled' } }
      );
    }
  }

  // 7. Create a new PaymentIntent only when necessary
  if (createNewIntent) {
    paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency,
      automatic_payment_methods: {
        enabled: true,
        allow_redirects: 'never',
      },
      metadata: {
        orderId: order._id.toString(),
        userId: req.user._id.toString(),
      },
    });
  }

  // 8. Create a separate PaymentLog for this attempt
  const paymentLog = await PaymentLog.create({
    user: req.user._id,
    order: order._id,
    paymentIntentId: paymentIntent.id,
    amount,
    currency,
    status: 'pending',
    rawResponse: buildSafeStripeSnapshot(paymentIntent),
  });

  // 9. Return payment information
  return res.status(createNewIntent ? 201 : 200).json({
    success: true,
    message: createNewIntent
      ? 'PaymentIntent created successfully'
      : 'Existing PaymentIntent reused successfully',
    data: {
      paymentLogId: paymentLog._id,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount,
      currency,
    },
  });
});

// Handle Stripe Webhook
export const handleStripeWebhook = asyncHandler(async (req, res, next) => {
  const signature = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return next(new ApiError('Webhook signature or secret is missing', 400));
  }

  // 1. Verify Stripe signature
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (error) {
    return next(new ApiError('Invalid Stripe webhook signature', 400));
  }

  // 2. Ignore unsupported events
  if (
    !['payment_intent.succeeded', 'payment_intent.payment_failed'].includes(
      event.type
    )
  ) {
    return res.status(200).json({
      received: true,
      message: 'Event ignored',
    });
  }

  const paymentIntent = event.data.object;

  // 3. Prevent processing an event already recorded
  const alreadyProcessed = await PaymentLog.exists({
    $or: [{ stripeEventId: event.id }, { processedStripeEventIds: event.id }],
  });

  if (alreadyProcessed) {
    return res.status(200).json({
      received: true,
      message: 'Event already processed',
    });
  }

  // 4. Find the latest pending attempt for this PaymentIntent
  const paymentLog = await PaymentLog.findOne({
    paymentIntentId: paymentIntent.id,
  }).sort({ createdAt: -1, _id: -1 });

  if (!paymentLog) {
    return next(new ApiError('Payment attempt not found', 404));
  }

  if (
    paymentLog.stripeEventId === event.id ||
    paymentLog.processedStripeEventIds?.includes(event.id)
  ) {
    return res.status(200).json({
      received: true,
      message: 'Event already processed',
    });
  }

  // 5. Find related order
  const order = await Order.findById(paymentLog.order);

  if (!order) {
    return next(new ApiError('Order not found', 404));
  }

  // 6. Atomically claim event ID on the payment log before applying order mutation
  const nextLogStatus =
    event.type === 'payment_intent.succeeded' ? 'succeeded' : 'failed';

  const claimedLog = await PaymentLog.findOneAndUpdate(
    {
      _id: paymentLog._id,
      stripeEventId: { $ne: event.id },
      processedStripeEventIds: { $ne: event.id },
    },
    {
      $set: {
        status: nextLogStatus,
        stripeEventId: event.id,
        rawResponse: buildSafeStripeSnapshot(paymentIntent),
      },
      $addToSet: {
        processedStripeEventIds: event.id,
      },
    },
    { returnDocument: 'after' }
  );

  if (!claimedLog) {
    return res.status(200).json({
      received: true,
      message: 'Event already processed',
    });
  }

  // 7. Update related order state
  if (event.type === 'payment_intent.succeeded') {
  if (
    typeof paymentIntent.amount === 'number' &&
    paymentIntent.amount !== claimedLog.amount
  ) {
    return next(new ApiError('Payment amount mismatch', 400));
  }
  order.paymentStatus = 'paid';
  order.paidAt = new Date();
  order.transactionId = paymentIntent.id;
} else if (
    event.type === 'payment_intent.payment_failed' &&
    order.paymentStatus !== 'paid'
  ) {
    order.paymentStatus = 'failed';
  }

  await order.save();

  return res.status(200).json({
    received: true,
    message: 'Webhook processed successfully',
  });
});