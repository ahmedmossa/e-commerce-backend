/**
- ============================================================================
- File: index.js
- Track: Track 01 - Infrastructure & Core Setup
- Owner: Ahmed Ibrahim Mossa (Team Leader)
- Description: Express application configuration, global middlewares, Stripe
-              webhook raw body handling, health endpoint, interactive
-              OpenAPI/Swagger docs (/openapi.json & /api-docs), feature route
-              mounting aligned with Academy docs & Swagger, 404 handler, and
-              centralized error handler.
- ============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { ensureDatabaseConnected } from './config/db.js';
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const openApiPath = path.join(__dirname, 'docs', 'openapi.json');

const app = express();

// Enable extended query parsing so bracket operators like price[gte] parse cleanly
app.set('query parser', 'extended');

// Hide Express framework fingerprint header & apply baseline security headers
app.disable('x-powered-by');
app.use((req, res, next) => {
  const startNs = process.hrtime.bigint();
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.trim()
      ? incomingId.trim().slice(0, 64)
      : `req_${crypto.randomUUID().slice(0, 12)}`;

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const originalEnd = res.end;
  res.end = function (...args) {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    if (!res.headersSent) {
      res.setHeader('X-Response-Time', `${durationMs.toFixed(2)}ms`);
    }
    return originalEnd.apply(this, args);
  };

  next();
});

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
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  : [];

app.use(
  cors(
    allowedOrigins.length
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

const resolvePackageVersion = () => {
  try {
    const pkgPath = path.join(__dirname, 'package.json');
    const rawPkg = fs.readFileSync(pkgPath, 'utf8');
    const parsedPkg = JSON.parse(rawPkg);
    return typeof parsedPkg?.version === 'string' && parsedPkg.version.trim()
      ? parsedPkg.version.trim()
      : '1.3.0';
  } catch {
    return '1.3.0';
  }
};

const pkgVersion = resolvePackageVersion();

let cachedOpenApiSpec = null;
const getOpenApiSpec = () => {
  if (!cachedOpenApiSpec) {
    const rawSpec = fs.readFileSync(openApiPath, 'utf8');
    cachedOpenApiSpec = JSON.parse(rawSpec);
  }
  return cachedOpenApiSpec;
};

const DB_STATE_MAP = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

app.get('/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  res.status(200).json({
    success: true,
    status: 'ok',
    version: pkgVersion,
    environment: process.env.NODE_ENV || 'development',
    database: DB_STATE_MAP[dbState] || 'unknown',
    uptime: Number(process.uptime().toFixed(2)),
    memoryMB: Number((process.memoryUsage().rss / 1024 / 1024).toFixed(2)),
    requestId: req.requestId,
  });
});

// ============================================================================
// 3.5 Interactive OpenAPI / Swagger Documentation (Core Team 6)
// ============================================================================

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
      body { margin: 0; background: #f8fafc; font-family: system-ui, -apple-system, sans-serif; }
      .ct6-banner {
        background: linear-gradient(90deg, #0f172a 0%, #1e293b 100%);
        color: #f8fafc;
        padding: 12px 24px;
        border-bottom: 2px solid #c5a059;
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 13px;
      }
      .ct6-banner strong { color: #e2c275; letter-spacing: 0.3px; }
      .ct6-badge {
        background: rgba(197, 160, 89, 0.16);
        border: 1px solid #c5a059;
        color: #f3dc9f;
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 12px;
      }
      .swagger-ui .topbar { display: none; }
      .swagger-ui .info .link,
      .swagger-ui .info a {
        font-size: 11px !important;
        color: #6b7280 !important;
        font-weight: 400 !important;
      }
    </style>
  </head>
  <body>
    <div class="ct6-banner">
      <div><strong>Core Team 6 — E-Commerce Backend API</strong> · Production RESTful Architecture (Tracks 01–11)</div>
      <div class="ct6-badge">OpenAPI 3.0.3 · v1.3.0 · Bearer JWT Ready</div>
    </div>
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
// 3.8 Database Readiness Guard for Feature Routes
// ============================================================================
app.use(async (req, res, next) => {
  try {
    await ensureDatabaseConnected();
    return next();
  } catch (err) {
    return next(err);
  }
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