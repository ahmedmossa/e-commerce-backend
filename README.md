
---

# Core Team 6 — E-Commerce Backend API

> **Production-Oriented RESTful Backend Service** engineered with **Node.js**, **Express.js**, and **MongoDB (Mongoose)** across **11 specialized engineering tracks** by **Core Team 6**.

<div align="center">

| `11` | `55 / 55` | `11` | `10` | `11` |
| :---: | :---: | :---: | :---: | :---: |
| **Engineering Tracks** | **Passing Tests (Verified)** | **Test Suites** | **Mounted API Domains** | **Mongoose Models** |

</div>


[![Live API](https://img.shields.io/badge/Live_API-Vercel-000000?style=flat-square&logo=vercel)](https://e-commerce-backend-bay-xi.vercel.app)
[![Swagger UI](https://img.shields.io/badge/API_Docs-Swagger_UI-85EA2D?style=flat-square&logo=swagger&logoColor=black)](https://e-commerce-backend-bay-xi.vercel.app/api-docs)
[![OpenAPI 3.0](https://img.shields.io/badge/OpenAPI-3.0.3-6BA539?style=flat-square&logo=openapiinitiative&logoColor=white)](https://e-commerce-backend-bay-xi.vercel.app/openapi.json)
[![Version](https://img.shields.io/badge/Version-v1.3.0-0A66C2?style=flat-square)](#)
[![Tests](https://img.shields.io/badge/Jest_%26_Supertest-55%2F55_Passing-2EA44F?style=flat-square&logo=jest)](./tests)

---

## Table of Contents

- [1. Project Overview (By Track)](#1-project-overview-by-track)
- [2. Key Engineering Highlights & Security Hardening](#2-key-engineering-highlights--security-hardening)
- [3. System Architecture, Checkout Flow & ER Diagram](#3-system-architecture-checkout-flow--er-diagram)
- [4. Technology Stack](#4-technology-stack)
- [5. Repository Structure](#5-repository-structure)
- [6. Getting Started & Live Deployment](#6-getting-started--live-deployment)
- [7. Environment Variables](#7-environment-variables)
- [8. API Domain Map, Schemas & Response Contracts](#8-api-domain-map-schemas--response-contracts)
- [9. Testing & Quality Assurance](#9-testing--quality-assurance)
- [10. Engineering Collaboration & Release Flow](#10-engineering-collaboration--release-flow)
- [11. Contributors & Track Ownership](#11-contributors--track-ownership)
- [12. Documentation Index](#12-documentation-index)

---

## 1. Project Overview

**Core Team 6 — E-Commerce Backend API** provides a modular, production-ready backend foundation for online storefront and administrative operations across **11 specialized tracks**:

- **Track 01 — Core Infrastructure, Serverless Deployment & API Documentation:** Express middleware pipeline (`index.js`, `server.js`), MongoDB connection lifecycle, cached `ensureDatabaseConnected` guard & graceful shutdown (`config/db.js`, `index.js`, `server.js`), Vercel serverless rewrite configuration (`vercel.json`), centralized error handling (`ApiError`, `asyncHandler`, `errorMiddleware`), request validation middleware (`validator.middleware.js`), health endpoints (`/`, `/health`), and interactive OpenAPI 3.0 / Swagger documentation (`/api-docs`, `/openapi.json`).
- **Track 02 — Authentication & Account Security:** User registration with email OTP staging (`POST /auth/register/send-otp`), OTP verification with HMAC-SHA256 hashing and 3-attempt brute-force lock (`POST /auth/verify-otp`), JWT authentication (`POST /auth/login`), token revocation on logout (`POST /auth/logout`), forgot/reset password via OTP (`POST /auth/forgot-password/send-otp`, `POST /auth/forgot-password/verify-otp`), authenticated change-password via OTP with full session invalidation (`POST /auth/change-password/send-otp`, `PATCH /auth/change-password/verify-otp`), and live user profile retrieval (`GET /auth/me`).
- **Track 03 — Profiles, Shipping Address Book & User Management:** Self-service profile read/update (`GET /users/profile`, `PATCH /users/profile`), multi-address shipping book (`GET /users/addresses`, `POST /users/addresses`, `PATCH /users/addresses/:addressId`, `DELETE /users/addresses/:addressId`) with `isDefault` normalization and Joi `.unknown(false)` validation, plus administrative user management (`/users/add`, `/users/all`, `/users/:id`).
- **Track 04 — Media Upload & Catalog Taxonomy:** Category and brand CRUD (`/categories`, `/brands`, plus `SubCategory` model/route architecture) with Multer memory uploads, MIME/magic-byte inspection (`file-type` & `sharp`), Cloudinary streaming, automatic orphan-asset cleanup on failure/replacement/deletion, duplicate name (`409 Conflict`) guards, and referential integrity checks.
- **Track 05 — Products & Nested Reviews:** Product CRUD (`/products`, `/products/search`, `/products/:id`, `/products/update/:id`), allowlisted query filtering, keyword search, sorting, bounded pagination, automatic `slug` synchronization (`save` & `findOneAndUpdate`), protected computed fields, and nested product reviews (`/products/:productId/reviews`, `/products/:productId/reviews/:id`, `/reviews/:rid`) with one-review-per-user enforcement and automatic `averageRating` / `numReviews` recalculation.
- **Track 06 — Shopping Cart & Coupons:** Automatic cart initialization (`GET /carts`), item addition/quantity delta updates/removal/clearing (`/carts/items`, `/carts/items/:productId`, `/carts/clear`) with real-time stock reservation/restoration and standalone MongoDB fallback, coupon validation and application (`POST /carts/coupon`, `DELETE /carts/coupon` supporting `SAVE10`, `SAVE20`, `SAVE50`, `SAVE80`, `OFF50`) with automatic revalidation, and dynamic virtual totals (`subtotal`, `discountAmount`, `total`, `itemCount`).
- **Track 07 — Wishlist Management:** User wishlists (`GET /wishlists/my`, `POST /wishlists/add/:productId`, `DELETE /wishlists/remove/:productId`, `DELETE /wishlists/clear`) with automatic product population (`pre(/^find/)`), duplicate prevention (`400`), and active/existence product guards (`404`).
- **Track 08 — Orders & Lifecycle State Machine:** Order creation from cart (`POST /orders`) with server-authoritative pricing (subtotal, free shipping `0` for `>= 1000` else `50`, `14%` tax, coupon discount) and cart clearing; customer order listing and cancellation (`GET /orders/my`, `GET /orders/my/:id`, `PATCH /orders/my/:id/cancel`) with stock restoration for `pending` / `confirmed` orders; and admin order oversight (`/orders/admin`, `/orders/admin/:id`, `PATCH /orders/admin/:id/status`) enforcing `AllowedStatusTransitions` and marking cash orders `paid` upon `delivered`.
- **Track 09 — Stripe Payments & Idempotent Webhooks:** Server-authoritative Stripe checkout (`POST /payment/create-payment-intent`) computing minor-unit amounts from database orders, reusing valid `PaymentIntent`s or cancelling/replacing expired/canceled ones, and persisting sanitized `PaymentLog` audit snapshots; plus raw-body webhook handling (`POST /payment/webhook`) with `Stripe-Signature` verification, atomic event-ID idempotency (`stripeEventId` & `processedStripeEventIds`), and synchronized `Order` / `PaymentLog` updates.
- **Track 10 — Admin Dashboard & Oversight:** Aggregated admin analytics (`GET /admin/dashboard` returning `success` and `dashboard` with `orders` breakdown, `revenue` metrics `total`/`thisMonth`/`lastMonth`/`growthPercent`, `recentOrders`, `topProducts`, `ordersByStatus`, `dailyRevenue`, and `totalCustomers`) alongside paginated administrative oversight endpoints (`GET /admin/users`, `GET /admin/users/:id`, `PATCH /admin/users/:id`, `DELETE /admin/users/:id`, `GET /admin/orders`, `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status`, `DELETE /admin/orders/:id`, `GET /admin/carts`, `GET /admin/wishlists`) with `role` and `from`/`to` date filters and self-action guards.
- **Track 11 — Quality Assurance Documentation & Automated Test Suite:** Comprehensive QA documentation (`docs/README.md`, `docs/API-Testing.md`, `docs/Integration-Testing.md`) paired with a verified 11-suite / 55-test Jest + Supertest integration and static/runtime contract-audit test suite (`tests/`).

---

## 2. Key Engineering Highlights & Security Hardening

### Architecture, Serverless Compatibility & Query Pipeline

- **Layered Modularity:** Clean **Routes -> Validation/Auth Middlewares -> Controllers -> Mongoose Models** separation in ES Modules (`"type": "module"`), backed by centralized `ApiError`, `asyncHandler`, and normalized `errorMiddleware` responses.
- **Dual Local & Vercel Serverless Readiness:** Configured via `vercel.json` (using `rewrites` to `server.js`), `config/db.js` (`connectDB`, `ensureDatabaseConnected`, and `disconnectDB` with connection lifecycle listeners), `index.js` (database readiness middleware before feature routes), and `server.js` (local startup, graceful shutdown, and Vercel serverless handling).
- **Hardened Query Pipeline (`ApiFeatures`):** Enforces `ALLOWED_FILTER_FIELDS`, numeric comparison operators (`gte`, `gt`, `lte`, `lt`), escaped regex keyword search across `name`, `description`, and `tags`, field projection, sorting, and bounded pagination (`limit <= 100`).

### Authentication, Credential & Input Security

- **Credential Protection:** `User.password` uses `select: false`, `bcryptjs` hashing in `pre('save')` (with `$locals.passwordAlreadyHashed` awareness), `comparePassword()`, and sanitized `toJSON()` stripping `password`, `resetPasswordToken`, `resetPasswordExpire`, and `tokens`.
- **OTP & Session Controls:** Compound unique `{ email, purpose }` index on `OTP`, MongoDB TTL auto-expiry (`expires: 0`), HMAC-SHA256 OTP hashing, 3-attempt lockout (`429`), rate limiting on OTP dispatch endpoints, single-token removal on logout, and full token revocation (`tokens = []`) on password reset or change.
- **Strict Payload Validation & Privilege Guards:** Request schemas built with `Joi` (`.unknown(false)`) and `express-validator` (`matchedData` + custom key allowlists) reject unexpected fields and invalid MongoDB ObjectIds (`400 Bad Request`), while admin actions block self-role modification and self-deletion.

### Data Integrity, Transactions & Media Reliability

- **Separation of Order & Payment States:** Fulfillment lifecycle (`Order.status`: `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`, `returned`) is decoupled from payment state (`Order.paymentStatus`: `pending`, `paid`, `failed`, `refunded`) and individual attempt logs (`PaymentLog.status`: `pending`, `succeeded`, `failed`, `cancelled`, `refunded`), with `AllowedStatusTransitions` enforced before saving.
- **Transaction & Environment Fallback:** Cart (`cart.controller.js`) and order (`order.controller.js`) flows execute inside Mongoose sessions/transactions when supported and fall back to non-transactional operations when transactions are unavailable in the environment, with upfront validation and compensating stock-restoration safeguards.
- **Cloudinary Media Lifecycle:** Uploaded images pass Multer size/MIME checks (`5MB`, `JPEG`/`PNG`/`WebP`), magic-byte inspection (`file-type`), and `sharp` verification before streaming to Cloudinary, with automatic asset cleanup if DB persistence fails or when images/products/categories/brands are updated or deleted.

### Product Slugs, Reviews & Payment Reliability

- **Catalog & Review Consistency:** Product `slug` generation and synchronization on name updates (`pre('save')` and `pre('findOneAndUpdate')`), protection of computed/ownership fields (`sold`, `averageRating`, `numReviews`, `createdBy`) on create/update, Cloudinary image upload/cleanup on product create/update/delete, and review rating recalculation (`averageRating` and `numReviews`) across review create, update, and delete with product-ownership and review-author/admin guards.
- **Idempotent Stripe Payments:** Server-computed minor-unit charges with `PaymentIntent` reuse or cancellation/replacement before creating a new intent, paired with raw-body webhook signature verification and atomic event-ID claiming (`stripeEventId` & `processedStripeEventIds`) on `PaymentLog`.

---

## 3. System Architecture & Checkout Flow

### Layered System Architecture

```mermaid
flowchart LR
    Client["Client Apps<br/>(Storefront / Admin)"] --> Express["Express App (index.js / server.js)<br/>CORS · Morgan · Raw Webhook · errorMiddleware"]
    Express --> Routes["Mounted Feature Routes<br/>(/auth, /users, /categories, /brands,<br/>/products + nested /reviews,<br/>/carts, /wishlists, /orders, /payment, /admin)"]
    Routes --> Guards["Middlewares<br/>(protect · allowedTo · upload · Joi/express-validator)"]
    Guards --> Controllers["Controllers & Utils<br/>(Business Logic · ApiFeatures · ApiError · asyncHandler)"]
    Controllers --> Models["Mongoose Models<br/>(User, Product, Order, Cart, Wishlist, OTP,<br/>Category, SubCategory*, Brand, Review, PaymentLog)"]
    Models --> MongoDB[("MongoDB<br/>(Collections, Indexes & Transactions)")]
    Controllers --> Stripe["Stripe API & Webhooks"]
    Controllers --> Cloudinary["Cloudinary Media"]
    Controllers --> SMTP["Nodemailer SMTP"]

```
*Note: SubCategory model and route module are implemented in the codebase; routes/subCategory.routes.js is not currently mounted in index.js.

### Order, Payment & Failure/Cancellation Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as Customer / Admin
    participant API as Express API
    participant DB as MongoDB
    participant S as Stripe

    U->>API: POST /orders (from cart)
    API->>DB: Validate stock & pricing, create Order (status: pending, paymentStatus: pending), adjust stock & clear cart
    DB-->>API: Order persisted (201 Created)
    API-->>U: 201 Created (Order details)

    alt Stripe Payment Path
        U->>API: POST /payment/create-payment-intent (orderId)
        API->>DB: Verify order ownership & eligibility (stripe, not paid/cancelled/refunded)
        API->>S: Reuse valid PaymentIntent or cancel/replace & create new one
        S-->>API: clientSecret & paymentIntentId
        API->>DB: Record attempt in PaymentLog (status: pending)
        API-->>U: PaymentIntent payload

        S->>API: POST /payment/webhook (raw body + stripe-signature)
        API->>DB: Verify signature & atomically claim event ID in PaymentLog
        alt Duplicate event
            DB-->>API: Already processed (idempotent skip)
            API-->>S: 200 OK
        else payment_intent.succeeded
            DB-->>API: Update PaymentLog (succeeded) & Order (paymentStatus: paid, paidAt, transactionId)
            API-->>S: 200 OK
        else payment_intent.payment_failed
            DB-->>API: Update PaymentLog (failed) & Order (paymentStatus: failed if not paid)
            API-->>S: 200 OK
        end
    else Cash Order Delivery
        U->>API: PATCH /orders/admin/:id/status (status: delivered)
        API->>DB: Validate AllowedStatusTransitions & mark cash pending order paid (paidAt)
        DB-->>API: Order updated (200 OK)
        API-->>U: 200 OK
    end

    opt Order Cancellation
        U->>API: PATCH /orders/my/:id/cancel (or admin status update)
        API->>DB: Validate AllowedStatusTransitions & restore product stock
        DB-->>API: Order marked cancelled (cancelledAt) & stock restored
        API-->>U: 200 OK
    end

```

### Core Database Relationships

```mermaid
erDiagram
    USER ||--o| CART : "owns (1:1)"
    USER ||--o| WISHLIST : "owns (1:1)"
    USER ||--o{ ORDER : "places (1:N)"
    USER ||--o{ REVIEW : "writes (1:N)"
    USER ||--o{ PRODUCT : "creates (1:N)"
    USER ||--o{ PAYMENTLOG : "initiates (1:N)"
    CATEGORY ||--o{ PRODUCT : "classifies (1:N)"
    BRAND ||--o{ PRODUCT : "brands (0..1:N)"
    PRODUCT ||--o{ REVIEW : "receives (1:N)"
    ORDER ||--o{ PAYMENTLOG : "records (1:N)"

```

---

## 4. Technology Stack

| Layer | Technologies & Libraries |
| --- | --- |
| **Runtime & Web Framework** | Node.js (ES Modules), Express.js |
| **Database & ODM** | MongoDB, Mongoose |
| **Auth & Security** | `jsonwebtoken`, `bcryptjs`, `express-rate-limit`, `cors`, `morgan` |
| **Validation & File Inspection** | `joi`, `express-validator`, `sharp`, `file-type` |
| **Integrations** | `multer`, `nodemailer`, Stripe (`stripe`), Cloudinary (`cloudinary`), `slugify` |
| **API Documentation** | OpenAPI 3.0.3 (`docs/openapi.json` served via `/openapi.json`), Swagger UI (`swagger-ui-dist` via `/api-docs`) |
| **Testing & QA** | Jest (`--experimental-vm-modules`), Supertest |

---

## 5. Repository Structure

```text
ecommerce-api/
├── .github/                   # Issue & pull request templates
├── api/                       # Serverless entry point (Vercel)
├── config/                    # DB connection, Cloudinary & Stripe setup
├── controllers/               # Domain controllers and request handlers
├── docs/                      # Architecture guide, testing guides & governance docs
│   ├── README.md              # Testing & QA documentation index
│   ├── API-Testing.md         # Mounted API routes & expected HTTP behavior
│   ├── Integration-Testing.md # Cross-module integration scenarios & isolation notes
│   ├── openapi.json           # OpenAPI 3.0.3 specification (/openapi.json & /api-docs)
│   ├── PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md
│   └── TEAM_WORKFLOW_AND_GOVERNANCE.md
├── middlewares/               # Auth, role, upload, validation & error middlewares
├── models/                    # Mongoose models, hooks, methods & virtuals
├── routes/                    # Modular Express route files
├── tests/                     # Integration and contract audit tests
│   ├── audit/                 # Model and route contract audit
│   ├── helpers/               # Test DB & authenticated user helpers
│   ├── integration/           # End-to-end API test suites (infra & Tracks 02-10)
│   └── setup.js               # Test lifecycle setup
├── utils/                     # ApiError, asyncHandler, ApiFeatures, JWT, OTP, mail & media utils
├── validations/               # Request validation schemas (Joi & express-validator)
├── index.js                   # Express middleware pipeline and route mounting
├── server.js                  # Entry point, DB guard & server startup
├── vercel.json                # Vercel deployment configuration
├── jest.config.js             # Jest test runner configuration
├── .env.example               # Sample environment configuration
├── CODE_OF_CONDUCT.md         # Community conduct guidelines
├── CONTRIBUTING.md            # Contribution & branching workflow
├── LICENSE                    # Repository license
├── SECURITY.md                # Security & vulnerability disclosure policy
└── package.json               # Project dependencies and npm scripts
```

---

## 6. Getting Started

## Live Production Deployment

- **Production Base URL:** [https://e-commerce-backend-bay-xi.vercel.app](https://e-commerce-backend-bay-xi.vercel.app)
- **Health Check Endpoint:** [https://e-commerce-backend-bay-xi.vercel.app/health](https://e-commerce-backend-bay-xi.vercel.app/health)
- **Interactive API Docs (Swagger UI):** [https://e-commerce-backend-bay-xi.vercel.app/api-docs](https://e-commerce-backend-bay-xi.vercel.app/api-docs)
- **OpenAPI 3.0 Specification:** [https://e-commerce-backend-bay-xi.vercel.app/openapi.json](https://e-commerce-backend-bay-xi.vercel.app/openapi.json) (`docs/openapi.json` — authored by **Eng. Ahmed Ibrahim Mossa**)
- **Hosting Platform:** Vercel (Serverless Express Entry)
- **Database:** MongoDB Atlas (Production Cluster)


### Local Setup & Run Commands

* **1- Prerequisites:** Node.js `v18+` (ES Modules) and a MongoDB instance (MongoDB Atlas or local MongoDB server).

* **2- Clone & Configure:** 
```bash
# 1. Clone the repository (defaults to the verified main release branch)
git clone https://github.com/ahmedmossa/e-commerce-backend.git
cd e-commerce-backend

# 2. Install dependencies
npm install

# 3. Create .env from .env.example
# Linux / macOS / Git Bash:
cp .env.example .env
# Windows PowerShell:
Copy-Item .env.example .env

```
* **3- Run & Verify:**

Check `package.json` for exact scripts in your checkout, and run:
```bash
# Development server (nodemon)
npm run dev

# Production start
npm start

# Run full automated test suite (11 suites, 55 tests)
npm test

```

### Quick production health check

```bash
curl https://e-commerce-backend-bay-xi.vercel.app/health
```

For local Stripe webhook testing, forward events using the Stripe CLI to `http://localhost:5000/payment/webhook` with `STRIPE_WEBHOOK_SECRET` configured in `.env`.

---

## 7. Environment Variables

| Variable | Purpose | Required |
| --- | --- | --- |
| `PORT` | HTTP server port (defaults to `5000` if unset) | No |
| `NODE_ENV` | Runtime environment (`development`, `test`, `production`) | Recommended |
| `MONGO_URI` | MongoDB connection URI | Yes |
| `JWT_SECRET` | Secret key used to sign/verify JWT tokens | Yes |
| `JWT_EXPIRE` | JWT expiration duration (e.g., `7d`) | Recommended |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | When media upload is enabled |
| `CLOUDINARY_API_KEY` | Cloudinary API key | When media upload is enabled |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | When media upload is enabled |
| `EMAIL_HOST` | SMTP server host for OTP/email delivery | When email delivery is enabled |
| `EMAIL_PORT` | SMTP server port | When email delivery is enabled |
| `EMAIL_USER` | SMTP username | When email delivery is enabled |
| `EMAIL_PASS` | SMTP password or app password | When email delivery is enabled |
| `STRIPE_SECRET_KEY` | Stripe secret API key | When Stripe payments are enabled |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret | When Stripe webhook is enabled |
| `ALLOWED_ORIGINS` | Comma-separated list of allowed CORS origins | No |

---

## 8. API Domain Map, Schemas & Examples

### Core Mongoose Models

`User`, `OTP`, `Category`, `Brand`, `Product`, `Review`, `Cart`, `Wishlist`, `Order`, and `PaymentLog`.

### Endpoint Domains

| Domain | Base Path | Access | Key Endpoints & Capabilities |
| --- | --- | --- | --- |
| **Health & Root** | `/`, `/health`, `/openapi.json`, `/api-docs` | `Public` | Root status, health check, OpenAPI 3.0 spec, interactive Swagger UI, `404` and centralized error responses |
| **Authentication** | `/auth` | `Public` / `Authenticated` | `POST /register/send-otp`, `POST /verify-otp`, `POST /login`, `POST /logout`, `POST /forgot-password/send-otp`, `POST /forgot-password/verify-otp`, `POST /change-password/send-otp`, `PATCH /change-password/verify-otp`, `GET /me` |
| **Users & Addresses** | `/users` | `Authenticated` / `Admin Only` | `GET /profile`, `PATCH /profile`, `POST/GET/PATCH/DELETE /addresses`, admin user endpoints (`/add`, `/all`, `/:id`) |
| **Catalog & Brands** | `/categories`, `/brands` | `Public` / `Admin Only` | Category & Brand CRUD, Cloudinary media upload/cleanup, and duplicate name (`409`) protection |
| **Products & Reviews** | `/products` | `Public` / `Authenticated` / `Admin Only` | `GET /`, `GET /search`, `GET /:id`, admin `POST /`, `PUT /update/:id`, `DELETE /:id`, nested `GET/POST /:productId/reviews`, and `GET/PATCH/DELETE /:productId/reviews/:id` |
| **Cart** | `/carts` | `Authenticated` | `GET /`, `POST /items`, `PATCH /items`, `DELETE /items/:productId`, `POST/DELETE /coupon`, `DELETE /clear` |
| **Wishlist** | `/wishlists` | `Authenticated` | `GET /my`, `POST /add/:productId`, `DELETE /remove/:productId`, `DELETE /clear` |
| **Orders** | `/orders` | `Authenticated` / `Admin Only` | `POST /`, `GET /my`, `GET /my/:id`, `PATCH /my/:id/cancel`, admin `GET /admin`, `GET /admin/:id`, `PATCH /admin/:id/status` |
| **Payments** | `/payment` | `Authenticated` / `Webhook (Stripe)` | `POST /create-payment-intent`, `POST /webhook` |
| **Admin** | `/admin` | `Admin Only` | `GET /dashboard`, `GET /users`, `GET/PATCH/DELETE /users/:id`, `GET /orders`, `GET/DELETE /orders/:id`, `PATCH /orders/:id/status`, `GET /carts`, `GET /wishlists` |

### Sample JSON Responses

```json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {}
}

```

```json
{
  "success": false,
  "message": "Resource not found",
  "statusCode": 404
}

```

---

## 9. Testing & Quality Assurance

Run the full automated verification suite:
```bash
npm test

```

* **Verified Release Test Suite:** `55/55` tests passed across `11` suites covering all integration flows and schema/route contracts.
* **Suites:** `infra.test.js`, `auth.test.js`, `users.test.js`, `catalog.test.js`, `products.test.js`, `cart.test.js`, `wishlist.test.js`, `orders.test.js`, `payments.test.js`, `admin.test.js`, and `audit/contract-audit.test.js`.
* **Contract Audit Suite (tests/audit/):** `contract-audit.test.js` (verifies zero undocumented Mongoose models/fields and zero Express vs. `docs/openapi.json` route mismatches)
---

## 10. Engineering Collaboration & Release Flow

* **Modular Track Ownership:** Work is divided across 11 tracks so each module has clear domain responsibility.
* **Feature Branches & PRs:** Changes are developed on `feature/track-*` branches and reviewed via Pull Requests.
* **Centralized Integration (`develop`):** All 11 feature tracks were integrated into `develop`, hardened across modules, and verified with `npm test` (`49/49` passing).
* **Release Promotion (`develop` -> `staging` -> `main`):** Verified changes on `develop` are promoted sequentially through `staging` to `main` for production release and deployment.

---

## 11. Contributors & Track Ownership

| Track | Module Scope | Branch | Contributor | Role & Key Deliverables |
| --- | --- | --- | --- | --- |
| **Track 01** | Core Infra (`index.js`, `server.js`, `config/db.js`, `vercel.json`), Error & Validation Middlewares, OpenAPI/Swagger & Integration | `feature/track-01-infra` / `develop` | **Eng. Ahmed Ibrahim Mossa** | **Team Lead & Integration Architect** — Express pipeline, Vercel config, DB lifecycle, centralized error/validation middlewares, `docs/openapi.json`, `/api-docs` & `/openapi.json`, PR reviews & release coordination |
| **Track 02** | Authentication, OTP & JWT | `feature/track-02-auth` | **Eng. Ahmed Samir** | **Track Owner** — `OTP` TTL/HMAC-SHA256 model, registration/login/logout, forgot/reset & authenticated change-password OTP flows, `auth.middleware.js` & `role.middleware.js` |
| **Track 03** | User Profile, Address Book & Users Management | `feature/track-03-profile` | **Eng. Ahmed Ibrahim Mossa** | **Track Owner** — User profile CRUD, shipping address book with `isDefault` normalization & Joi validation, and `/users` management endpoints |
| **Track 04** | Media Upload, Categories, SubCategories & Brands | `feature/track-04-media` | **Eng. Mohamed Abosamra** | **Track Owner** — Cloudinary config & streaming helpers, Multer + `file-type`/`sharp` validation, `Category`, `SubCategory`, `Brand` models & CRUD with `409` guards & orphan cleanup |
| **Track 05** | Products CRUD, Search & Reviews | `feature/track-05-products` | **Eng. Amani Ibrahim** | **Track Owner** — `Product` & `Review` schemas, `ApiFeatures` filtering/search/pagination, product CRUD with `slug` sync & image management, nested reviews & rating recalculation |
| **Track 06** | Shopping Cart & Coupons | `feature/track-06-cart` | **Eng. Rahma Shoaib** | **Track Owner** — `Cart` schema with virtual totals, stock reservation/restoration, coupon validation/revalidation (`SAVE10`, `SAVE20`, `SAVE50`, `SAVE80`, `OFF50`), and standalone fallback |
| **Track 07** | Wishlist Management | `feature/track-07-wishlist` | **Eng. Batoul Ahmed** | **Track Owner** — `Wishlist` schema with auto-populated products, `/wishlists` endpoints, duplicate (`400`) and active-product (`404`) guards |
| **Track 08** | Orders & Status Transitions | `feature/track-08-orders` | **Eng. Omar Abo El Magd** | **Track Owner** — `Order` schema with `AllowedStatusTransitions` & price/timestamp hooks, checkout order creation, customer cancellation with stock restoration, and admin status updates |
| **Track 09** | Stripe Payments & Webhooks | `feature/track-09-payments` | **Eng. Deema Sameh** | **Track Owner** — `PaymentLog` schema, `PaymentIntent` creation/reuse/cancellation, raw-body webhook signature verification, and atomic event-ID idempotency |
| **Track 10** | Admin Dashboard & Oversight | `feature/track-10-admin` | **Eng. Eithar Ahmed** | **Track Owner** — `GET /admin/dashboard` aggregation pipelines, paginated user/order/cart/wishlist endpoints with `role` & `from`/`to` filters, and self-action guards |
| **Track 11** | QA Testing Docs & Automated Verification Suite | `feature/track-11-testing` / `develop` | **Eng. Ahmed Ibrahim Mossa** & **Eng. Amani Ibrahim** | **Eng. Ahmed Ibrahim Mossa:** Automated Jest & Supertest integration and contract audit suite (`tests/`) across per-track suites (`auth.test.js`, `users.test.js`, `catalog.test.js`, `products.test.js`, `cart.test.js`, `wishlist.test.js`, `orders.test.js`, `payments.test.js`, `admin.test.js`) and `tests/audit/contract-audit.test.js` aligned with `docs/openapi.json` and project schemas (`10` suites, `49/49` passing tests). **Eng. Amani Ibrahim:** QA & API/Integration testing reference documentation (`docs/README.md`, `docs/API-Testing.md`, `docs/Integration-Testing.md`). |

---

## 12. Documentation Index

* [Project Architecture & Technical Guide](./docs/PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md)
* [Team Workflow & Governance](./docs/TEAM_WORKFLOW_AND_GOVERNANCE.md)
* [Testing & Quality Assurance Documentation Index](./docs/README.md)
* [API Testing Guide](./docs/API-Testing.md)
* [Integration Testing Guide](./docs/Integration-Testing.md)
* [OpenAPI / Swagger Specification](./docs/openapi.json) — Interactive API specification (`GET /api-docs` & `GET /openapi.json`)


### Program Context & Technical Mentorship
This project was architected, tested, and delivered by **Core Team 6** within the **Full-Stack Web Development Training Program** at **[SEF Academy](https://seflearn.com/)** ([Facebook](https://www.facebook.com/p/SEF-Academy-100088343374799/)).

We sincerely appreciate the leadership, technical guidance, and ongoing follow-up throughout the course and project milestones:
- **Islam Mohamed Abdelaziz** — Founder & CEO (Cairo, Egypt)
- **Mohamed Ayman Awara** [@Mohamed-A-Awara](https://github.com/Mohamed-A-Awara) — Full-Stack Developer & Technical Support (Sohag, Egypt)
- **Marwan Ibrahim Marwan** — Full-Stack Developer & Technical Support (Cairo, Egypt)

---
