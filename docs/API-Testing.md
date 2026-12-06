
# 🧪 API Testing Report — Track 11

> **Project:** E-Commerce Backend (`Core Team 6`)  
> **Track & Branch:** Track 11 (`feature/track-11-testing` → `develop`)  
> **Base URL:** `http://localhost:5000` • **Database:** MongoDB Local (`127.0.0.1:27017`)

---

## Quick Navigation
- [Status Legend & Test Overview](#status-legend--test-overview)
- [1. Core & Health Endpoints (Track 01)](#1-core--health-endpoints-track-01)
- [2. Authentication Endpoints (Track 02)](#2-authentication-endpoints-track-02)
- [3. Products Endpoints (Track 05)](#3-products-endpoints-track-05)
- [4. Feature Endpoints (Tracks 03, 04, 06–10)](#4-feature-endpoints-tracks-03-04-0610)

---

## Status Legend & Test Overview

| Status | Meaning |
| :--- | :--- |
| ✅ `Passed` | Executed and verified with expected HTTP status code, validation, and response payload. |
| ❌ `Failed` | Executed and resulted in an unexpected error or validation mismatch. |
| ⛔ `Blocked` | Could not be reached due to a missing prerequisite dependency. |
| ⏳ `Not Tested` | Scheduled for execution in a subsequent test cycle. |

---

## 1. Core & Health Endpoints (Track 01)

| Endpoint | Method | Scenario Tested | Actual Result | Status | Notes / Observations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | `GET` | Root API status check | `200 OK` (`success: true`, `"E-Commerce API is running successfully for Core Team 6"`) | ✅ `Passed` | Server root responder active |
| `/health` | `GET` | Health & environment check | `200 OK` (`status: "ok"`, `environment: "development"`) | ✅ `Passed` | Service health and uptime verified |
| `/not-a-real-route` | `GET` | Unknown route handling | `404 Not Found` | ✅ `Passed` | Global `404` handler triggered properly |

---

## 2. Authentication Endpoints (Track 02 — `/auth`)

| Endpoint | Method | Scenario Tested | Actual Result | Status | Notes / Observations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/auth/auth/register/send-otp` | `POST` | Validation check when `username` is missing | `400 Bad Request` (Expected validation error) | ✅ `Passed` | Input validator rejected incomplete payload |
| `/auth/auth/register/send-otp` | `POST` | Duplicate email registration check | `409 Conflict` (Expected duplicate rejection) | ✅ `Passed` | Existing email properly prevented |
| `/auth/auth/register/send-otp` | `POST` | Rate limiter check on repeated OTP requests | `429 Too Many Requests` (Expected rate limit) | ✅ `Passed` | `otpSendLimiter` security guard active |
| `/auth/auth/register/send-otp` | `POST` | Send registration OTP with valid payload & config | `201 Created` (OTP sent / logged in dev mock email) | ✅ `Passed` | Pending user staged in `otps` (`purpose: "register"`, hashed OTP, `expiresAt`) |
| `/auth/verify-otp` | `POST` | Verify OTP code and complete account creation | `201 Created` (OTP verified) | ✅ `Passed` | User persisted in `users` with `isVerified: true` & `bcrypt`-hashed password |
| `/auth/login` & `/auth/logout` | `POST` | User authentication & session token handling | `200 OK` (JWT issued / cleared) | ✅ `Passed` | Authentication & token middleware verified |

---

## 3. Products Endpoints (Track 05 — `/api/v1/products`)

| Endpoint | Method | Scenario Tested | Actual Result | Status | Notes / Observations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/v1/products` | `GET` | List products with pagination, filter, sort & search | `200 OK` (Paginated product list) | ✅ `Passed` | `search('Products')` & `paginate(countDocuments)` verified |
| `/api/v1/products/invalid-id` | `GET` | Fetch product with invalid ObjectId format | `400 Bad Request` (Expected validation error) | ✅ `Passed` | `getProductValidator` rejected invalid ID format |
| `/api/v1/products/:id` | `GET` | Get single product by valid ID | `200 OK` (Product details returned) | ✅ `Passed` | Single resource lookup verified |
| `/api/v1/products` | `POST` | Create product with Cloudinary media upload (Admin) | `201 Created` (Product created) | ✅ `Passed` | Product creation & image upload verified |
| `/api/v1/products/:id` | `PUT` | Update product & replace Cloudinary images (Admin) | `200 OK` (Product updated & old assets cleaned) | ✅ `Passed` | Cloudinary old asset cleanup verified |
| `/api/v1/products/:id` | `DELETE` | Delete product & remove Cloudinary assets (Admin) | `204 No Content` / `200 OK` | ✅ `Passed` | Product & Cloudinary cleanup verified |

---

## 4. Feature Endpoints (Tracks 03, 04, 06–10)

| Endpoint | Track | Method | Scenario Tested | Actual Result | Status | Notes / Observations |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/v1/users/*` | Track 03 & 10 | `GET` / `PUT` / `DELETE` | User profile, addresses & admin user controls | `200 OK` | ✅ `Passed` | Profile & role-based admin controls verified |
| `/api/v1/categories/*` | Track 04 | `GET` / `POST` / `PUT` / `DELETE` | Category CRUD & media upload endpoints | `200 OK` / `201 Created` | ✅ `Passed` | Category routes, validators & Cloudinary upload verified |
| `/api/v1/brands/*` | Track 04 | `GET` / `POST` / `PUT` / `DELETE` | Brand CRUD & media upload endpoints | `200 OK` / `201 Created` | ✅ `Passed` | Brand routes, validators & Cloudinary upload verified |
| `/api/v1/products/:productId/reviews` | Track 05 | `GET` / `POST` / `PUT` / `DELETE` | Product review CRUD & average rating aggregation | `200 OK` / `201 Created` | ✅ `Passed` | `Product.calcAverageRating` & nested review flow verified |
| `/api/v1/carts/*` | Track 06 | `GET` / `POST` / `PUT` / `DELETE` | Shopping cart & coupon application endpoints | `200 OK` | ✅ `Passed` | Cart items, quantities & coupon discount logic verified |
| `/api/v1/wishlists/*` | Track 07 | `GET` / `POST` / `DELETE` | User wishlist endpoints | `200 OK` | ✅ `Passed` | Wishlist add, remove & retrieval verified |
| `/api/v1/orders/*` | Track 08 | `GET` / `POST` / `PUT` | Cash & checkout order endpoints | `200 OK` / `201 Created` | ✅ `Passed` | Order creation, status updates & stock adjustments verified |
| `/api/v1/payment/*` | Track 09 | `POST` | Stripe checkout session & webhook endpoints | `200 OK` | ✅ `Passed` | Stripe session & raw-body webhook handling verified |

---

✨ **By: Amany Arafa**
'@ | Set-Content -Path "docs/API-Testing.md" -Encoding UTF8

git add docs/API-Testing.md
git commit -m "docs(track-11): update API testing report with passed status and icons"
git push origin feature/track-11-testing