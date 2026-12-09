/**
 * ============================================================================
 * File: index.js
 * Track: Track 01 - Infrastructure & Core Setup
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Express application configuration, global middlewares, Stripe
 *              webhook raw body handling, health endpoint, interactive
 *              OpenAPI/Swagger docs (/openapi.json & /api-docs), feature route
 *              mounting aligned with Academy docs & Swagger, 404 handler, and
 *              centralized error handler.
 * ============================================================================
 */

import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import ApiError from './utils/apiError.js';
import errorMiddleware from './middlewares/errorMiddleware.js';

// Feature Route Modules (Tracks 02 - 10)
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import productRoutes from './routes/product.routes.js';
import categoryRoutes from './routes/category.routes.js';
import brandRoutes from './routes/brand.routes.js';
import cartRoutes from './routes/cart.routes.js';
import wishlistRoutes from './routes/wishlist.routes.js';
import orderRoutes from './routes/order.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import adminRoutes from './routes/admin.routes.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';


const app = express();

// Hide Express framework fingerprint header
app.disable('x-powered-by');

// Parse optional comma-separated allowlist from environment variables
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  : null;

// ============================================================================
// 1. Stripe Webhook Raw Body Middleware (Must precede express.json())
// ============================================================================
// Preserves raw Buffer payload for Stripe signature verification.
// Keep aligned with Track 09 webhook route path and idempotency handling.
app.use(
  '/payment/webhook',
  express.raw({ type: 'application/json' })
);

// ============================================================================
// 2. Global Middlewares
// ============================================================================
app.use(
  cors(
    allowedOrigins?.length
      ? {
          origin(origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) {
              return callback(null, true);
            }
            return callback(new ApiError('Not allowed by CORS policy', 403));
          },
          credentials: true,
        }
      : undefined
  )
);

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// ============================================================================
// 3. Health & Root Check Endpoints
// ============================================================================
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'E-Commerce API is running successfully for Core Team 6',
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
  });
});

// ============================================================================
// 3.5 Interactive OpenAPI / Swagger Documentation (Core Team 6)
// ============================================================================
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const openApiPath = path.join(__dirname, 'docs', 'openapi.json');

let cachedOpenApiSpec = null;
const getOpenApiSpec = () => {
  if (!cachedOpenApiSpec) {
    const rawSpec = fs.readFileSync(openApiPath, 'utf8');
    cachedOpenApiSpec = JSON.parse(rawSpec);
  }
  return cachedOpenApiSpec;
};

app.get('/openapi.json', (req, res, next) => {
  try {
    return res.status(200).json(getOpenApiSpec());
  } catch (err) {
    return next(new ApiError('OpenAPI specification not available', 500));
  }
});

app.get('/api-docs', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Core Team 6 — E-Commerce API Swagger Docs</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
    <style>
      body { margin: 0; background: #fafafa; }
      .swagger-ui .info .link,
      .swagger-ui .info a {
        font-size: 11px !important;
        color: #6b7280 !important;
        font-weight: 400 !important;
      }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-standalone-preset.js"></script>
    <script>
      window.onload = () => {
        window.ui = SwaggerUIBundle({
          url: '/openapi.json',
          dom_id: '#swagger-ui',
          deepLinking: true,
          persistAuthorization: true,
          presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
          layout: 'BaseLayout'
        });
      };
    </script>
  </body>
</html>`);
});


// ============================================================================
// 4. Feature Routes Mounting (Aligned with Academy & Swagger Contracts)
// ============================================================================
app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/products', productRoutes);
app.use('/categories', categoryRoutes);
app.use('/brands', brandRoutes);
app.use('/carts', cartRoutes);
app.use('/wishlists', wishlistRoutes);
app.use('/orders', orderRoutes);
app.use('/payment', paymentRoutes);
app.use('/admin', adminRoutes);

// ============================================================================
// 5. Undefined Routes Handler (404)
// ============================================================================
app.use((req, res, next) => {
  next(new ApiError(`Can't find this route: ${req.originalUrl}`, 404));
});

// ============================================================================
// 6. Centralized Error Handler (Always registered last)
// ============================================================================
app.use(errorMiddleware);

export default app;