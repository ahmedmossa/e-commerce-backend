import express from 'express';
import {
  createPaymentIntent,
  handleStripeWebhook,
} from '../controllers/payment.controller.js';
import { protect } from '../middlewares/auth.middleware.js';

const router = express.Router();

// Stripe Webhook - Public route (requires raw body for signature verification)
router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  handleStripeWebhook
);

// Create PaymentIntent - Protected route
router.post(
  '/create-payment-intent',
  express.json(),
  protect,
  createPaymentIntent
);

export default router;