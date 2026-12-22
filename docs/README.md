# Testing & Quality Assurance Documentation Index (`docs/`)

> **Core Team 6 — E-Commerce Backend API (`ecommerce-api`)**  
> Documentation index for API and integration testing guides aligned with the Express routes mounted in `index.js` and the application's domain workflows.

---

## Documentation Scope

The testing documentation in this directory covers functional verification guidelines across the core API modules:

- **Health & Service Status:** Root (`/`) and health check (`/health`) endpoints.
- **Authentication & Security:** OTP registration/verification, login/logout session lifecycle, `/auth/me`, password reset/change flows, and rate limiting.
- **Users & Addresses:** Profile management, shipping address book operations, and administrative user controls.
- **Catalog & Products:** Category and brand CRUD, duplicate-name conflict checks, product search and CRUD, slug synchronization, and review rating recalculation.
- **Cart & Wishlist:** Cart item and coupon operations, stock consistency rules, and wishlist management.
- **Orders, Payments & Admin:** Order lifecycle and cancellation, Stripe `PaymentIntent` and webhook verification (`PaymentLog`), and admin resource oversight.

---

## Documents in This Set

- [API Testing Guide](./API-Testing.md) — Mounted routes, access guard levels, request/response conventions, and expected HTTP status behavior.
- [Integration Testing Guide](./Integration-Testing.md) — Cross-module integration scenarios, test database isolation, and QA alignment notes.
- [Project Architecture & Technical Guide](./PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md) — Overarching system architecture, infrastructure setup, and automated verification suite documentation.