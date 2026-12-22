
---

# Project Architecture & Technical Guide

> **Core Team 6 — E-Commerce Backend API (`ecommerce-api`)**  
> Technical reference documenting system architecture, build phases, baseline scope vs. engineering enhancements & hardening (classified by `New`, `Extended`, `Hardened`, and `Optimized`), Mongoose schemas, endpoint reference, error/query pipelines, and automated verification.

<div align="center">

| `11` | `55 / 55` | `11` | `10` | `11` |
| :---: | :---: | :---: | :---: | :---: |
| **Engineering Tracks** | **Passing Tests (Verified)** | **Test Suites** | **Mounted API Domains** | **Mongoose Models** |

</div>

---

## Table of Contents

* [1. Architectural Overview & Request Lifecycle](#1-architectural-overview--request-lifecycle)
* [2. Build Sequence & Implementation Phases](#2-build-sequence--implementation-phases)
* [3. Baseline Scope vs. Engineering Enhancements & Hardening](#3-baseline-scope-vs-engineering-enhancements--hardening)
* [4. Newly Introduced & Hardened Endpoints (What, Why & Benefit)](#4-newly-introduced--hardened-endpoints-what-why--benefit)
* [5. Newly Introduced & Extended Schemas & Fields (What, Why & Benefit)](#5-newly-introduced--extended-schemas--fields-what-why--benefit)
* [6. Mongoose Schemas, Hooks, Methods & Indexes](#6-mongoose-schemas-hooks-methods--indexes)
* [7. Complete Endpoint Reference & Access Controls](#7-complete-endpoint-reference--access-controls)
* [8. Error Handling, Query Pipeline & Security Architecture](#8-error-handling-query-pipeline--security-architecture)
* [9. Automated Test Architecture & Verification](#9-automated-test-architecture--verification)

---

## 1. Architectural Overview & Request Lifecycle

The backend follows a modular **Model–Controller–Routes** architecture on Node.js (`"type": "module"`) and Express.js, backed by MongoDB and Mongoose.

### Boot & Middleware Pipeline (`server.js` -> `index.js` -> `config/db.js`)

1. `server.js` loads environment configuration, ensures database connectivity via `ensureDatabaseConnected` (`config/db.js`), configures graceful shutdown handling, and starts the HTTP server on `process.env.PORT || 5000` (with `vercel.json` routing requests to `server.js` for Vercel Serverless compatibility).
2. `index.js` configures the Express pipeline in order:
   - Disables `x-powered-by` and supports optional CORS origin allowlisting via `ALLOWED_ORIGINS`.
   - Mounts `express.raw({ type: 'application/json' })` on `/payment/webhook` before `express.json({ limit: '10kb' })` so raw webhook bodies remain available for Stripe signature verification.
   - Enables `express.urlencoded({ extended: true, limit: '10kb' })` and `morgan('dev')` when `NODE_ENV === 'development'`.
   - Exposes `GET /`, `GET /health`, `GET /openapi.json`, and `GET /api-docs` (interactive Swagger UI).
   - Mounts domain routers: `/auth`, `/users`, `/products`, `/categories`, `/brands`, `/carts`, `/wishlists`, `/orders`, `/payment`, and `/admin` (`routes/subCategory.routes.js` exists in `routes/`, but is not currently mounted in `index.js`).
   - Forwards unmatched routes to a `404` `ApiError` and delegates errors to `errorMiddleware`.

---

## 2. Build Sequence & Implementation Phases

1. **Phase 1 — Foundation & Core Utilities:** `package.json`, `.env.example`, database connection, `ApiError`, `asyncHandler`, `ApiFeatures`, `errorMiddleware`, and Mongoose schemas.
2. **Phase 2 — Authentication, OTP & User Management:** Registration OTP staging/verification, JWT authentication, logout token removal, forgot/reset password via OTP, authenticated change-password via OTP, `GET /auth/me`, user profile and address book endpoints, and `/users` management routes.
3. **Phase 3 — Catalog, Media, Products, Reviews, Cart & Wishlist:** Category and Brand modules (including data/business logic and Cloudinary upload/cleanup where applicable); product CRUD with slug synchronization and `ApiFeatures` search/filtering/sorting/pagination; reviews with product rating recalculation; stock-adjusted cart and coupons; and user wishlists.
4. **Phase 4 — Orders, Stripe Payments, Admin Analytics & Automated Tests:** Order creation and cancellation with stock rollback and `AllowedStatusTransitions`; Stripe `PaymentIntent` creation/reuse and webhook logging (`PaymentLog`); admin dashboard aggregations and resource management; and Jest + Supertest integration and contract audit suites.

---

## 3. Baseline Scope vs. Engineering Enhancements & Hardening

### Baseline Definition

`Baseline Scope` represents the core domain deliverables defined across Tracks 01–11 per the project's track specifications. `Engineering Enhancements & Hardening` documents the additions, schema extensions, state guards, and reliability refinements introduced during integration, code review, and verification across the release cycle.

### Classification Tags Used Below

- **`New`:** Newly introduced module, model, route, or capability not present in the baseline.
- **`Extended`:** Expansion of an existing schema, model, or workflow with additional fields or options.
- **`Hardened`:** Security, validation, state-guard, or reliability strengthening of existing behavior.
- **`Optimized`:** Query, reuse, or execution efficiency improvement.

### Baseline Scope vs. Engineering Enhancements & Hardening

| Concern / Type | Baseline Scope | Added / Hardened in Codebase | Rationale, Benefit & Technical Caveats |
| --- | --- | --- | --- |
| **MongoDB Transactions & Standalone Fallback** (`Hardened`) | Cart and order operations updating cart items, product stock, and order documents | `withTransaction` (`cart.controller.js`) and `runOrderTransaction` (`order.controller.js`) attempt `session.withTransaction(...)` and fall back to non-transactional execution (`session = null`) only when MongoDB indicates transactions are unsupported in the environment (such as standalone `code === 20` or replica-set/mongos transaction errors), while aborting/ending sessions cleanly | Enables running on standalone MongoDB as well as replica sets. **Caveat:** Non-transactional fallback does not guarantee multi-document ACID atomicity across separate writes, and compensating/stock-restoration steps do not fully replicate transaction atomicity under partial write failures; retries must avoid repeating side effects |
| **User Security, Auth & Addresses** (`Hardened`, `Extended`) | User accounts, OTP verification, login/logout, password reset/change, profile, and `/users` endpoints | `OTP` model (`models/OTP.model.js`) with compound unique index `{ email: 1, purpose: 1 }`, TTL auto-expiry (`expires: 0` on `expiresAt`), HMAC-SHA256 OTP hashing (`utils/generateOTP.js`), 3-attempt lock (`429`), and `express-rate-limit` on OTP dispatch routes; `password` set to `select: false` with `pre('save')` hashing (`$locals.passwordAlreadyHashed` aware on pre-hashed OTP flows), `comparePassword()`, sanitized `toJSON()` excluding `password`, `resetPasswordToken`, `resetPasswordExpire`, and `tokens`, refreshed `GET /auth/me` from DB, current-token removal on logout, and full session revocation (`tokens = []`) on password reset/change; expanded `addresses` (`label`, `fullName`, `phone`, `country`, `city`, `street`, `address`, `building`, `postalCode`, `isDefault`), Joi validation (`validations/user.validation.js` with `.unknown(false)` and required `address` on add), `isDefault` normalization, and strict field allowlisting in `user.controller.js` | Protects credentials, OTP codes, and session tokens, enforces brute-force/rate limits, unifies password comparison, prevents unauthorized field changes or self-role/self-deletion actions, and keeps default address state consistent |
| **Order Lifecycle & Payment Status** (`Hardened`) | Creating, viewing, cancelling, and updating orders | Separates `OrderStatuses` (order fulfillment lifecycle: `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`, `returned`) from `PaymentStatuses` (order payment lifecycle: `pending`, `paid`, `failed`, `refunded`), enforces `AllowedStatusTransitions` (`pre('save')` — ensure status updates load documents and call `.save()` rather than bypassing hooks via `findOneAndUpdate`) and `pre('validate')` price/timestamp checks, restores stock on cancellation, and updates `paymentStatus = 'paid'` + `paidAt` for cash orders marked `delivered` when `paymentStatus === 'pending'`. Note: `PaymentMethods` enum lists `cash`, `stripe`, `paypal`, `paymob`, while active payment integration in code is implemented for `stripe` | Prevents invalid status jumps, clarifies fulfillment vs. payment states vs. `PaymentLog.status` (payment attempt outcome: `pending`, `succeeded`, `failed`, `cancelled`, `refunded`), and restores stock when orders are cancelled |
| **Stripe PaymentIntent & Webhooks** (`New`, `Hardened`, `Optimized`) | Initiating payments and handling webhook events | Reuses valid `PaymentIntent`s (within 24h and same minor-unit amount) or cancels/replaces them before creating a new intent; logs attempts in `PaymentLog`; mounts raw JSON parser on `/payment/webhook` before `express.json()`; verifies Stripe signatures; and checks `PaymentLog.exists` against `stripeEventId` and `processedStripeEventIds` before recording `stripeEventId` and `processedStripeEventIds`. **Caveat:** Implements sequential duplicate-event checks and event tracking through `PaymentLog`; concurrent identical webhook deliveries or `processedStripeEventIds`-only tracking require atomic event registration (`unique` index on `eventId` / atomic upsert) and dedicated concurrency verification to prevent race conditions | Reduces unnecessary `PaymentIntent` creation and tracks events in `PaymentLog` *(Code-review note: verify atomic handling under concurrent webhook deliveries and confirm `rawResponse` is sanitized)* |
| **Duplicate `409`, Cloudinary Cleanup & Error Normalization** (`Hardened`) | Category/brand and product CRUD with image uploads | Validates uploaded images via `multer` (`5MB` limit, `JPEG`/`PNG`/`WebP`), magic-byte inspection (`file-type`), and `sharp` verification (`middlewares/upload.middleware.js`); streams uploads to Cloudinary (`utils/cloudinaryUpload.js`, `config/cloudinary.js` with `60s` timeout); maps duplicate key errors (`code === 11000`) to `409 Conflict`; blocks deleting categories that have subcategories; cleans up newly uploaded Cloudinary assets if DB creation/update fails (`brand.controller.js`, `category.controller.js`) and deletes old assets only *after* DB persistence succeeds; and normalizes JSON parse, `CastError`, `ValidationError`, and `MulterError` responses in `errorMiddleware.js` | Returns accurate HTTP status codes, prevents spoofed file uploads, and avoids orphaned Cloudinary assets on failed creates/updates or deletions |
| **Slug Sync & Review Rating Recalculation** (`Extended`, `Hardened`) | Product CRUD and product reviews | Uploads product cover/gallery buffers to Cloudinary (`products/covers`, `products/gallery`) with cleanup on failed persistence or removed/replaced images; sanitizes protected fields (`sold`, `averageRating`, `numReviews`, `createdBy`, `removeImages`) and normalizes `tags`; syncs `slug` via `pre('save')` and `pre('findOneAndUpdate')` when `name` changes; enforces `discountPrice < price` against current or updated price in `product.validation.js` and unknown-field rejection; and recalculates `averageRating` and `numReviews` via `Review.calcAverageRating(productId)` across review create/update/delete while enforcing one review per user per product (`{ product: 1, user: 1 }`), `productId` matching, and owner/admin guards | Keeps product slugs and Cloudinary media synchronized, blocks unauthorized mutation of ratings/sales counters, prevents duplicate or cross-product review tampering, and maintains accurate product rating aggregates |
| **Query Filtering & Search (`ApiFeatures`)** (`New`, `Hardened`) | Filtering, sorting, field limiting, search, and pagination | Enforces `ALLOWED_FILTER_FIELDS` and numeric comparison operators (`gte`, `gt`, `lte`, `lt`) in `ApiFeatures.filter()`, and escapes regex metacharacters in keyword search across `name`, `description`, and `tags` for products | Restricts query filters to allowlisted fields and safe operators while preventing regex injection in catalog searches |
| **Automated Integration & Contract Audit Tests** (`New`, `Hardened`) | Manual or ad-hoc endpoint testing | Provides a verified 10-suite / 49-test Jest + Supertest integration and contract-audit suite (`49/49` passing tests) in `tests/` covering feature workflows, role/ownership guards, and Mongoose/Express/OpenAPI alignment | Automates regression testing and enforces schema, route, and OpenAPI contract consistency across tracks |

---

## 4. Newly Introduced & Hardened Endpoints (What, Why & Benefit)

| Endpoint / Route Group | Type | What Was Added or Hardened | Why It Was Needed & Practical Benefit |
| --- | --- | --- | --- |
| `POST /auth/change-password/send-otp` & `PATCH /auth/change-password/verify-otp` | `New` | Authenticated password-change OTP flow that clears `tokens = []` upon success | Adds OTP verification for existing accounts and invalidates prior session tokens after password change |
| `/users/profile`, `/users/addresses`, `/users/addresses/:addressId`, `/users/add`, `/users/all`, `/users/:id` | `New`, `Extended` | Self-service profile and shipping address book CRUD (with `isDefault` normalization) plus `/users` admin/owner endpoints | Enables reusable user shipping addresses and structured user management with role/ownership checks |
| `GET /products/search` & `PUT /products/update/:id` | `Extended` | Dedicated search endpoint for active products (`isActive: true`) and aligned product update route alongside nested product reviews | Separates active-catalog search and aligns product/review routes with API contracts |
| `PATCH /orders/my/:id/cancel`, `/orders/admin`, `/orders/admin/:id`, `/orders/admin/:id/status` | `Hardened` | Order cancellation (allowed for `pending` or `confirmed` orders with stock restoration) and admin order status updates via `AllowedStatusTransitions` | Prevents stock loss on cancellation and blocks invalid order status transitions |
| `POST /payment/create-payment-intent` & `POST /payment/webhook` | `New`, `Hardened`, `Optimized` | `PaymentIntent` creation/reuse, raw-body webhook signature verification, and event checks against `PaymentLog` | Avoids duplicate `PaymentIntent` creation and records webhook events; requires concurrency verification for simultaneous duplicate deliveries |
| `GET /admin/dashboard`, `/admin/users`, `/admin/users/:id`, `/admin/orders`, `/admin/orders/:id`, `/admin/orders/:id/status`, `/admin/carts`, `/admin/wishlists` | `New` | Admin dashboard payload inside `dashboard` (`orders` status breakdown, `revenue` `total`/`thisMonth`/`lastMonth`/`growthPercent`, `recentOrders`, `topProducts` with `totalSold`, `ordersByStatus`, `dailyRevenue`, and `totalCustomers` — revenue, top products, and daily revenue computed from `delivered` orders) plus paginated oversight endpoints with `role` and `from`/`to` date filters and self-action guards | Provides aggregated delivered-order sales metrics and admin visibility/controls over users, orders, carts, and wishlists |

---

## 5. Newly Introduced & Extended Schemas & Fields (What, Why & Benefit)

| Model / Schema & Fields | Type | What Was Added or Extended | Why It Was Needed & Practical Benefit |
| --- | --- | --- | --- |
| `PaymentLog` (`models/paymentLog.model.js`) | `New` | Tracks `user`, `order`, indexed `paymentIntentId`, `stripeEventId` (`unique: true`, `sparse: true`), `processedStripeEventIds` (`[String]`), integer `amount` (`min: 1`), `currency` (default `'egp'`), `status` (`pending`, `succeeded`, `failed`, `cancelled`, `refunded`), `paymentMethodType`, `receiptUrl`, and `rawResponse` | Tracks payment attempts per order and records processed Stripe events; audit `rawResponse` so no sensitive secrets are persisted unnecessarily |
| Extended `User.addresses` & Auth Fields (`models/User.model.js`) | `Extended`, `Hardened` | Added `label`, `fullName`, `phone`, `country`, `city`, `street`, `address`, `building`, `postalCode`, and `isDefault` on address entries; set `password` `select: false`; added `comparePassword()` and sanitized `toJSON()` | Retains structured address attributes with consistent `isDefault` normalization and protects sensitive credential/token fields |
| `Order` Status Machine & Timestamps (`models/Order.model.js`) | `Extended`, `Hardened` | Defined `OrderStatuses`, `PaymentStatuses`, `PaymentMethods`, and `AllowedStatusTransitions`; added `paidAt`, `deliveredAt`, `cancelledAt`, `customerNote`, `adminNote`; added `pre('validate')` price/timestamp checks and `pre('save')` transition enforcement | Enforces valid order status transitions and records lifecycle timestamps accurately |
| `Product` & `Review` Rating/Slug Sync (`models/Product.model.js`, `models/review.model.js`) | `Extended`, `Hardened` | Added `sku`, `shortDescription`, `featured`, `isActive`, `createdBy`, `averageRating` (default `0`), `numReviews` (default `0`), `pre('save')` & `pre('findOneAndUpdate')` slug sync, unique `(product, user)` review index, and `calcAverageRating` | Keeps product slugs synchronized with names, prevents duplicate reviews per user/product, and updates product ratings |
| `Cart` Coupon, Validation & Virtual Totals (`models/Cart.model.js`, `validations/cart.validation.js`, `validations/coupon.validation.js`) | `Extended`, `Hardened` | Dedicated `coupon` sub-document (`code`, `discountType`, `discountValue`) with `pre('validate')` cleanup/validation (non-negative finite value, percentage `<= 100`), virtuals rounded to 2 decimal places (`subtotal`, `discountAmount`, `total`, `itemCount`), `express-validator` schemas rejecting unknown body fields and enforcing integer `quantity >= 1` and alphanumeric coupon codes (`3–20` chars), and coupon revalidation on item/stock changes (`SAVE10`, `SAVE20`, `SAVE50`, `SAVE80`, `OFF50`). Note: cart operations adjust product stock on add/update/remove/clear without an automatic cart-expiry timer, and order creation computes final order pricing (`subtotal`, `shippingFee`, `tax`, `discount`, `totalPrice`) | Enforces clean coupon/quantity/body validation, provides accurate dynamic cart totals, and keeps stock adjustments explicit |

---

## 6. Mongoose Schemas, Hooks, Methods & Indexes

* **`User` (`models/User.model.js`):** `username`, `email` (unique, lowercase, trimmed), `password` (`select: false`, trimmed — verify against intentional whitespace in code, hashed in `pre('save')` unless `passwordAlreadyHashed`), `phone`, `avatar`, `role` (`customer` | `admin`), `addresses` array, `wishlist` (`[ObjectId -> Product]`), `isVerified`, `resetPasswordToken`, `resetPasswordExpire`, `tokens`; methods `comparePassword()` and `toJSON()`.
* **`OTP` (`models/OTP.model.js`):** `email` (lowercase, trimmed), `otp` (HMAC-SHA256 hashed 6-digit code), `expiresAt` (`Date`, TTL index `expires: 0`), `purpose` (`register` | `forgotPassword` | `changePassword`), `userData` (`Mixed`), `attempts` (`0–3`, default `0`); compound unique index `{ email: 1, purpose: 1 }`.
* **`Product` (`models/Product.model.js`):** `name` (`3–200`, trimmed), `slug` (lowercase, synced on `save` and `findOneAndUpdate`), `sku` (unique, sparse, uppercase, trimmed), `description` (min `10`), `shortDescription` (trimmed), `price` (`>= 0`), `discountPrice` (`>= 0`, validated `<= price`), `stock` (`>= 0`, default `0`), `sold` (default `0`), `imageCover` (required), `images` (`[{ public_id, url }]`), `category` (`ObjectId -> Category`, required), `subcategory` (`ObjectId -> SubCategory`), `brand` (`ObjectId -> Brand`), `averageRating` (`0–5`, default `0`), `numReviews` (default `0`), `tags` (`[String]`), `featured` (default `false`), `isActive` (default `true`), `createdBy` (`ObjectId -> User`), and `timestamps: true`; indexes `{ price: 1, averageRating: -1 }` and `{ category: 1, isActive: 1 }`.
* **`Review` (`models/review.model.js`):** `rating` (`1–5`, required), `comment` (trimmed, max `1000`), `user` (`ObjectId -> User`, required), `product` (`ObjectId -> Product`, required), and `timestamps: true`; unique compound index `{ product: 1, user: 1 }`; static `calcAverageRating(productId)` with `post('save')` and `post('findOneAndDelete')` hooks aggregating `numReviews` and rounded `averageRating` onto `Product`.
* **`Cart` (`models/Cart.model.js`):** Unique `user` reference, `items` price/quantity snapshots, optional normalized `coupon` sub-document (`code`, `discountType`, `discountValue`), timestamps, and dynamic virtuals (`subtotal`, `discountAmount`, `total`, `itemCount`).
* **`Wishlist` (`models/Wishlist.model.js`):** Unique `user` reference and `products` array (`[ObjectId -> Product]`) with a `pre(/^find/)` hook auto-populating `products`, paired with `/wishlists` guards for valid ObjectId (`400`), active/existing product (`404`), duplicate product prevention (`400`), and missing wishlist/item checks (`404`).
* **`Order` (`models/Order.model.js`):** `user`, `items` (`[{ product, name, image, price, quantity }]`), `shippingAddress` (checkout snapshot: `fullName`, `phone`, `country`, `city`, `address`, `postalCode`), `paymentMethod` (`cash` | `stripe` | `paypal` | `paymob`), `paymentStatus` (`pending` | `paid` | `failed` | `refunded`), `transactionId`, `subtotal`, `shippingFee`, `tax`, `discount`, `totalPrice`, `status` (`OrderStatuses`), `paidAt`, `deliveredAt`, `cancelledAt`, `customerNote`, `adminNote`; `pre('validate')` price/timestamp hook and `pre('save')` `AllowedStatusTransitions` validation.
* **`PaymentLog` (`models/paymentLog.model.js`):** Tracks Stripe payment attempts and webhook idempotency keys using `user` (`ObjectId -> User`, required), `order` (`ObjectId -> Order`, required), `paymentIntentId` (indexed string), `stripeEventId` (`unique: true`, `sparse: true`), `processedStripeEventIds` (`[String]`), integer `amount` (`min: 1`, minor currency units), `currency` (default `'egp'`), `status` (`pending` | `succeeded` | `failed` | `cancelled` | `refunded`), `paymentMethodType`, `receiptUrl`, and sanitized `rawResponse` snapshots—paired with `payment.controller.js` (`createPaymentIntent` reuse/cancellation/replacement and atomic webhook event claiming via `findOneAndUpdate`).
* **`Category` & `Brand` (`models/category.model.js`, `models/brand.model.js`):** `name` (required, trimmed, unique), `description` (trimmed), `image` (`{ url, public_id }`, required, trimmed), and `timestamps: true`.

---

## 7. Complete Endpoint Reference & Access Controls

| Method | Path | Access | Summary |
| --- | --- | --- | --- |
| `GET` | `/` | `Public` | API running status |
| `GET` | `/health` | `Public` | Health status, environment, and uptime |
| `GET` | `/openapi.json` | `Public` | Raw OpenAPI 3.0 JSON specification |
| `GET` | `/api-docs` | `Public` | Interactive Swagger UI documentation |
| `POST` | `/auth/register/send-otp` | `Public` | Stage registration data and send OTP |
| `POST` | `/auth/verify-otp` | `Public` | Verify OTP and create verified user |
| `POST` | `/auth/login` | `Public` | Authenticate user and issue JWT |
| `POST` | `/auth/logout` | `Authenticated` | Remove current session token |
| `POST` | `/auth/forgot-password/send-otp` | `Public` | Send forgot-password OTP |
| `POST` | `/auth/forgot-password/verify-otp` | `Public` | Verify OTP and reset password |
| `POST` | `/auth/change-password/send-otp` | `Authenticated` | Send OTP for password change |
| `PATCH` | `/auth/change-password/verify-otp` | `Authenticated` | Verify OTP and change password |
| `GET` | `/auth/me` | `Authenticated` | Retrieve current user record |
| `GET` | `/users/profile` | `Authenticated` | Read current user profile |
| `PATCH` | `/users/profile` | `Authenticated` | Update current user profile |
| `GET` | `/users/addresses` | `Authenticated` | List user shipping addresses |
| `POST` | `/users/addresses` | `Authenticated` | Add user shipping address |
| `PATCH` | `/users/addresses/:addressId` | `Authenticated` | Update user shipping address |
| `DELETE` | `/users/addresses/:addressId` | `Authenticated` | Remove user shipping address |
| `POST` | `/users/add` | `Admin Only` | Create user account |
| `GET` | `/users/all` | `Admin Only` | List users with pagination and filters |
| `GET` | `/users/:id` | `Admin Only` | Fetch user by ID |
| `PATCH` | `/users/:id` | `Admin Only / Account Owner` | Update user fields (owner or admin per controller rules) |
| `DELETE` | `/users/:id` | `Admin Only` | Delete user account |
| `GET / POST / PATCH / DELETE` | `/categories` & `/categories/:id` | `Public (GET) / Admin Only (Write)` | Category CRUD, image content validation, and Cloudinary image management |
| `GET / POST / PATCH / DELETE` | `/brands` & `/brands/:id` | `Public (GET) / Admin Only (Write)` | Brand CRUD, image content validation, and Cloudinary image management |
| `GET` | `/products` | `Public` | List products with query filtering, sorting, and pagination |
| `GET` | `/products/search` | `Public` | Search active products |
| `GET` | `/products/:id` | `Public` | Get product by ID |
| `POST` | `/products` | `Admin Only` | Create product |
| `PUT` | `/products/update/:id` | `Admin Only` | Update product (with slug sync & image cleanup) |
| `DELETE` | `/products/:id` | `Admin Only` | Delete product and remove images |
| `GET / POST` | `/products/:productId/reviews` | `Public (GET) / Authenticated (POST)` | List or create product reviews |
| `GET / PATCH / DELETE` | `/products/:productId/reviews/:id` | `Public (GET) / Owner or Admin (PATCH/DELETE)` | Get, update, or delete a review by ID with product match and ownership/role checks |
| `GET` | `/carts` | `Authenticated` | Fetch current user cart |
| `POST` | `/carts/items` | `Authenticated` | Add item to cart and adjust stock |
| `PATCH` | `/carts/items` | `Authenticated` | Update cart item quantity and adjust stock |
| `DELETE` | `/carts/items/:productId` | `Authenticated` | Remove cart item and restore stock |
| `POST` | `/carts/coupon` | `Authenticated` | Apply coupon code to cart |
| `DELETE` | `/carts/coupon` | `Authenticated` | Remove coupon from cart |
| `DELETE` | `/carts/clear` | `Authenticated` | Clear cart and restore stock |
| `GET` | `/wishlists/my` | `Authenticated` | Fetch current user wishlist |
| `POST` | `/wishlists/add/:productId` | `Authenticated` | Add product to wishlist |
| `DELETE` | `/wishlists/remove/:productId` | `Authenticated` | Remove product from wishlist |
| `DELETE` | `/wishlists/clear` | `Authenticated` | Clear user wishlist |
| `POST` | `/orders` | `Authenticated` | Create order from cart |
| `GET` | `/orders/my` | `Authenticated` | List authenticated user's orders |
| `GET` | `/orders/my/:id` | `Authenticated` | Get authenticated user's order by ID |
| `PATCH` | `/orders/my/:id/cancel` | `Authenticated` | Cancel eligible order and restore stock |
| `GET` | `/orders/admin` | `Admin Only` | List all orders with filters and pagination |
| `GET` | `/orders/admin/:id` | `Admin Only` | Get any order by ID |
| `PATCH` | `/orders/admin/:id/status` | `Admin Only` | Update order status via `AllowedStatusTransitions` |
| `POST` | `/payment/create-payment-intent` | `Authenticated` | Create or reuse Stripe `PaymentIntent` for a stripe order |
| `POST` | `/payment/webhook` | `Stripe-Signature Verified (No User JWT)` | Verify raw webhook payload and process Stripe events |
| `GET` | `/admin/dashboard` | `Admin Only` | Aggregated dashboard metrics and analytics |
| `GET` | `/admin/users` | `Admin Only` | List users with pagination and `role` filter |
| `GET / PATCH / DELETE` | `/admin/users/:id` | `Admin Only` | Get, update role (self-change blocked), or delete user (self-delete blocked) |
| `GET` | `/admin/orders` | `Admin Only` | List orders with pagination, `status`, and `from`/`to` date filters |
| `GET / DELETE` | `/admin/orders/:id` | `Admin Only` | Get or delete order by ID |
| `PATCH` | `/admin/orders/:id/status` | `Admin Only` | Update order `status` and/or `adminNote` |
| `GET` | `/admin/carts` | `Admin Only` | Paginated admin cart listing |
| `GET` | `/admin/wishlists` | `Admin Only` | Paginated admin wishlist listing |

> *Note:* In `index.js`, the mounted feature base paths are `/auth`, `/users`, `/products`, `/categories`, `/brands`, `/carts`, `/wishlists`, `/orders`, `/payment`, and `/admin`. `routes/subCategory.routes.js` exists in the codebase but is not mounted in `index.js`, so SubCategory endpoints are not publicly exposed.

---

## 8. Error Handling, Query Pipeline & Security Architecture

* **Error & Validation Pipeline (`ApiError`, `asyncHandler`, `errorMiddleware`, `validator.middleware.js`):** Wraps operational errors with HTTP status codes, forwards async rejections to `next`, enforces Joi and `express-validator` schemas, normalizes JSON parse/Mongoose/Multer errors, and sanitizes production responses.
* **Query Pipeline (`ApiFeatures`):** Applies allowlisted filters (`ALLOWED_FILTER_FIELDS`), numeric comparison operators (`gte`, `gt`, `lte`, `lt`), escaped regex keyword search, sorting, field selection, and bounded pagination (`limit` capped at `100`).
* **Authentication & Role Checks (`auth.middleware.js`, `role.middleware.js`):** Bearer JWT authentication (`protect`) and role guards (`customer` vs. `admin`) protect authenticated and administrative routes.

---

## 9. Automated Test Architecture & Verification

- **Scripts in `package.json`:**
  - `npm start` -> `node server.js`
  - `npm run dev` -> `nodemon server.js`
  - `npm test` -> `node --experimental-vm-modules node_modules/jest/bin/jest.js --detectOpenHandles --forceExit` (`--forceExit` acts as a process-exit safeguard; test data cleanup is handled by test lifecycle helpers, while proper teardown of database connections, servers, and other open resources should remain the preferred approach).
- **Verified Test Suite:** `11` test suites and `55/55` passing tests across `tests/audit/contract-audit.test.js` and `tests/integration/*.test.js` (`infra.test.js`, `auth.test.js`, `users.test.js`, `catalog.test.js`, `products.test.js`, `cart.test.js`, `wishlist.test.js`, `orders.test.js`, `payments.test.js`, `admin.test.js`, and `audit/contract-audit.test.js`), verified prior to release promotion onto `main`.
- **Related Testing Guides:** See [Testing & Quality Assurance Documentation Index](./README.md), [API Testing Guide](./API-Testing.md), and [Integration Testing Guide](./Integration-Testing.md).

---