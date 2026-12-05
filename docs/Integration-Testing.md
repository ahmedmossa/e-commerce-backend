# Integration Testing Report — Track 11

**Project:** E-Commerce Backend (Core Team 6)  
**Branch:** `feature/track-11-testing`  
**Target Base Branch:** `develop`  
**Environment:** `http://localhost:5000` • Node.js / Express • MongoDB (`127.0.0.1:27017`)

## 1. Integration Scenarios

### Scenario 1: Server Startup, Database Connectivity & Core Middleware Integration
- **Integrated Parts:** Express app entry point, MongoDB local connection (`127.0.0.1:27017`), health check route, and global 404 error handler.
- **Steps Executed:**
  1. Start local Node server (`node server.js` / `npm run dev`) with MongoDB running on `127.0.0.1:27017`.
  2. Send `GET /`, `GET /health`, and `GET /not-a-real-route`.
- **Actual Result:** `/` returned `200 OK`, `/health` returned `200 OK` (`status: "ok"`), and `/not-a-real-route` returned `404 Not Found`.
- **Status:** `Passed`
- **Issues / Notes:** Port `5000` occasionally encountered `EADDRINUSE` when a previous `node.exe` process remained running; stopping leftover `node` processes resolved the conflict.

### Scenario 2: Registration OTP Staging → Verification → User Persistence Integration
- **Integrated Parts:** Auth router, OTP generation/hashing, email/dev-mock mailer (`utils/sendEmail.js`), MongoDB `otps` staging collection, and `users` collection persistence.
- **Steps Executed:**
  1. Submit registration request to send OTP and verify pending record in MongoDB `otps` (`purpose: "register"`, hashed `otp`, `expiresAt`, `userData`).
  2. Submit OTP verification request against `/auth/verify-otp` and inspect created record in MongoDB `users`.
- **Actual Result:** OTP was staged in `otps` (`201 Created` on send-otp) and verification created the user in `users` with `isVerified: true` and a `bcrypt`-hashed password.
- **Status:** `Passed`
- **Issues / Notes:** Calling `/auth/auth/register/verify-otp` returned `404 Not Found` due to route path mismatch; using `/auth/verify-otp` succeeded. Missing `OTP_SECRET` (`500`), rate limiting (`429`), and non-App-Password SMTP auth (`535 BadCredentials`) were also encountered during setup before local configuration.

### Scenario 3: `index.js` Feature Route Mounting & Products Module Integration (`feature/track-05-products`)
- **Integrated Parts:** `index.js` (`4. Feature Routes Mounting`), `routes/product.routes.js`, `validations/product.validation.js`, `controllers/product.controller.js`, and `./review.routes.js`.
- **Steps Executed:**
  1. Inspected `routes/` directory (11 route files present) and `index.js` mounting configuration.
  2. Sent `GET /api/v1/products` and `GET /api/v1/products/invalid-id`.
- **Actual Result:** Both requests returned `404 Not Found` (`Can't find this route`)






@'
# Integration Testing Report — Track 11

**Project:** E-Commerce Backend (Core Team 6)  
**Branch:** `feature/track-11-testing`  
**Target Base Branch:** `develop`  
**Environment:** `http://localhost:5000` • Node.js / Express • MongoDB (`127.0.0.1:27017`)

## 1. Integration Scenarios

### Scenario 1: Server Startup, Database Connectivity & Core Middleware Integration
- **Integrated Parts:** Express app entry point, MongoDB local connection (`127.0.0.1:27017`), health check route, and global 404 error handler.
- **Steps Executed:**
  1. Start local Node server (`node server.js` / `npm run dev`) with MongoDB running on `127.0.0.1:27017`.
  2. Send `GET /`, `GET /health`, and `GET /not-a-real-route`.
- **Actual Result:** `/` returned `200 OK`, `/health` returned `200 OK` (`status: "ok"`), and `/not-a-real-route` returned `404 Not Found`.
- **Status:** `Passed`
- **Issues / Notes:** Port `5000` occasionally encountered `EADDRINUSE` when a previous `node.exe` process remained running; stopping leftover `node` processes resolved the conflict.

### Scenario 2: Registration OTP Staging -> Verification -> User Persistence Integration
- **Integrated Parts:** Auth router, OTP generation/hashing, email/dev-mock mailer (`utils/sendEmail.js`), MongoDB `otps` staging collection, and `users` collection persistence.
- **Steps Executed:**
  1. Submit registration request to send OTP and verify pending record in MongoDB `otps` (`purpose: "register"`, hashed `otp`, `expiresAt`, `userData`).
  2. Submit OTP verification request against `/auth/verify-otp` and inspect created record in MongoDB `users`.
- **Actual Result:** OTP was staged in `otps` (`201 Created` on send-otp) and verification created the user in `users` with `isVerified: true` and a `bcrypt`-hashed password.
- **Status:** `Passed`
- **Issues / Notes:** Calling `/auth/auth/register/verify-otp` returned `404 Not Found` due to route path mismatch; using `/auth/verify-otp` succeeded. Missing `OTP_SECRET` (`500`), rate limiting (`429`), and non-App-Password SMTP auth (`535 BadCredentials`) were also encountered during setup before local configuration.

### Scenario 3: `index.js` Feature Route Mounting & Products Module Integration (`feature/track-05-products`)
- **Integrated Parts:** `index.js` (`4. Feature Routes Mounting`), `routes/product.routes.js`, `validations/product.validation.js`, `controllers/product.controller.js`, and `./review.routes.js`.
- **Steps Executed:**
  1. Inspected `routes/` directory (11 route files present) and `index.js` mounting configuration.
  2. Sent `GET /api/v1/products` and `GET /api/v1/products/invalid-id`.
- **Actual Result:** Both requests returned `404 Not Found` (`Can't find this route`) instead of reaching `getProductValidator` (`400`).
- **Status:** `Failed`
- **Issues / Notes:**
  - Feature route imports and `app.use(...)` mounts under `4. Feature Routes Mounting` in `index.js` were commented out (`//`).
  - The commented `productRoutes` mount used `/products` rather than `/api/v1/products`.
  - `routes/product.routes.js` imports `./review.routes.js`, which was not yet merged in the tested state.
  - Later endpoint checks (`TEST 7` and `TEST 8`) returned `Connection refused` while the local server was stopped.

### Scenario 4: End-to-End Cross-Track Flows (Auth -> Catalog/Products -> Cart -> Orders -> Payment)
- **Integrated Parts:** Auth, Users, Categories, Brands, Products, Reviews, Cart, Wishlist, Orders, and Payment modules.
- **Steps Executed:** Not executed end-to-end yet.
- **Actual Result:** Pending full route mounting and module integration in `develop`.
- **Status:** `Not Tested`
- **Issues / Notes:** Blocked/pending until feature routers are mounted cleanly in `index.js` and dependent track branches are merged.
