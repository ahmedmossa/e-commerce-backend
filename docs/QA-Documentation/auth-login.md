# Authentication Login Flow — Quality Assurance & Integration Report

- **Project:** E-Commerce Backend — Core Team 6
- **Team Leader:** Eng. Ahmed Mossa
- **Track Owner (Track 02 — Authentication):** Eng. Ahmed Samir
- **Prepared & Executed by (Track 11 — Integration, Audit & Testing Lead):** Eng. Amani Arafa
- **Git Branch:** `feature/track-11-testing`

---

## 1. Test Environment & Tools

- **Local Development Server:** `http://localhost:5000` (Node.js / Express / nodemon)
- **Local Database:** `127.0.0.1:27017` (`e-commerce-backend`)
- **Testing & Verification Tools:** `Postman` & `MongoDB Compass`

---

## 2. Executive Summary

This report documents the end-to-end Quality Assurance and Integration testing performed on the User Login Flow (Track 02 — Authentication Module) using the previously registered and OTP-verified test account. Testing covered local server and database initialization, endpoint route discovery, negative authentication scenarios (`401 Unauthorized`), positive login execution (`200 OK` with JWT token generation), and database persistence verification in MongoDB Compass.

- **Target Account:** `amany_arafa_nov29` (`amany.arafa.nov29.2026@gmail.com`)

---

## 3. Verification & Test Plan

1. **Environment Readiness:** Verify that the local Express server runs cleanly in development mode on port `5000` and connects to local MongoDB (`127.0.0.1`).
2. **Endpoint Routing Verification:** Confirm the exact mounted route path in `routes/auth.routes.js` under the `/auth` prefix.
3. **Negative Test Cases (Security & Validation):**
   - Attempt login with a valid email and an invalid placeholder password to ensure `401 Unauthorized` rejection.
   - Attempt login with the email address entered in the password field to confirm password verification integrity.
4. **Happy Path Test Case:** Authenticate using valid verified credentials to verify `200 OK` status and signed JWT token issuance.
5. **Database Persistence & Integrity:** Inspect the `users` collection in MongoDB Compass to verify no duplicate records are created and that the issued token is stored inside the user's `tokens` array.

---

## 4. Issues Discovered, Resolutions & Recommendations

| # | Issue Description | Root Cause | Resolution & Recommendation |
| :--- | :--- | :--- | :--- |
| **1** | `404 Not Found` (`Can't find this route: /auth/login`) returned when sending `POST /auth/login`. | In `routes/auth.routes.js`, the route is defined as `/auth/login` while mounted in `index.js` under `/auth`, resulting in a double prefix (`/auth/auth/login`). | Updated test requests to `POST /auth/auth/login` and completed all test cases. **Recommendation for Track 02 Owner (Eng. Ahmed Samir):** Standardize the route path to `/auth/login` or explicitly document `/auth/auth/login` in the API contract for frontend integration. |
| **2** | Server startup failed when running uppercase `NPM RUN DEV`. | `npm` CLI commands are case-sensitive and parsed `RUN` as an unknown command. | Executed lowercase `npm run dev` (`nodemon server.js`), starting the server cleanly on port `5000`. |

---

## 5. Test Scenarios & Execution Matrix

- **Target Test Account:** `amany_arafa_nov29`
- **Account Verification Status:** `isVerified: true`

| Test ID | Test Scenario | Method & Endpoint | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-LOGIN-01** | Request short unmounted login path | `POST /auth/login` | `404 Not Found` | `404 Not Found` | **Pass** |
| **TC-LOGIN-02** | Login with invalid placeholder password | `POST /auth/auth/login` | `401 Unauthorized` | `401 Unauthorized` | **Pass** |
| **TC-LOGIN-03** | Login with email string in password field | `POST /auth/auth/login` | `401 Unauthorized` | `401 Unauthorized` | **Pass** |
| **TC-LOGIN-04** | Successful login with valid credentials (Happy Path) | `POST /auth/auth/login` | `200 OK` + signed JWT token | `200 OK` + signed JWT token | **Pass** |

---

## 6. Database Verification (MongoDB Compass)

Following the successful login test case, the `users` collection in `e-commerce-backend` was queried to verify document integrity:

- **Query Filter:** `{ "email": "amany.arafa.nov29.2026@gmail.com" }`
- **No Duplicate Records:** Returned exactly one document (`1 - 1 of 1`) with `_id: ObjectId('6b0c406458fc52f1d12f6d88')` out of `37` total documents in the collection.
- **JWT Token Persistence:** The `tokens` array updated to `tokens: Array (1)` and document version incremented to `__v: 1`, confirming active session token storage.
- **Data Integrity:** Confirmed `isVerified: true`, `bcrypt`-hashed password storage, and `role: "customer"`.

---

## 7. Visual Evidence & Screenshots

### 7.1 Local Server & MongoDB Startup (VS Code Terminal)
Screenshot from VS Code on branch `feature/track-11-testing` showing `npm run dev` (`nodemon server.js`) running in the terminal, confirming `MongoDB Connected: 127.0.0.1` and server startup on port `5000`.

![Local Server & MongoDB Startup](./screenshots/37-vscode-terminal-npm-run-dev-server-mongodb-started%20(2).jpg)

---

### 7.2 Short Route 404 Not Found Response (Postman)
Postman response showing `404 Not Found` (`424 ms`) for `POST http://localhost:5000/auth/login` (`Can't find this route: /auth/login`), identifying the mounted route `/auth/auth/login`.

![Short Route 404 Not Found Response](./screenshots/38-postman-404-not-found-route-auth-login%20(2).jpg)

---

### 7.3 Terminal Log for 404 Response (VS Code Terminal)
VS Code terminal logging `POST /auth/login 404 24.627 ms - 1262` immediately upon sending the request.

![Terminal Log for 404 Response](./screenshots/39-vscode-terminal-post-auth-login-404-log%20(2).jpg)

---

### 7.4 Invalid Credentials Rejection (401 Unauthorized in Postman)
Postman response returning `401 Unauthorized` (`665 ms`) with `{"success": false, "message": "Invalid email or password"}` when testing `POST http://localhost:5000/auth/auth/login` with an invalid password.

![Invalid Credentials Rejection 401](./screenshots/40-postman-401-unauthorized-login-wrong-password.jpg)

---

### 7.5 Successful Login & JWT Token Issued (200 OK in Postman)
Postman screenshot showing a POST request sent to http://localhost:5000/auth/auth/login with valid verified credentials for amany.arafa.nov29.2026@gmail.com, returning 200 OK (3.80 s) with "success": true, "message": "Login successful", and a signed JWT token.

![Successful Login & JWT Token Issued](./screenshots/42-postman-200-ok-login-successful-jwt-token.jpg)

---

### 7.6 User Document & Saved Token Verification (MongoDB Compass)
MongoDB Compass view of the `users` collection verifying a single matching document (`1 - 1 of 1`) with no duplicates, `isVerified: true`, `tokens: Array (1)`, and `__v: 1`.

![User Document & Saved Token Verification](./screenshots/43-compass-users-collection-tokens-array-1-after-login%20(2).jpg)

---

### 7.7 Complete Login Test Sequence Log (200 OK in VS Code Terminal)
VS Code terminal capturing the full login test progression from `404` and `401` responses to `POST /auth/auth/login 200 1178.448 ms - 228`.

![Complete Login Test Sequence Log](./screenshots/44-vscode-terminal-post-auth-auth-login-200-success%20(2).jpg)

---

## 8. Final Verdict & Next Steps

- **Final QA Verdict:** **PASSED** — The login endpoint (`POST /auth/auth/login`) properly validates credentials, rejects unauthorized access (`401`), issues signed JWT tokens (`200 OK`), and persists session tokens in MongoDB.
- **Next Steps:** Utilize the issued JWT token to test protected endpoints across integrated modules (`Profile`, `Cart`, `Wishlist`, `Orders`) and verify token invalidation via the `Logout` endpoint.

---

- **Prepared & Executed by:** Eng. Amani Arafa (Track 11 — Integration, Audit & Testing Lead)
- **Track Owner (Track 02 — Authentication):** Eng. Ahmed Samir
- **Team Leader:** Eng. Ahmed Mossa