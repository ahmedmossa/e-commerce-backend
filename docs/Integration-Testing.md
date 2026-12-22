# Integration Testing Guide

> **Core Team 6 — E-Commerce Backend API (`ecommerce-api`)**  
> Guide covering integration test scope, test database isolation, cross-module verification scenarios, and alignment with the mounted Express routes in `index.js`.

---

## 1. Purpose & Scope

This document defines the scope and verification criteria for cross-module integration testing across the backend API, focusing on end-to-end request/response flows, authorization boundaries, and resulting database state changes across Mongoose models.

- **Application Entry Point:** Integration flows target the Express application exported from `index.js` and its mounted routers.
- **Scope Boundary:** This guide focuses on integration scenarios and data/state expectations. Endpoint-level specifications are documented in [API Testing Guide](./API-Testing.md), while overarching architecture and automated test execution details are documented in [Project Architecture & Technical Guide](./PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md).

---

## 2. Test Environment & Database Isolation

Integration verification relies on environment variables (such as `MONGO_URI` and `JWT_SECRET`) and requires strict separation between testing data and live records:

- **Dedicated Test Database:** Integration verification should target a dedicated test database (either a local MongoDB test database or an isolated Atlas test database) rather than production collections.
- **Data Cleanup & Isolation:** Test records created during integration verification (users, products, carts, orders, and payment logs) must be confined to the dedicated test database. Cleanup operations must only target test data and must never modify or delete existing application or production records.

---

## 3. Key Cross-Module Scenarios to Verify

When validating integrated workflows across modules, verify both HTTP status codes and resulting database state changes:

1. **Authentication & Session Lifecycle:** Registration OTP issuance and verification, login/logout token handling, protected profile access (`/auth/me`), and password reset/change flows.
2. **User Profile & Shipping Addresses:** Profile field updates, rejection of disallowed fields, address CRUD operations, and default address normalization.
3. **Catalog & Products:** Category and brand CRUD operations, duplicate-name conflict responses (`409`), product creation and updates, keyword search (`/products/search`), slug synchronization on name updates, and review rating recalculation.
4. **Cart, Wishlist, Orders, Payments & Admin:** Cart item and coupon operations, wishlist management, order creation and cancellation, Stripe `PaymentIntent` and webhook handling (`PaymentLog`), and admin oversight endpoints.
5. **Data Integrity & Failure Handling:** Stock consistency across cart/order/cancellation flows, duplicate operation protection, webhook event idempotency, and clean error responses on invalid inputs or unauthorized requests.

---

## 4. QA & Documentation Alignment Notes

- **Alignment with Mounted Routes:** Integration test documentation must reflect the actual mounted routes in `index.js` (`/auth`, `/users`, `/categories`, `/brands`, `/products`, `/carts`, `/wishlists`, `/orders`, `/payment`, and `/admin`) rather than unmounted files (such as `routes/subCategory.routes.js`) or assumed path prefixes.
- **Separation of Documentation & Execution:** Keep test documentation in `docs/` clear, accurate, and aligned with the actual codebase and verified behavior.

---

## Related Documentation

- [Testing & Quality Assurance Documentation Index](./README.md)
- [API Testing Guide](./API-Testing.md)
- [Project Architecture & Technical Guide](./PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md)