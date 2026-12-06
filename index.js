<<<<<<< HEAD
import express from 'express';
import morgan from 'morgan';
import cors from 'cors';

// 1. استيراد مسارات الروتس (Routes) الخاصة بالفريق
=======
/**
 * ============================================================================
 * File: index.js
 * Track: Track 01 - Infrastructure & Core Setup
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Express application configuration, global middlewares, Stripe
 *              webhook raw body handling, health endpoint, feature route
 *              mounting aligned with Academy docs & Swagger, 404 handler, and
 *              centralized error handler.
 * ============================================================================
 */

import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import ApiError from './utils/apiError.js';
import errorMiddleware from './middlewares/errorMiddleware.js';

// Track route modules (enable as each track delivers & coordinates):
>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
// import authRoutes from './routes/auth.routes.js';
// import userRoutes from './routes/user.routes.js';
// import productRoutes from './routes/product.routes.js';
// import categoryRoutes from './routes/category.routes.js';
// import brandRoutes from './routes/brand.routes.js';
// import cartRoutes from './routes/cart.routes.js';
// import wishlistRoutes from './routes/wishlist.routes.js';
// import orderRoutes from './routes/order.routes.js';
// import paymentRoutes from './routes/payment.routes.js';
// import adminRoutes from './routes/admin.routes.js';

<<<<<<< HEAD
// استيراد معالج الأخطاء
import ApiError from './utils/apiError.js';
import errorMiddleware from './middlewares/errorMiddleware.js';

// إنشاء تطبيق Express
const app = express();

// ==========================================
// 1. Middlewares (الإعدادات الوسيطة الأساسية)
// ==========================================
app.use(cors());
app.use(express.json({ limit: '10kb' })); // تحديد حجم البيانات المرسلة للـ Body

// تفعيل Morgan لمراقبة الطلبات أثناء التطوير فقط
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// ==========================================
// 2. Test Route (مسار تجريبي للتأكد من السيرفر)
// ==========================================
app.get('/', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'E-Commerce API is running successfully for Core Team 6! 🚀',
    });
});

// ==========================================
// 3. API Routes (ربط مسارات النظام بالكامل)
// ==========================================
// const API_VERSION = '/api/v1';

// app.use(`${API_VERSION}/auth`, authRoutes);
// app.use(`${API_VERSION}/users`, userRoutes);
// app.use(`${API_VERSION}/products`, productRoutes);
// app.use(`${API_VERSION}/categories`, categoryRoutes);
// app.use(`${API_VERSION}/brands`, brandRoutes);
// app.use(`${API_VERSION}/cart`, cartRoutes);
// app.use(`${API_VERSION}/wishlist`, wishlistRoutes);
// app.use(`${API_VERSION}/orders`, orderRoutes);
// app.use(`${API_VERSION}/payment`, paymentRoutes);
// app.use(`${API_VERSION}/admin`, adminRoutes);

// ==========================================
// 4. Handle Unhandled Routes (التعامل مع المسارات غير الموجودة)
// ==========================================
app.all('*', (req, res, next) => {
    next(new ApiError(`Can't find this route: ${req.originalUrl}`, 404));
});

// ==========================================
// 5. Global Error Handling Middleware (معالج الأخطاء العام)
// ==========================================
app.use(errorMiddleware);

// تصدير التطبيق ليتم استخدامه في ملف التشغيل (server.js)
=======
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
// 4. Feature Routes Mounting (Aligned with Academy & Swagger Contracts)
// ============================================================================
// app.use('/auth', authRoutes);
// app.use('/users', userRoutes);
// app.use('/products', productRoutes);
// app.use('/categories', categoryRoutes);
// app.use('/brands', brandRoutes);
// app.use('/carts', cartRoutes);
// app.use('/wishlists', wishlistRoutes);
// app.use('/orders', orderRoutes);
// app.use('/payment', paymentRoutes);
// app.use('/admin', adminRoutes);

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

>>>>>>> 9bfd1b6fc5f87aedbeee376838717b4c4ea3ab60
export default app;