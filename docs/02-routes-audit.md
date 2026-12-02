# 02 — Routes & Endpoints Integration Audit

[← Back to Index](./README.md) | [← Previous: Integration Tests](./integration-tests.md)

## 1. Purpose & Context
Following the initial integration tests and the `404` (`Can't find this route`) responses observed on `/api/v1/products/*` in Slide 5, this report documents the inspection of the `routes/` directory and feature route mounting in `index.js` on branch `feature/track-11-testing`.

## 2. Routes Folder Audit Summary
- **Command Executed:** `Get-ChildItem .\routes` in PowerShell
- **Discovered Route Files (11 Modules + `.gitkeep`):**
  - `admin.routes.js`
  - `auth.routes.js`
  - `brand.routes.js`
  - `cart.routes.js`
  - `category.routes.js`
  - `order.routes.js`
  - `payment.routes.js`
  - `product.routes.js`
  - `review.routes.js`
  - `user.routes.js`
  - `wishlist.routes.js`

## 3. Root Cause Findings in `index.js`
1. **Feature Routes Commented Out (`//`):** Under `4. Feature Routes Mounting` in `index.js`, route imports and `app.use(...)` mounts are commented out, so incoming requests do not reach feature routers, validators, or controllers.
2. **Prefix Mismatch on Products Route:** The commented mount for `productRoutes` uses `/products` instead of `/api/v1/products`, meaning uncommenting it as-is would still not match `/api/v1/products/*`.
3. **Local Server State During Later Checks:** Subsequent endpoint checks (`TEST 7` and `TEST 8`) returned `Connection refused` while the local server instance was stopped.

## 4. Routes Evidence Screenshots

### Slide 6 — Routes Directory Audit
![Routes Directory Audit](QA-Documentation/screenshots/routes-folder-audit.png)
> Listed the contents of the `routes/` directory via PowerShell (`Get-ChildItem .\routes`), confirming 11 feature route modules (`admin`, `auth`, `brand`, `cart`, `category`, `order`, `payment`, `product`, `review`, `user`, and `wishlist`) exist locally in the repository.

### Slide 7 — Root Cause Trace in `index.js` & Endpoint Check
![Root Cause Trace in index.js](QA-Documentation/screenshots/slide-6-routes-audit-connection-refused.png)
> Following Slide 5 and Slide 6, inspecting `index.js` confirms feature route imports and `app.use(...)` mounts (including `productRoutes` written with `/products` instead of `/api/v1/products`) are commented out (`//`) under `4. Feature Routes Mounting`, with subsequent checks (`TEST 7` and `TEST 8`) returning `Connection refused` while the local server was stopped.

---
[← Back to Index](./README.md) | [← Previous: Integration Tests](./integration-tests.md)