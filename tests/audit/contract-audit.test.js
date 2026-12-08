/**
 * ============================================================================
 * File: tests/audit/contract-audit.test.js
 * Track: Track Testing & Quality Assurance
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Static & runtime contract audit comparing actual Mongoose
 *              schemas and Express routes against SEF Academy Documentation.
 * ============================================================================
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../../index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

// ============================================================================
// 1. المرجع الرسمي من الوثيقة (SEF Academy Training Documentation)
// ============================================================================
const DOCUMENTED_MODELS = {
  User: [
    'username',
    'email',
    'password',
    'phone',
    'avatar',
    'role',
    'addresses',
    'wishlist',
    'isVerified',
    'resetPasswordToken',
    'resetPasswordExpire',
  ],
  Product: [
    'name',
    'slug',
    'shortDescription',
    'description',
    'price',
    'discountPrice',
    'stock',
    'sku',
    'images',
    'category',
    'subcategory',
    'brand',
    'tags',
    'reviews',
    'averageRating',
    'numReviews',
    'featured',
    'isActive',
    'createdBy',
  ],
  Order: [
    'user',
    'items',
    'shippingAddress',
    'paymentMethod',
    'paymentStatus',
    'transactionId',
    'subtotal',
    'shippingFee',
    'tax',
    'discount',
    'totalPrice',
    'status',
    'paidAt',
    'deliveredAt',
    'cancelledAt',
    'customerNote',
    'adminNote',
  ],
  Cart: ['user', 'items', 'coupon'],
  Wishlist: ['user', 'products'],
  OTP: ['email', 'otp', 'expiresAt', 'userData'],
};

const DOCUMENTED_ENDPOINTS = [
  // 5.1 Auth
  'POST /auth/register/send-otp',
  'POST /auth/verify-otp',
  'POST /auth/login',
  'POST /auth/logout',
  'POST /auth/forgot-password/send-otp',
  'POST /auth/forgot-password/verify-otp',
  'GET /auth/me',

  // 5.1 Users
  'POST /users/add',
  'GET /users/all',
  'GET /users/:id',
  'PATCH /users/:id',
  'DELETE /users/:id',

  // 5.2 Products & Reviews
  'GET /products',
  'GET /products/search',
  'GET /products/:id',
  'POST /products',
  'PUT /products/update/:id',
  'DELETE /products/:id',
  'POST /products/:id/reviews',
  'DELETE /products/:id/reviews/:rid',
  'GET /products/:id/reviews',

  // 5.3 Carts
  'GET /carts',
  'POST /carts/items',
  'PATCH /carts/items',
  'DELETE /carts/items/:productId',
  'POST /carts/coupon',
  'DELETE /carts/coupon',
  'DELETE /carts/clear',

  // 5.4 Orders
  'POST /orders',
  'GET /orders/my',
  'GET /orders/my/:id',
  'PATCH /orders/my/:id/cancel',
  'GET /orders/admin',
  'GET /orders/admin/:id',
  'PATCH /orders/admin/:id/status',

  // 5.5 Wishlists
  'GET /wishlists/my',
  'POST /wishlists/add/:productId',
  'DELETE /wishlists/remove/:productId',
  'DELETE /wishlists/clear',

  // 5.6 Admin
  'GET /admin/dashboard',
  'GET /admin/carts',
  'GET /admin/wishlists',
  'GET /admin/wishlists/stats',
];

// ============================================================================
// 2. دوال استخراج المسارات الفعلية من ملفات routes/*.js و index.js
// ============================================================================
const normalizePath = (p) =>
  ('/' + p)
    .replace(/\/+/g, '/')
    .replace(/\/$/, '') || '/';

const extractRoutesFromFiles = () => {
  const indexContent = fs.readFileSync(path.join(ROOT_DIR, 'index.js'), 'utf8');
  const mountRegex = /app\.use\(\s*['"]([^'"]+)['"]\s*,\s*(\w+)\s*\)/g;
  const importRegex = /import\s+(\w+)\s+from\s+['"]\.\/routes\/([^'"]+)['"]/g;

  const varToFile = {};
  let match;
  while ((match = importRegex.exec(indexContent)) !== null) {
    varToFile[match[1]] = match[2];
  }

  const mounts = [];
  while ((match = mountRegex.exec(indexContent)) !== null) {
    const [, prefix, varName] = match;
    if (varToFile[varName]) {
      mounts.push({ prefix, file: varToFile[varName] });
    }
  }

  const discovered = [];

  const parseRouteFile = (fileName, basePrefix) => {
    const fullPath = path.join(ROOT_DIR, 'routes', fileName);
    if (!fs.existsSync(fullPath)) return;
    const code = fs.readFileSync(fullPath, 'utf8');

    // Check nested router imports & mounts (e.g., review.routes.js inside product.routes.js)
    const subImportRegex = /import\s+(\w+)\s+from\s+['"]\.\/([^'"]+)['"]/g;
    const subVars = {};
    let subMatch;
    while ((subMatch = subImportRegex.exec(code)) !== null) {
      subVars[subMatch[1]] = subMatch[2];
    }

    const subUseRegex = /router\.use\(\s*['"]([^'"]+)['"]\s*,\s*(\w+)\s*\)/g;
    while ((subMatch = subUseRegex.exec(code)) !== null) {
      const [, subPrefix, subVar] = subMatch;
      if (subVars[subVar]) {
        parseRouteFile(subVars[subVar], normalizePath(`${basePrefix}/${subPrefix}`));
      }
    }

    // Match direct router.<method>('/path', ...)
    const directRegex =
      /router\.(get|post|put|patch|delete)\(\s*['"]([^'"]*)['"]/gi;
    while ((subMatch = directRegex.exec(code)) !== null) {
      const method = subMatch[1].toUpperCase();
      const routePath = normalizePath(`${basePrefix}/${subMatch[2]}`);
      discovered.push(`${method} ${routePath}`);
    }

    // Match chained router.route('/path').get(...).post(...)
    const chainBlockRegex = /router\.route\(\s*['"]([^'"]*)['"]\s*\)([\s\S]*?);/g;
    while ((subMatch = chainBlockRegex.exec(code)) !== null) {
      const routePath = normalizePath(`${basePrefix}/${subMatch[1]}`);
      const chainBody = subMatch[2];
      const methodInChainRegex = /\.(get|post|put|patch|delete)\s*\(/gi;
      let m;
      while ((m = methodInChainRegex.exec(chainBody)) !== null) {
        discovered.push(`${m[1].toUpperCase()} ${routePath}`);
      }
    }
  };

  for (const { prefix, file } of mounts) {
    parseRouteFile(file, prefix);
  }

  return [...new Set(discovered)].sort();
};

// ============================================================================
// 3. اختبارات التدقيق وإصدار التقرير الكامل
// ============================================================================
describe('Project Contract & Documentation Audit (Models + Routes)', () => {
  test('Audit 1: Load all Mongoose models and detect undocumented models & fields', async () => {
    const modelsDir = path.join(ROOT_DIR, 'models');
    const modelFiles = fs
      .readdirSync(modelsDir)
      .filter((f) => f.endsWith('.js'));

    const loadedModels = {};
    for (const file of modelFiles) {
      const mod = await import(path.join(modelsDir, file));
      const model = mod.default;
      if (model?.modelName && model?.schema) {
        loadedModels[model.modelName] = model.schema;
      }
    }

    const actualModelNames = Object.keys(loadedModels);
    const documentedModelNames = Object.keys(DOCUMENTED_MODELS);

    const undocumentedModels = actualModelNames.filter(
      (name) =>
        !documentedModelNames.some(
          (docName) => docName.toLowerCase() === name.toLowerCase()
        )
    );

    const missingDocumentedModels = documentedModelNames.filter(
      (docName) =>
        !actualModelNames.some(
          (name) => name.toLowerCase() === docName.toLowerCase()
        )
    );

    const fieldReport = {};
    for (const [docName, docFields] of Object.entries(DOCUMENTED_MODELS)) {
      const matchedKey = actualModelNames.find(
        (k) => k.toLowerCase() === docName.toLowerCase()
      );
      if (!matchedKey) continue;

      const schemaPaths = Object.keys(loadedModels[matchedKey].paths).filter(
        (p) => !['_id', '__v', 'createdAt', 'updatedAt'].includes(p) && !p.includes('.')
      );

      const extraFields = schemaPaths.filter((f) => !docFields.includes(f));
      const missingFields = docFields.filter((f) => !schemaPaths.includes(f));

      fieldReport[matchedKey] = { extraFields, missingFields };
    }

    console.log('\n================ [MODELS AUDIT REPORT] ================');
    console.log('Loaded Models:', actualModelNames);
    console.log('Undocumented Models in Code:', undocumentedModels);
    console.log('Missing Documented Models:', missingDocumentedModels);
    console.log('Field Differences per Model:', JSON.stringify(fieldReport, null, 2));
    console.log('=======================================================\n');

    expect(missingDocumentedModels).toEqual([]);
  });

  test('Audit 2: Extract all Express routes and detect undocumented / mismatched endpoints', () => {
    const actualRoutes = extractRoutesFromFiles();

    // Normalize parameter names (:productId, :rid, :id -> :param) for structural comparison
    const normalizeParams = (route) => route.replace(/:[a-zA-Z0-9_]+/g, ':param');
    const normalizedDocSet = new Set(DOCUMENTED_ENDPOINTS.map(normalizeParams));
    const normalizedActualSet = new Set(actualRoutes.map(normalizeParams));

    const undocumentedRoutes = actualRoutes.filter(
      (r) => !normalizedDocSet.has(normalizeParams(r))
    );
    const missingDocumentedRoutes = DOCUMENTED_ENDPOINTS.filter(
      (r) => !normalizedActualSet.has(normalizeParams(r))
    );

    console.log('\n================ [ROUTES AUDIT REPORT] ================');
    console.log(`Total Actual Routes Discovered: ${actualRoutes.length}`);
    console.log('Actual Routes:', actualRoutes);
    console.log('Undocumented Routes in Code:', undocumentedRoutes);
    console.log('Missing / Mismatched Documented Routes:', missingDocumentedRoutes);
    console.log('=======================================================\n');

    expect(app).toBeDefined();
    expect(actualRoutes.length).toBeGreaterThan(0);
  });
});