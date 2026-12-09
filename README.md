
---

# Core Team 6 — E-Commerce Backend API

> **Production-Oriented RESTful Backend Service** engineered with **Node.js**, **Express.js**, and **MongoDB (Mongoose)** across **11 specialized tracks** by **Core Team 6**.

| `11` | `41 / 41` | `7` | `10+` |
| :---: | :---: | :---: | :---: |
| **Engineering Tracks** | **Passing Tests (Verified)** | **Test Suites** | **Business Domains** |

---

## Table of Contents

* [1. Project Overview](#1-project-overview)
* [2. Key Engineering Highlights & Recent Hardening](#2-key-engineering-highlights--recent-hardening)
* [3. System Architecture & Checkout Flow](#3-system-architecture--checkout-flow)
* [4. Technology Stack](#4-technology-stack)
* [5. Repository Structure](#5-repository-structure)
* [6. Getting Started](#6-getting-started)
* [7. Environment Variables](#7-environment-variables)
* [8. API Domain Map, Schemas & Examples](#8-api-domain-map-schemas--examples)
* [9. Testing & Quality Assurance](#9-testing--quality-assurance)
* [10. Engineering Collaboration & Release Flow](#10-engineering-collaboration--release-flow)
* [11. Contributors & Track Ownership](#11-contributors--track-ownership)
* [12. Documentation Index](#12-documentation-index)

---

## 1. Project Overview

**Core Team 6 — E-Commerce Backend API** provides a modular backend foundation for online storefront and administrative operations across 11 tracks:

* **Authentication & Account Security:** Registration with email OTP staging, OTP verification, JWT authentication, logout handling, forgot/reset password via OTP, authenticated change-password via OTP, and `GET /auth/me`.
* **Profiles & Address Book:** Authenticated profile updates, extended shipping address persistence, and administrative user management.
* **Catalog, Media & Reviews:** Category, subcategory, and brand CRUD with Cloudinary media upload/cleanup; product CRUD, search, filtering, sorting, pagination, slug synchronization, and nested reviews with rating recalculation.
* **Cart, Coupons & Wishlist:** Cart item operations, stock deductions/restorations, coupon discounts, and user wishlists.
* **Orders, Payments & Admin Operations:** Order creation and cancellation with stock restoration, enforced order status transitions, Stripe `PaymentIntent` and webhook handling (`PaymentLog`), transactional emails, and admin endpoints/aggregations.

---

## 2. Key Engineering Highlights & Recent Hardening

### Architecture, Serverless Compatibility & Query Pipeline

* Layered **Routes -> Middleware -> Controllers -> Models** architecture with centralized error handling (`ApiError`, `asyncHandler`, and global error middleware).
* Dual local and Vercel Serverless readiness configured via `vercel.json`, `server.js` (`ensureDatabaseConnected` and graceful shutdown handling), and `config/db.js` (`connectDB` and `disconnectDB` with connection lifecycle listeners).
* Reusable `ApiFeatures` utility for filtering, sorting, field projection, keyword search, and pagination.

### Security & User Schema Hardening

* `password` configured with `select: false` on `User`, hashed with `bcryptjs`, verified via `comparePassword()`, and sanitized via `toJSON()`.
* Extended address fields persisted on `User.addresses` (`label`, `fullName`, `phone`, `country`, `city`, `street`, `address`, `postalCode`, `isDefault`) and refreshed `GET /auth/me` behavior.
* JWT and role-based access control (`customer` vs. `admin`) paired with request validation (`joi` / `express-validator`).

### Data Integrity & Standalone MongoDB Compatibility

* **Order Status vs. Payment Status:** Order fulfillment lifecycle (`status`: e.g. `pending`, `confirmed`, `processing`, `shipped`, `delivered`, `cancelled`, `returned`) is tracked separately from payment state (`paymentStatus`: e.g. `pending`, `paid` / `succeeded`, `failed`, `refunded`) according to model definitions.
* Order creation and cancellation enforce `AllowedStatusTransitions` and restore product stock on cancellation.
* Cart and order flows use MongoDB transactions when replica sets are available and fall back to non-transactional operations on standalone MongoDB instances during local development and testing. **Note:** Non-transactional standalone fallback does not provide full multi-document ACID atomicity across separate writes, so controllers validate stock/state upfront and apply compensating/rollback steps on failure or cancellation.
* Duplicate key errors return `409 Conflict` (e.g., category/brand name conflicts) and invalid ObjectIds return `400 Bad Request`.

### Product Slugs, Reviews & Payment Reliability

* Product `slug` generation and synchronization on name updates, plus review rating recalculation (`averageRating` and `numReviews`) when reviews are added or deleted.
* Stripe `PaymentIntent` creation separated from raw-body webhook handling, using `PaymentLog` and event tracking to prevent duplicate processing of repeated webhook deliveries.

---

## 3. System Architecture & Checkout Flow

### Layered System Architecture

```mermaid
flowchart LR
    Client["Client Apps<br/>(Storefront / Admin)"] --> Express["Express App (index.js / server.js)<br/>CORS · Morgan · Raw Webhook · Validation · Auth/Role"]
    Express --> Routes["Feature Routes<br/>(/auth, /users, /categories, /subcategories, /brands,<br/>/products, /carts, /wishlists, /orders, /payment, /admin)"]
    Routes --> Controllers["Controllers & Services<br/>(Business Logic & Error Handling)"]
    Controllers --> Models["Mongoose Models<br/>(User, Product, Order, Cart, Wishlist, OTP,<br/>Category, SubCategory, Brand, Review, PaymentLog)"]
    Models --> MongoDB[("MongoDB<br/>(Collections & Indexes)")]
    Controllers --> Stripe["Stripe API & Webhooks"]
    Controllers --> Cloudinary["Cloudinary Media"]
    Controllers --> SMTP["Nodemailer SMTP"]

```

### Order, Payment & Failure/Cancellation Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as Customer / Admin
    participant API as Express API
    participant DB as MongoDB
    participant S as Stripe

    U->>API: POST /orders (from cart or items)
    API->>DB: Validate stock & pricing, create Order (status: pending), adjust stock
    DB-->>API: Order persisted (201 Created)
    API-->>U: 201 Created (Order details)

    alt Stripe Payment Path
        U->>API: POST /payment/create-payment-intent (orderId)
        API->>S: Create PaymentIntent
        S-->>API: clientSecret & paymentIntentId
        API-->>U: PaymentIntent payload

        S->>API: POST /payment/webhook (raw body + signature)
        API->>DB: Verify signature & check idempotency (PaymentLog)
        alt Duplicate event
            DB-->>API: Skip duplicate side effect
            API-->>S: 200 OK
        else Payment succeeded
            DB-->>API: Mark paymentStatus paid/succeeded & log event
            API-->>S: 200 OK
        else Payment failed
            DB-->>API: Mark paymentStatus failed & log event (order stays pending/cancellable - stock restored if cancelled)
            API-->>S: 200 OK
        end
    end

    opt Order Cancellation
        U->>API: PATCH /orders/my/:id/cancel (or admin status update)
        API->>DB: Validate AllowedStatusTransitions & restore product stock
        DB-->>API: Order marked cancelled & stock restored
        API-->>U: 200 OK
    end

```

### Core Database Relationships

```mermaid
erDiagram
    USER ||--o| CART : "owns"
    USER ||--o| WISHLIST : "owns"
    USER ||--o{ ORDER : "places"
    USER ||--o{ REVIEW : "writes"
    CATEGORY ||--o{ SUBCATEGORY : "contains"
    CATEGORY ||--o{ PRODUCT : "classifies"
    SUBCATEGORY ||--o{ PRODUCT : "refines"
    BRAND ||--o{ PRODUCT : "brands"
    PRODUCT ||--o{ REVIEW : "receives"
    ORDER ||--o{ PAYMENTLOG : "records"

```

---

## 4. Technology Stack

| Layer | Technologies & Libraries |
| --- | --- |
| **Runtime & Web Framework** | Node.js (ES Modules), Express.js |
| **Database & ODM** | MongoDB, Mongoose |
| **Auth & Security** | `jsonwebtoken`, `bcryptjs`, `cors`, `morgan` |
| **Validation** | `joi`, `express-validator` |
| **Integrations** | Stripe, Cloudinary, `multer`, `nodemailer` |
| **Testing** | Jest (`--experimental-vm-modules`), Supertest |

---

## 5. Repository Structure

```text
ecommerce-api/
├── config/                  # DB connection, Cloudinary & Stripe setup
├── controllers/             # Domain controllers and request handlers
├── docs/                    # Architecture guide, testing guides & governance docs
│   ├── README.md            # Testing & QA documentation index
│   ├── API-Testing.md       # Mounted API routes & expected HTTP behavior
│   ├── Integration-Testing.md # Cross-module integration scenarios & isolation notes
│   ├── PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md
│   └── TEAM_WORKFLOW_AND_GOVERNANCE.md
├── middlewares/             # Auth, role, upload, validation & error middlewares
├── models/                  # Mongoose models, hooks, methods & virtuals
├── routes/                  # Modular Express route files
├── tests/                   # Integration and contract audit tests
│   ├── audit/               # Model and route contract audit
│   ├── helpers/             # Test DB & authenticated user helpers
│   ├── integration/         # End-to-end API test suites
│   └── setup.js             # Test lifecycle setup
├── utils/                   # ApiError, asyncHandler, ApiFeatures, JWT, OTP, mail & media utils
├── validations/             # Request validation schemas
├── index.js                 # Express middleware pipeline and route mounting
├── server.js                # Entry point, DB guard & server startup
├── vercel.json              # Vercel deployment configuration
├── jest.config.js           # Jest test runner configuration
├── .env.example             # Sample environment configuration
└── package.json             # Project dependencies and npm scripts

```

---

## 6. Getting Started

### Prerequisites

* **Node.js** `v18+` (ES Modules)
* **MongoDB** local standalone instance (`127.0.0.1:27017`) or MongoDB Atlas connection string

### Setup & Run Commands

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

Check `package.json` for exact scripts in your checkout, and run:

```bash
# Development server
npm run dev

# Start server
npm start

# Run automated test suite
npm test

```
## Live Production Deployment

- **Production Base URL:** [https://e-commerce-backend-bay-xi.vercel.app](https://e-commerce-backend-bay-xi.vercel.app)
- **Health Check Endpoint:** [https://e-commerce-backend-bay-xi.vercel.app/health](https://e-commerce-backend-bay-xi.vercel.app/health)
- **Hosting Platform:** Vercel (Serverless Express Entry)
- **Database:** MongoDB Atlas (Production Cluster)

- **Interactive API Docs (Swagger UI):** [https://e-commerce-backend-bay-xi.vercel.app/api-docs](https://e-commerce-backend-bay-xi.vercel.app/api-docs)
- **OpenAPI 3.0 Specification:** [https://e-commerce-backend-bay-xi.vercel.app/openapi.json](https://e-commerce-backend-bay-xi.vercel.app/openapi.json) (`docs/openapi.json` — authored by **Eng. Ahmed Ibrahim Mossa**)


### Quick Verification

```bash
curl [https://e-commerce-backend-bay-xi.vercel.app/health](https://e-commerce-backend-bay-xi.vercel.app/health)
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

---

## 8. API Domain Map, Schemas & Examples

### Core Models

`User`, `Product`, `Order`, `Cart`, `Wishlist`, `OTP`, `Category`, `SubCategory`, `Brand`, `Review`, and `PaymentLog`.

### Endpoint Domains

| Domain | Base Path | Access | Key Endpoints & Capabilities |
| --- | --- | --- | --- |
| **Health & Root** | `/`, `/health` | `Public` | Root status, health check, `404` and centralized error responses |
| **Authentication** | `/auth` | `Public` / `Authenticated` | `POST /register/send-otp`, `POST /verify-otp`, `POST /login`, `POST /logout`, `POST /forgot-password/send-otp`, `POST /forgot-password/verify-otp`, `POST /change-password/send-otp`, `PATCH /change-password/verify-otp`, `GET /me` |
| **Users & Addresses** | `/users` | `Authenticated` / `Admin Only` | `GET /profile`, `PATCH /profile`, `POST/GET/PATCH/DELETE /addresses`, admin user endpoints (`/add`, `/all`, `/:id`) |
| **Catalog & Brands** | `/categories`, `/brands` *(SubCategory module in codebase)* | `Public` / `Admin Only` | Category & Brand CRUD, Cloudinary media upload/cleanup, and duplicate name (`409`) protection |
| **Products & Reviews** | `/products`, `/reviews` | `Public` / `Authenticated` / `Admin Only` | `GET /`, `GET /search`, `GET /:id`, admin `POST /`, `PUT /update/:id`, `DELETE /:id`, nested `/:productId/reviews`, and `PATCH/DELETE /reviews/:rid` |
| **Cart** | `/carts` | `Authenticated` | `GET /`, `POST /items`, `PATCH /items`, `DELETE /items/:productId`, `POST/DELETE /coupon`, `DELETE /clear` |
| **Wishlist** | `/wishlists` | `Authenticated` | `GET /my`, `POST /add/:productId`, `DELETE /remove/:productId`, `DELETE /clear` |
| **Orders** | `/orders` | `Authenticated` / `Admin Only` | `POST /`, `GET /my`, `GET /my/:id`, `PATCH /my/:id/cancel`, admin `GET /admin`, `GET /admin/:id`, `PATCH /admin/:id/status` |
| **Payments** | `/payment` | `Authenticated` / `Webhook (Stripe)` | `POST /create-payment-intent`, `POST /webhook` |
| **Admin** | `/admin` | `Admin Only` | `GET /dashboard`, `GET /users`, `GET /orders`, `GET /carts`, `GET /wishlists` |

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

Run the automated test suite with:

```bash
npm test

```

- **Verified Release Test Suite:** `41/41` tests passed across `7` suites (`commit 7abf788`, `2026-12-09`) covering all integration flows and schema/route contracts.
* **Suites:** `auth.test.js`, `users.test.js`, `catalog.test.js`, `products.test.js`, `cart-wishlist.test.js`, `orders-payments-admin.test.js`, and `contract-audit.test.js`.

---

## 10. Engineering Collaboration & Release Flow

* **Modular Track Ownership:** Work is divided across 11 tracks so each module has clear domain responsibility.
* **Feature Branches & PRs:** Changes are developed on `feature/*` branches and reviewed via Pull Requests.
* **Centralized Integration (`develop`):** All 11 feature tracks were integrated into `develop`, hardened across modules, and verified with `npm test` (`41/41` passing).
* **Completed Release Promotion (`develop` -> `staging` -> `main`):** Verified changes on develop are promoted through `staging` to `main` for release and deployment.
---

## 11. Contributors & Track Ownership

| Track | Module Scope | Branch | Contributor | Role |
| --- | --- | --- | --- | --- |
| **Track 01** | Core Infra, DB, Middlewares, `ApiFeatures` & Integration | `feature/track-01-infra` / `develop` | **Ahmed Ibrahim Mossa** | Team Lead & Integration |
| **Track 02** | Authentication, OTP & JWT | `feature/track-02-auth` | **Ahmed Samir** | Track Owner |
| **Track 03** | User Profile & Addresses | `feature/track-03-profile` | **Ahmed Ibrahim Mossa** | Track Owner |
| **Track 04** | Media Upload, Categories, SubCategories & Brands | `feature/track-04-media` | **Mohamed Abosamra** | Track Owner |
| **Track 05** | Products CRUD, Search & Reviews | `feature/track-05-products` | **Amani Ibrahim** | Track Owner |
| **Track 06** | Shopping Cart & Coupons | `feature/track-06-cart` | **Rahma Shoaib** | Track Owner |
| **Track 07** | Wishlist | `feature/track-07-wishlist` | **Batoul Ahmed** | Track Owner |
| **Track 08** | Orders & Status Transitions | `feature/track-08-orders` | **Omar Abo El Magd** | Track Owner |
| **Track 09** | Stripe Payments & Webhooks | `feature/track-09-payments` | **Deema Sameh** | Track Owner |
| **Track 10** | Admin Dashboard & Controls | `feature/track-10-admin` | **Eithar Ahmed** | Track Owner |
| **Track 11** | QA Audit Notes & Automated Test Suite | `feature/track-11-testing` / `tests/` | **Amani Ibrahim** & **Ahmed Ibrahim Mossa** | QA Reports & Automated Tests |

---

## 12. Documentation Index

* [Project Architecture & Technical Guide](./docs/PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md)
* [Team Workflow & Governance](./docs/TEAM_WORKFLOW_AND_GOVERNANCE.md)
* [Testing & Quality Assurance Documentation Index](./docs/README.md)
* [API Testing Guide](./docs/API-Testing.md)
* [Integration Testing Guide](./docs/Integration-Testing.md)
* [OpenAPI / Swagger Specification](./docs/openapi.json) — Interactive API specification (`GET /api-docs` & `GET /openapi.json`)
---
