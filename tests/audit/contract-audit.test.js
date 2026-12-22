/**
 * ============================================================================
 * File: tests/audit/contract-audit.test.js
 * Track: Track Testing & Quality Assurance
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Static & runtime contract audit comparing actual Mongoose
 *              schemas and Express routes against Core Team 6 OpenAPI 3.0
 *              contract (docs/openapi.json) and project schema specifications.
 * ============================================================================
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../../index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

const OPENAPI_SPEC = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'docs', 'openapi.json'), 'utf8')
);

// ============================================================================
// 1. المرجع الرسمي لحقول جميع موديلات المشروع (Tracks 01–10)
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
    'tokens',
  ],
  OTP: ['email', 'otp', 'expiresAt', 'purpose', 'userData', 'attempts'],
  Category: ['name', 'description', 'image'],
  SubCategory: ['name', 'description', 'category', 'image'],
  Brand: ['name', 'description', 'image'],
  Product: [
    'name',
    'slug',
    'sku',
    'description',
    'shortDescription',
    'price',
    'discountPrice',
    'stock',
    'sold',
    'imageCover',
    'images',
    'category',
    'subcategory',
    'brand',
    'averageRating',
    'numReviews',
    'tags',
    'featured',
    'isActive',
    'createdBy',
  ],
  Review: ['rating', 'comment', 'user', 'product'],
  Cart: ['user', 'items', 'coupon'],
  Wishlist: ['user', 'products'],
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
    'stockRestored',
  ],
PaymentLog: [
  'user',
  'order',
  'paymentIntentId',
  'stripeEventId',
  'processedStripeEventIds',
  'amount',
  'currency',
  'status',
  'paymentMethodType',
  'receiptUrl',
  'rawResponse',
],
};

// ============================================================================
// 2. دوال استخراج جميع المسارات الفعلية من index.js و routes/*.js
// ============================================================================
const normalizePath = (p) =>
  ('/' + p)
    .replace(/\/+/g, '/')
    .replace(/\/$/, '') || '/';

const extractRoutesFromFiles = () => {
  const indexContent = fs.readFileSync(path.join(ROOT_DIR, 'index.js'), 'utf8');
  const discovered = [];

  // 1) Direct app.<method>('/path', ...) in index.js
  const appDirectRegex =
    /app\s*\.\s*(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/gi;
  let match;
  while ((match = appDirectRegex.exec(indexContent)) !== null) {
    discovered.push(`${match[1].toUpperCase()} ${normalizePath(match[2])}`);
  }

  // 2) Mounted feature routers app.use('/prefix', routerVar)
  const importRegex =
    /import\s+(\w+)\s+from\s+['"]\.\/routes\/([^'"]+)['"]/g;
  const varToFile = {};
  while ((match = importRegex.exec(indexContent)) !== null) {
    varToFile[match[1]] = match[2];
  }

  const mountRegex = /app\s*\.\s*use\(\s*['"]([^'"]+)['"]\s*,\s*(\w+)\s*\)/g;
  const mounts = [];
  while ((match = mountRegex.exec(indexContent)) !== null) {
    const [, prefix, varName] = match;
    if (varToFile[varName]) {
      mounts.push({ prefix, file: varToFile[varName] });
    }
  }

  const parseRouteFile = (fileName, basePrefix) => {
    const fullPath = path.join(ROOT_DIR, 'routes', fileName);
    if (!fs.existsSync(fullPath)) return;
    const code = fs.readFileSync(fullPath, 'utf8');

    // Nested router imports & mounts (e.g., review.routes.js inside product.routes.js)
    const subImportRegex = /import\s+(\w+)\s+from\s+['"]\.\/([^'"]+)['"]/g;
    const subVars = {};
    let subMatch;
    while ((subMatch = subImportRegex.exec(code)) !== null) {
      subVars[subMatch[1]] = subMatch[2];
    }

    const subUseRegex =
      /[a-zA-Z0-9_$]+\s*\.\s*use\(\s*['"]([^'"]+)['"]\s*,\s*(\w+)\s*\)/g;
    while ((subMatch = subUseRegex.exec(code)) !== null) {
      const [, subPrefix, subVar] = subMatch;
      if (subVars[subVar]) {
        parseRouteFile(
          subVars[subVar],
          normalizePath(`${basePrefix}/${subPrefix}`)
        );
      }
    }

    // Match direct <routerVar>.<method>('/path', ...) regardless of router variable name
    const directRegex =
      /\b(?!app\b)[a-zA-Z0-9_$]+\s*\.\s*(get|post|put|patch|delete)\(\s*['"]([^'"]*)['"]/gi;
    while ((subMatch = directRegex.exec(code)) !== null) {
      const method = subMatch[1].toUpperCase();
      const routePath = normalizePath(`${basePrefix}/${subMatch[2]}`);
      discovered.push(`${method} ${routePath}`);
    }

    // Match chained <routerVar>.route('/path').get(...).post(...)
    const chainBlockRegex =
      /\b[a-zA-Z0-9_$]+\s*\.\s*route\(\s*['"]([^'"]*)['"]\s*\)([\s\S]*?);/g;
    while ((subMatch = chainBlockRegex.exec(code)) !== null) {
      const routePath = normalizePath(`${basePrefix}/${subMatch[1]}`);
      const chainBody = subMatch[2];
      const methodInChainRegex = /\.\s*(get|post|put|patch|delete)\s*\(/gi;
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

const extractOpenApiEndpoints = () => {
  const endpoints = [];
  const httpMethods = new Set(['get', 'post', 'put', 'patch', 'delete']);

  for (const [openApiPath, pathItem] of Object.entries(
    OPENAPI_SPEC.paths || {}
  )) {
    const expressStylePath = openApiPath.replace(/\{([^}]+)\}/g, ':$1');
    for (const method of Object.keys(pathItem || {})) {
      if (httpMethods.has(method.toLowerCase())) {
        endpoints.push(
          `${method.toUpperCase()} ${normalizePath(expressStylePath)}`
        );
      }
    }
  }

  return [...new Set(endpoints)].sort();
};

// ============================================================================
// 3. اختبارات التدقيق وإصدار التقرير الكامل
// ============================================================================
describe('Project Contract & Documentation Audit (Models + Routes + OpenAPI)', () => {
  test('Audit 1: Load all Mongoose models and verify zero undocumented models or fields', async () => {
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

    const actualModelNames = Object.keys(loadedModels).sort();
    const documentedModelNames = Object.keys(DOCUMENTED_MODELS).sort();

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
    let totalFieldMismatches = 0;

    for (const [docName, docFields] of Object.entries(DOCUMENTED_MODELS)) {
      const matchedKey = actualModelNames.find(
        (k) => k.toLowerCase() === docName.toLowerCase()
      );
      if (!matchedKey) continue;

      const rootPaths = [
        ...new Set(
          Object.keys(loadedModels[matchedKey].paths)
            .map((p) => p.split('.')[0])
            .filter((p) => !['_id', '__v', 'createdAt', 'updatedAt'].includes(p))
        ),
      ];

      const extraFields = rootPaths.filter((f) => !docFields.includes(f));
      const missingFields = docFields.filter((f) => !rootPaths.includes(f));

      totalFieldMismatches += extraFields.length + missingFields.length;
      if (extraFields.length > 0 || missingFields.length > 0) {
        fieldReport[matchedKey] = { extraFields, missingFields };
      }
    }

    console.log('\n================ [MODELS AUDIT REPORT] ================');
    console.log('Loaded Models:', actualModelNames);
    console.log('Undocumented Models in Code:', undocumentedModels);
    console.log('Missing Documented Models:', missingDocumentedModels);
    console.log('Field Differences per Model:', JSON.stringify(fieldReport, null, 2));
    console.log('=======================================================\n');

    expect(undocumentedModels).toEqual([]);
    expect(missingDocumentedModels).toEqual([]);
    expect(totalFieldMismatches).toBe(0);
  });

  test('Audit 2: Extract all Express routes and verify alignment with docs/openapi.json', () => {
    const actualRoutes = extractRoutesFromFiles();
    const openApiRoutes = extractOpenApiEndpoints();

    const normalizeParams = (route) => route.replace(/:[a-zA-Z0-9_]+/g, ':param');
    const normalizedOpenApiSet = new Set(openApiRoutes.map(normalizeParams));
    const normalizedActualSet = new Set(actualRoutes.map(normalizeParams));

    const undocumentedRoutes = actualRoutes.filter(
      (r) => !normalizedOpenApiSet.has(normalizeParams(r))
    );
    const missingOpenApiRoutes = openApiRoutes.filter(
      (r) => !normalizedActualSet.has(normalizeParams(r))
    );

    console.log('\n================ [ROUTES AUDIT REPORT] ================');
    console.log(`Total Actual Express Routes Discovered: ${actualRoutes.length}`);
    console.log(`Total OpenAPI Documented Routes: ${openApiRoutes.length}`);
    console.log('Undocumented Routes (pending Track 10 OpenAPI sync):', undocumentedRoutes);
    console.log('Missing Routes (in openapi.json but not in Express):', missingOpenApiRoutes);
    console.log('=======================================================\n');

    expect(app).toBeDefined();
    expect(actualRoutes.length).toBeGreaterThan(0);
    expect(missingOpenApiRoutes).toEqual([]);
  });
});