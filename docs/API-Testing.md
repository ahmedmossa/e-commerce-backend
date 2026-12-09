# API Testing Guide

> **Core Team 6 — E-Commerce Backend API (`ecommerce-api`)**  
> Endpoint testing reference aligned with the Express routes mounted in `index.js`, access guards, request/response conventions, and expected HTTP behavior.

---

## 1. Base URL, Headers & Response Conventions

- **Base URL (Local / Development):** `http://localhost:5000` (routers are mounted directly at root paths in `index.js`, without a `/api` or `/api/v1` prefix).
- **Request Headers:**
  - `Content-Type: application/json` for standard JSON payloads.
  - `Content-Type: multipart/form-data` for endpoints accepting file/image uploads via `multer` / Cloudinary (allow the HTTP client to generate the multipart `boundary` automatically).
  - `Authorization: Bearer <JWT_TOKEN>` for authenticated routes.
  - `Stripe-Signature: <SIGNATURE>` sent by Stripe on `POST /payment/webhook` (parsed via `express.raw({ type: 'application/json' })` prior to `express.json()`; this is a webhook source signature check rather than a user authorization header).
- **Access Guard Levels:**
  - `Public`: Accessible without authentication.
  - `Authenticated`: Requires a valid JWT session (`protect` middleware).
  - `Admin Only`: Requires authentication plus `admin` role authorization.
  - `Owner / Admin`: Requires resource ownership or `admin` privilege where applicable.
- **Response Format:**
  - Many endpoints return `{ "success": true, ... }`, while exact response payloads may vary across individual controllers.
  - Operational errors are normalized via `ApiError` and `errorMiddleware` (`400`, `401`, `403`, `404`, `409`, `429`, `500`).

---

## 2. Mounted Endpoints & Expected Behavior

> **Scope Note:** This reference documents mounted API routes and expected HTTP behavior. `routes/subCategory.routes.js` is not mounted in `index.js`, so `/subcategories` is excluded from active HTTP routes.

### 2.1 Health & Root (`/`, `/health`)

| Method | Endpoint | Access | Expected Status & Behavior |
| --- | --- | --- | --- |
| `GET` | `/` | `Public` | `200 OK` — Service status response |
| `GET` | `/health` | `Public` | `200 OK` — Health check (`success: true`, `status: "ok"`, `environment`, `uptime`) |

### 2.2 Authentication (`/auth`)

| Method | Endpoint | Access | Expected Status & Behavior |
| --- | --- | --- | --- |
| `POST` | `/auth/register/send-otp` | `Public` | `200` / `201` stages registration OTP and dispatches email; `409` on duplicate email; `429` on rate limit |
| `POST` | `/auth/verify-otp` | `Public` | `200` / `201` verifies OTP, activates user, and removes OTP record; `400` on invalid/expired OTP |
| `POST` | `/auth/login` | `Public` | `200 OK` issues JWT; `403` if unverified; `401` on invalid credentials |
| `POST` | `/auth/logout` | `Authenticated` | `200 OK` removes current token; `401` without valid Bearer token |
| `POST` | `/auth/forgot-password/send-otp` | `Public` | `200 OK` sends forgot-password OTP |
| `POST` | `/auth/forgot-password/verify-otp` | `Public` | `200 OK` resets password and invalidates prior tokens |
| `POST` | `/auth/change-password/send-otp` | `Authenticated` | `200 OK` sends OTP for authenticated password change |
| `PATCH` | `/auth/change-password/verify-otp` | `Authenticated` | `200 OK` updates password and clears session tokens |
| `GET` | `/auth/me` | `Authenticated` | `200 OK` returns current authenticated user without `password` |

### 2.3 Users & Addresses (`/users`)

| Method | Endpoint | Access | Expected Status & Behavior |
| --- | --- | --- | --- |
| `GET` | `/users/profile` | `Authenticated` | `200 OK` returns current user profile |
| `PATCH` | `/users/profile` | `Authenticated` | `200 OK` updates permitted profile fields; `400` on disallowed/invalid fields |
| `GET` | `/users/addresses` | `Authenticated` | `200 OK` returns user shipping addresses |
| `POST` | `/users/addresses` | `Authenticated` | `201 Created` adds shipping address and normalizes `isDefault` |
| `PATCH` | `/users/addresses/:addressId` | `Authenticated` | `200 OK` updates shipping address |
| `DELETE` | `/users/addresses/:addressId` | `Authenticated` | `200 OK` removes shipping address |
| `POST` | `/users/add` | `Admin Only` | `201 Created` creates user; `403` for non-admin |
| `GET` | `/users/all` | `Admin Only` | `200 OK` lists users; `403` for non-admin |
| `GET` | `/users/:id` | `Admin Only` | `200 OK` returns user by ID; `400` on invalid ObjectId |
| `PATCH` | `/users/:id` | `Admin Only` | `200 OK` updates user fields; `403` for non-admin |
| `DELETE` | `/users/:id` | `Admin Only` | `200 OK` deletes user; `403` for non-admin |

### 2.4 Catalog (`/categories`, `/brands`)

| Method | Endpoint | Access | Expected Status & Behavior |
| --- | --- | --- | --- |
| `GET` | `/categories` | `Public` | `200 OK` lists categories |
| `GET` | `/categories/:id` | `Public` | `200 OK` returns category; `400` invalid ObjectId; `404` not found |
| `POST` | `/categories` | `Admin Only` | `201 Created` creates category with media upload; `403` non-admin; `409` duplicate name |
| `PATCH` | `/categories/:id` | `Admin Only` | `200 OK` updates category; `409` duplicate name |
| `DELETE` | `/categories/:id` | `Admin Only` | `200 OK` deletes category; `400` when dependent subcategories exist |
| `GET` | `/brands` | `Public` | `200 OK` lists brands |
| `GET` | `/brands/:id` | `Public` | `200 OK` returns brand; `400` invalid ObjectId; `404` not found |
| `POST` / `PATCH` / `DELETE` | `/brands`, `/brands/:id` | `Admin Only` | `201` / `200` brand CRUD operations; `403` non-admin; `409` duplicate name |

### 2.5 Products & Reviews (`/products`)

| Method | Endpoint | Access | Expected Status & Behavior |
| --- | --- | --- | --- |
| `GET` | `/products` | `Public` | `200 OK` lists products with filtering, sorting, field selection, and pagination |
| `GET` | `/products/search` | `Public` | `200 OK` searches active products (`name`, `description`, `tags`) |
| `GET` | `/products/:id` | `Public` | `200 OK` returns product; `400` invalid ObjectId; `404` not found |
| `POST` | `/products` | `Admin Only` | `201 Created` creates product with `slug` and media handling; `403` non-admin |
| `PUT` | `/products/update/:id` | `Admin Only` | `200 OK` updates product, syncs `slug` on name change, and manages media cleanup |
| `DELETE` | `/products/:id` | `Admin Only` | `200 OK` deletes product and cleans up media |
| `GET` / `POST` | `/products/:productId/reviews` | `Public (GET) / Authenticated (POST)` | `200` / `201` lists or creates review and recalculates `averageRating` and `numReviews` |
| `DELETE` | `/products/:productId/reviews/:rid` | `Owner / Admin` | `200 OK` deletes review and recalculates product ratings (`averageRating` and `numReviews`) |

### 2.6 Cart & Wishlist (`/carts`, `/wishlists`)

| Method | Endpoint | Access | Expected Status & Behavior |
| --- | --- | --- | --- |
| `GET` | `/carts` | `Authenticated` | `200 OK` returns current cart and computed totals |
| `POST` | `/carts/items` | `Authenticated` | `200` / `201` adds item and adjusts product `stock` |
| `PATCH` | `/carts/items` | `Authenticated` | `200 OK` updates item quantity and adjusts `stock` delta |
| `DELETE` | `/carts/items/:productId` | `Authenticated` | `200 OK` removes item and restores `stock` |
| `POST` / `DELETE` | `/carts/coupon` | `Authenticated` | `200 OK` applies or removes coupon discount |
| `DELETE` | `/carts/clear` | `Authenticated` | `200 OK` clears cart and restores `stock` |
| `GET` | `/wishlists/my` | `Authenticated` | `200 OK` returns user wishlist |
| `POST` | `/wishlists/add/:productId` | `Authenticated` | `200` / `201` adds product to wishlist; `400` invalid ObjectId |
| `DELETE` | `/wishlists/remove/:productId` | `Authenticated` | `200 OK` removes product from wishlist |
| `DELETE` | `/wishlists/clear` | `Authenticated` | `200 OK` clears wishlist |

### 2.7 Orders, Payments & Admin (`/orders`, `/payment`, `/admin`)

| Method | Endpoint | Access | Expected Status & Behavior |
| --- | --- | --- | --- |
| `POST` | `/orders` | `Authenticated` | `201 Created` creates order from cart/items with `status: "pending"` |
| `GET` | `/orders/my`, `/orders/my/:id` | `Authenticated` | `200 OK` returns user order(s); `400` / `404` on invalid/missing ID |
| `PATCH` | `/orders/my/:id/cancel` | `Authenticated` | `200 OK` cancels eligible order and restores product `stock` |
| `GET` | `/orders/admin`, `/orders/admin/:id` | `Admin Only` | `200 OK` lists/fetches all orders; `403` for non-admin |
| `PATCH` | `/orders/admin/:id/status` | `Admin Only` | `200 OK` updates order status per `AllowedStatusTransitions`; `400` on invalid transition |
| `POST` | `/payment/create-payment-intent` | `Authenticated` | `200` / `201` creates/reuses Stripe `PaymentIntent` for `stripe` orders; `400` for `cash` orders |
| `POST` | `/payment/webhook` | `Public (Stripe Signature Verified)` | `200 OK` verifies raw signature and records idempotent event in `PaymentLog`; `400` on invalid/missing signature |
| `GET` | `/admin/dashboard` | `Admin Only` | `200 OK` returns aggregated dashboard metrics; `403` for non-admin |
| `GET` | `/admin/users`, `/admin/orders`, `/admin/carts`, `/admin/wishlists` | `Admin Only` | `200 OK` returns admin resource listings; `403` for non-admin |

---

For full architecture and automated verification details, see [Project Architecture & Technical Guide](./PROJECT_ARCHITECTURE_AND_TECHNICAL_GUIDE.md) and [Integration Testing Guide](./Integration-Testing.md).