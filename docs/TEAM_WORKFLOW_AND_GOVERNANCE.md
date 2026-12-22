
---

# Core Team 6 — Organizational Governance, Engineering Culture & Release Workflow

> **Document Type:** Team Governance & Engineering Operations
> **Project:** Core Team 6 — E-Commerce Backend API (`ecommerce-api`)
> **Team Size:** 9 Active Engineers
> **Workstream Structure:** 11 Specialized Tracks
> **Document Status:** Project Governance Record
> **Last Updated:** 2026-12-22


<div align="center">

| `11` | `55 / 55` | `11` | `10` | `11` |
| :---: | :---: | :---: | :---: | :---: |
| **Engineering Tracks** | **Passing Tests (Verified)** | **Test Suites** | **Mounted API Domains** | **Mongoose Models** |

</div>


An organizational and operational record documenting how **9 active backend engineers** collaborated across **11 specialized engineering tracks** to build, integrate, test, and stabilize a unified backend API. It captures the team's ownership structure, engineering standards, technical coordination, individual contributions, recurring communication cadence, and controlled release workflow.

> **رسالة قيادية وتنظيمية للفريق:** يوثّق هذا الدليل فلسفة العمل الجماعي داخل **Core Team 6**، وكيف تعاون **9 مهندسين نشطين** عبر **11 مسارًا هندسيًا (`Tracks 01–11`)** لبناء وتكامل واختبار منظومة Backend API موحدة. كما يسجل توزيع المسؤوليات، والضوابط الفنية والتنظيمية، وآليات التنسيق والمتابعة، وإسهامات الأعضاء، ونظام الاجتماعات والتقارير، وضوابط إدارة الفروع ومراحل إصدار المشروع.

---

## Table of Contents

* [1. Vision & Philosophy of the 11-Track Workstream Structure](#1-vision--philosophy-of-the-11-track-workstream-structure)
* [2. Team Structure & Ownership](#2-team-structure-active-roster--ownership-reassignment)
* [3. Technical & Operational Guardrails](#3-technical--operational-guardrails-established-for-the-team)
* [4. Member Contributions & Engineering Impact](#4-member-contributions-innovations--engineering-impact)
* [5. Meeting Cadence & Decision Governance](#5-meeting-cadence-progress-reports-minutes--decision-governance)
* [6. Git Branching & Release Promotion](#6-git-branching-strategy--staged-release-promotion)
* [7. PR Review & Repository Hygiene](#7-pull-request-review-standards-repository-hygiene--tri-document-alignment)

---


## 1. Vision & Philosophy of the 11-Track Workstream Structure

Rather than building a monolithic codebase with overlapping edits across all contributors simultaneously, the project was structured around **11 specialized engineering tracks (`Tracks 01–11`)** managed by **9 active engineers**:

1. **Clear Domain Boundaries:** Separating engineering workstreams—infrastructure, authentication/OTP, user profiles/addresses, media/catalog, products/reviews, cart/coupons, wishlist, orders, Stripe payments, admin analytics, and QA/testing—into focused workstreams (`feature/track-*`) gave each area clear ownership.
2. **Parallel Development with Reduced Integration Conflicts:** Dividing responsibilities across specialized tracks enabled parallel work while reducing overlapping changes and integration conflicts. Shared contracts and engineering conventions supported consistent cross-track integration.
3. **Resilient Continuity:** Modular track boundaries enabled the team to absorb a change in track availability and reassign **Track 03** cleanly without restructuring the codebase.
4. **End-to-End Accountability:** Shared expectations around error handling, input validation, role/ownership checks, and automated verification supported orderly integration onto `develop`.

---

## 2. Team Structure, Active Roster & Ownership Reassignment

**Core Team 6** comprises **9 active engineers** covering **11 engineering tracks**, with specific tracks having shared or multi-part scopes. In the table below, `Feature Branch` reflects the primary branch associated with the track:

| Track | Domain / Scope | Feature Branch | Primary Owner | Ownership & Deliverables |
| --- | --- | --- | --- | --- |
| **Track 01** | Core Infrastructure, DB, Serverless Deployment, Error/Validation Middlewares, OpenAPI/Swagger & Release/Test Coordination | `feature/track-01-infra` | **Eng. Ahmed Ibrahim Mossa** | **Team Lead & Integration Architect** — Express pipeline (`server.js` / `index.js`), Vercel config (`vercel.json`), MongoDB connection & graceful shutdown (`config/db.js`), `errorMiddleware`, `validator.middleware`, `ApiError`, `asyncHandler`, `.env.example`, OpenAPI/Swagger (`/openapi.json`, `/api-docs`), automated tests (`tests/`), PR reviews, `develop` stabilization & release coordination |
| **Track 02** | Authentication Business Flows, OTP Security & Auth/Role Middlewares | `feature/track-02-auth` | **Eng. Ahmed Samir** | **Track Owner** — Registration/verification OTP flows (`OTP` TTL model & HMAC-SHA256 OTP hashing), JWT login/logout, password recovery & authenticated password change via OTP with session revocation (`tokens = []`), `auth.middleware.js` (`Auth` / `protect` / `allowedTo`), and `role.middleware.js` (`adminOnly`) |
| **Track 03** | User Profile, Shipping Address Book & User CRUD | `feature/track-03-profile` | **Eng. Ahmed Ibrahim Mossa** | **Track Owner** — User profile management, extended shipping address book, address validation, `isDefault` normalization, and `/users` management endpoints |
| **Track 04** | Media Upload (`Cloudinary`), Image Validation, Categories & Brands | `feature/track-04-media` | **Eng. Mohamed Abosamra** | **Track Owner** — Cloudinary config & stream upload helpers (`config/cloudinary.js`, `utils/cloudinaryUpload.js`), Multer + `file-type`/`sharp` image validation middleware (`middlewares/upload.middleware.js`), catalog taxonomy models (`Category`, `Brand`), and CRUD controllers/routes with `409` duplicate guards & Cloudinary orphan cleanup |
| **Track 05** | Products CRUD, Search & Filtering (`ApiFeatures`), Image Cleanup & Product Reviews | `feature/track-05-products` | **Eng. Amani Ibrahim** | **Track Owner** — Product & Review models (`Product`, `Review`), `product.validation.js` & `ApiFeatures` filtering/search/pagination, product CRUD with `slug` sync & Cloudinary image management, and nested product reviews with ownership/admin guards & rating recalculation |
| **Track 06** | Shopping Cart & Coupons | `feature/track-06-cart` | **Eng. Rahma Shoaib** | **Track Owner** — `Cart` schema (`items`, `coupon` sub-document, virtuals `subtotal`/`discountAmount`/`total`/`itemCount`), `cart.validation.js` & `coupon.validation.js`, cart CRUD & coupon endpoints (`GET /carts`, `POST/PATCH /carts/items`, `DELETE /carts/items/:productId`, `POST/DELETE /carts/coupon`, `DELETE /carts/clear`) with atomic/standalone stock adjustments and coupon revalidation |
| **Track 07** | Wishlist Management | `feature/track-07-wishlist` | **Eng. Batoul Ahmed** | **Track Owner** — `Wishlist.model.js` (unique `user`, `products` array, `pre(/^find/)` product population), `wishlist.controller.js`, and `wishlist.routes.js` (`GET /wishlists/my`, `POST /wishlists/add/:productId`, `DELETE /wishlists/remove/:productId`, `DELETE /wishlists/clear`) with duplicate (`400`) and active/existence (`404`) guards |
| **Track 08** | Orders Lifecycle & Status Transitions | `feature/track-08-orders` | **Eng. Omar Abo El Magd** | **Track Owner** — `Order.model.js` (`OrderStatuses`, `PaymentMethods`, `PaymentStatuses`, `AllowedStatusTransitions`, price/timestamp/transition hooks), `order.validation.js`, `order.controller.js`, and `order.routes.js` (`POST /orders`, `GET /orders/my`, `GET /orders/my/:id`, `PATCH /orders/my/:id/cancel`, `GET /orders/admin`, `GET /orders/admin/:id`, `PATCH /orders/admin/:id/status`) with stock restoration and standalone fallback |
| **Track 09** | Stripe Payments & Webhooks | `feature/track-09-payments` | **Eng. Deema Sameh** | **Track Owner** — `paymentLog.model.js` (`stripeEventId`, `processedStripeEventIds`, `rawResponse`), `config/stripe.js`, `payment.routes.js` (`express.raw` webhook + `protect` checkout), and `payment.controller.js` (`createPaymentIntent` with reuse/cancellation/replacement and `handleStripeWebhook` with signature verification and atomic event-ID idempotency) |
| **Track 10** | Admin Dashboard & Oversight | `feature/track-10-admin` | **Eng. Eithar Ahmed** | **Track Owner** — `admin.controller.js`, `admin.routes.js`, and `admin.validation.js` covering `GET /admin/dashboard` aggregations, paginated user/order/cart/wishlist oversight (`GET /admin/users`, `GET /admin/users/:id`, `PATCH /admin/users/:id`, `DELETE /admin/users/:id`, `GET /admin/orders`, `GET /admin/orders/:id`, `PATCH /admin/orders/:id/status`, `DELETE /admin/orders/:id`, `GET /admin/carts`, `GET /admin/wishlists`), `role` and `from`/`to` date filters, and self-action guards |
| **Track 11** | QA Testing Documentation & Automated Verification Suite | `feature/track-11-testing` / `develop` | **Eng. Ahmed Ibrahim Mossa** & **Eng. Amani Ibrahim** | **Eng. Ahmed Ibrahim Mossa:** Automated Jest & Supertest integration and contract audit suite (`tests/`) across per-track suites (`auth.test.js`, `users.test.js`, `catalog.test.js`, `products.test.js`, `cart.test.js`, `wishlist.test.js`, `orders.test.js`, `payments.test.js`, `admin.test.js`) and `tests/audit/contract-audit.test.js` aligned with `docs/openapi.json` and project schemas (`10` suites, `49/49` passing tests). **Eng. Amani Ibrahim:** QA & API/Integration testing reference documentation (`docs/README.md`, `docs/API-Testing.md`, `docs/Integration-Testing.md`). |

### Ownership Reassignment Record

| Track | Previous Owner | Current Owner | Reason & Record |
| --- | --- | --- | --- |
| **Track 03** | Eng. Ziad Ahmed | **Eng. Ahmed Ibrahim Mossa** | Ownership reassigned following a change in track availability and team participation; execution and hardening carried out on `feature/track-03-profile` and integrated into `develop` |

---

## 3. Technical & Operational Guardrails Established for the Team

Throughout the project's development and integration phases, shared engineering guardrails were established to keep work consistent across all 9 engineers:

1. **Modular Layer Separation:** Organizing code across `models/`, `validations/`, `middlewares/`, `controllers/`, and `routes/` in an ES Modules (`"type": "module"`) Express application.
2. **Centralized Error Handling:** Using `asyncHandler` and `ApiError` with centralized error middleware so operational errors map to structured HTTP responses rather than unhandled rejections.
3. **Validation, Auth & Authorization Boundaries:** Applying validation (`Joi`, `express-validator`, or schema/controller checks as appropriate per route), maintaining authentication infrastructure and authorization middleware (`protect` / role guards) in Track 01 alongside account authentication flows in Track 02, enforcing role or ownership checks per endpoint, and hiding `password` by default (`select: false`).
4. **Secret Safety & Environment Hygiene:** Keeping `.env` and credentials out of Git while maintaining `.env.example` as the configuration reference.
5. **Pre-PR Branch Synchronization:** Before pushing changes or opening a Pull Request, engineers synchronize their feature branches with the latest `develop` state, review incoming shared-file updates (such as `server.js`, `index.js`, and `errorMiddleware.js`), resolve conflicts locally, and verify compatibility with the current integration baseline.
6. **Code Review & Contract Alignment:** Merging feature PRs into `develop` after code review, contract verification across modules, and conflict resolution.

---


## 4. Member Contributions, Innovations & Engineering Impact

Contributions are recorded according to the documented scope of each engineer's work, with enhancements, integration activities, and verification details included where supported by implementation evidence across **Core Team 6**:

* **Eng. Ahmed Ibrahim Mossa (Team Lead — Track 01, Track 03, Integration & Automated Tests):**
  - *Core Delivery:* Built core Express application setup (`server.js` / `index.js`), Vercel deployment configuration (`vercel.json`), DB connection reuse & graceful shutdown (`config/db.js`), error/validation/auth middlewares (`errorMiddleware.js`, `validator.middleware.js`), `ApiError`, `asyncHandler`, `.env.example`, and full Track 03 user profile, shipping address book (with `isDefault` normalization and Joi validation), and `/users` management endpoints following ownership reassignment.
  - Authored the complete OpenAPI 3.0 specification (`docs/openapi.json`) mapping baseline Academy contracts and cross-track enhancements, and implemented the interactive Swagger UI endpoints (`GET /api-docs` and `GET /openapi.json`) in `index.js`.
  - *Engineering Enhancements & Integration Contribution:* Coordinated PR reviews and `develop` integration, including standalone MongoDB fallback safeguards, order/stock consistency refinements, duplicate-key (`409`) and Cloudinary cleanup handling, product slug synchronization, and review-rating recalculation.
  - *Verification:* Implemented, separated per-track integration test files (`cart.test.js`, `wishlist.test.js`, `orders.test.js`, `payments.test.js`, `admin.test.js`), aligned contract audit with `docs/openapi.json` and project schemas, and ran the Jest + Supertest integration and contract-audit suite (`10` suites, `49/49` passing tests).

* **Eng. Ahmed Samir (Track 02 — Authentication Business Flows, OTP Security & Auth/Role Middlewares):**
  - *Core Delivery:* Implemented registration/verification OTP flows (`models/OTP.model.js` with TTL index & 3-attempt lock, `utils/generateOTP.js` with HMAC-SHA256 hashing), JWT login/logout session token handling, password recovery via OTP, authenticated password-change OTP workflows with full token revocation (`tokens = []`), and auth/role guards (`middlewares/auth.middleware.js`, `middlewares/role.middleware.js`).

* **Eng. Mohamed Abosamra (Track 04 — Media Upload & Catalog Taxonomy):**
  - *Core Delivery:* Implemented Cloudinary SDK configuration (`config/cloudinary.js`) and buffer-to-stream upload utility (`utils/cloudinaryUpload.js`), image upload and magic-byte content validation middleware (`middlewares/upload.middleware.js` using `multer`, `file-type`, and `sharp`), catalog taxonomy models (`Category`, `SubCategory`, `Brand`), and `/categories` & `/brands` CRUD controllers and routes with subcategory-existence checks, `409` duplicate-name handling, and automatic Cloudinary cleanup on failed creates, image replacements, and deletions.

* **Eng. Amani Ibrahim (Track 05 — Products & Reviews; Track 11 — QA Documentation):**
  - *Core Delivery:* Delivered `Product` and `Review` schemas, `product.validation.js`, `ApiFeatures` filtering/search/pagination integration, product CRUD (`GET /products`, `GET /products/search`, `GET /products/:id`, `POST /products`, `PUT /products/update/:id`, `DELETE /products/:id`) with `slug` synchronization and Cloudinary image upload/cleanup, nested product review endpoints with ownership/admin checks and rating recalculation, and authored the QA & API/Integration testing reference documentation (`docs/README.md`, `docs/API-Testing.md`, `docs/Integration-Testing.md`).

* **Eng. Rahma Shoaib (Track 06 — Shopping Cart & Coupons):**
  - *Core Delivery & Verification:* Implemented `Cart.model.js` (with `coupon` validation and virtual totals), `cart.validation.js` and `coupon.validation.js` (including unknown-field rejection and quantity/coupon checks), and `cart.controller.js` / `cart.routes.js` covering stock reservation/restoration on add/update/remove/clear, coupon application/removal/revalidation (`SAVE10`, `SAVE20`, `SAVE50`, `SAVE80`, `OFF50`), and standalone MongoDB fallback.

* **Eng. Batoul Ahmed (Track 07 — Wishlist Management):**
  - *Core Delivery:* Implemented `Wishlist.model.js` (with `pre(/^find/)` product population), `wishlist.controller.js`, and `wishlist.routes.js` covering `GET /wishlists/my`, `POST /wishlists/add/:productId`, `DELETE /wishlists/remove/:productId`, and `DELETE /wishlists/clear` with duplicate checks, active product checks, and populated responses.

* **Eng. Omar Abo El Magd (Track 08 — Orders Lifecycle):**
  - *Core Delivery:* Implemented `Order.model.js` (with `AllowedStatusTransitions` and price/timestamp validation hooks), `order.validation.js`, `order.controller.js` (`createOrder`, `getMyOrders`, `getMyOrderById`, `cancelOrder`, `adminGetOrders`, `adminGetOrderById`, `adminUpdateOrderStatus`), and `order.routes.js` with stock restoration on cancellation and standalone MongoDB fallback.

* **Eng. Deema Sameh (Track 09 — Stripe Payments & Webhooks):**
  - *Core Delivery:* Implemented `paymentLog.model.js`, `config/stripe.js`, `payment.routes.js`, and `payment.controller.js` covering server-authoritative `PaymentIntent` creation/reuse/cancellation, sanitized Stripe snapshots, raw-body webhook signature verification, and atomic idempotent event processing.

* **Eng. Eithar Ahmed (Track 10 — Admin Dashboard & Oversight):**
  - *Core Delivery:* Implemented `admin.controller.js`, `admin.routes.js`, and `admin.validation.js` covering dashboard aggregations (`GET /admin/dashboard`), paginated user/order/cart/wishlist endpoints with `role` and `from`/`to` filters, user role/delete guards, order status/note/delete management, and `express-validator` validation.

---


## 5. Meeting Cadence, Progress Reports, Minutes & Decision Governance

All schedules below use **Cairo Local Time** and reflect the active team cadence as of the last update (`2026-12-14`):

### 5.1 Progress Reports (3x Weekly)

* **Schedule:** **Sunday, Tuesday, and Thursday at 11:00 AM (Cairo Time)**.
* **Scope:** Engineers report completed deliverables, active branch/PR status, and blockers so integration issues are surfaced early.

### 5.2 Team Sync Meetings & Attendance / Apologies (2x Weekly)

* **Schedule:** **Saturday and Wednesday at 7:00 PM (Cairo Time)**.
* **Attendance & Apologies:** Attendance and advance apologies/excuses are recorded for each session so absences with prior notice are distinguished from unnotified absences and follow-up items are tracked fairly.
* **Meeting Minutes Format:** Minutes capture session date/time, attendees and apologies, technical and workflow decisions, and action items assigned to specific owners and tracks—tracked and verified through subsequent **Sunday, Tuesday, and Thursday** progress reports as well as PR reviews.

### 5.3 Decision & Change Tracking

* Significant architectural, workflow, and ownership changes are recorded with their rationale, responsible owner, affected tracks, and implementation status (linked to PRs or commits as decisions are formalized, without implying a separate decision-log repository where none exists).
* Changes affecting shared contracts, schemas, or release stability require review and coordination before integration.

---

## 6. Git Branching Strategy & Staged Release Promotion


```mermaid
flowchart LR
    Feat["feature/track-*"] -->|PR Review and Merge| Dev["develop - Integrated and Verified"]
    Dev -->|Promoted & Validated| Stage["staging - Pre-Release Verified"]
    Stage -->|Final Release Promotion| Main["main - Released & Production-Ready Baseline"]
```

* **Four-Tier Release Flow:** The team follows a four-stage branching model (`feature/track-*` -> `develop` -> `staging` -> `main`) separating feature implementation, integration hardening, staging verification, and final release delivery.

* **Current Integration & Release Status:** All 11 engineering tracks, dual local/Vercel deployment infrastructure (`vercel.json`, `server.js`, `config/db.js`), and testing documentation are integrated and verified with `npm test` (`11/11` suites, `55/55` passing tests) for staged promotion from `develop` to `staging` and then `main`.
---


## 7. PR Review Standards, Repository Hygiene & Tri-Document Alignment

* **Shared Branch Policies:** Direct pushes and force-pushes to shared branches (`develop`, `staging`, and `main`) are prohibited under the team workflow policy. All changes must go through the approved Pull Request and review workflow. Force-pushes on personal feature branches should also be avoided and, when genuinely necessary, coordinated with affected contributors before execution.

* **PR Review Checklist:** Before merging a Pull Request, reviewers verify:
    * Functional correctness against the track and contract scope.
    * Input validation, authentication (`protect`), and role/ownership authorization.
    * Error handling consistency (`asyncHandler`, `ApiError`, and centralized error mapping).
    * Cross-module compatibility with shared files (`index.js`, `server.js`, schemas).
    * Test coverage and execution (`npm test` / relevant suites).
    * Environment and secret safety (no `.env` or credentials).

* **Merge & History Hygiene:** Use **Merge commits** when preserving distinct feature PR milestones, or **Squash and merge** when condensing noisy or iterative PR commits into a single clean commit on the target branch.

* **Repository Hygiene:** Keep `.env`, local dumps, and untracked scratch files out of commits; verify a clean working tree and passing tests before promoting branches.

* **Documentation Ownership & Alignment:** Cross-document details (such as branch names, track owners, test counts, and route paths) must stay consistent across the project's documentation suite:
    * [README.md](../README.md) — Main project entry point covering overview, setup instructions, architecture summary, API entry points, and team introduction.
    * [PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md](./PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md) — Technical reference covering architecture, infrastructure, schemas, endpoints, security, and automated verification.
    * [TEAM_WORKFLOW_AND_GOVERNANCE.md](./TEAM_WORKFLOW_AND_GOVERNANCE.md) — Organizational reference covering team charter, track ownership, ownership reassignment, member contributions, meeting/reporting governance, Git workflow, and release management.
    * [OpenAPI 3.0 Specification](./openapi.json)
    * [Testing & Quality Assurance Documentation Index](./README.md) — Index linking [API Testing Guide](./API-Testing.md) and [Integration Testing Guide](./Integration-Testing.md).
---