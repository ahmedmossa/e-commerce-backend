import express from 'express';
import {
  createPaymentIntent,
  handleStripeWebhook,
} from '../controllers/payment.controller.js';
import { protect } from '../middlewares/auth.middleware.js';

const router = express.Router();

// Stripe Webhook - Public route (raw body mounted once in index.js before express.json)
router.post('/webhook', handleStripeWebhook);

// Create PaymentIntent - Protected route (JSON parsed globally in index.js)
router.post('/create-payment-intent', protect, createPaymentIntent);

export default router;