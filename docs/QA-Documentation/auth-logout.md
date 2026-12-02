# 🚪 Quality Assurance & Integration Test Report: Logout Endpoint (`DELETE /auth/auth/logout`)

> **QA & Integration Testing Documentation — Track 11**  
> **Project:** `e-commerce-backend-track11` | **Branch:** `feature/track-11-docs-clean`  
> **Environment:** `Node.js / Express` Server on Port `5000`, `MongoDB (127.0.0.1)`, `Postman`, & `VS Code Terminal`

---

## 📋 1. Testing Objective & Scope

This test validates the security, access control, and session termination behavior of the logout endpoint (`DELETE /auth/auth/logout`), verifying that:
- The endpoint is strictly protected and can only be executed with a valid, active `Bearer Token`.
- Requests missing an authorization token or carrying an invalid/expired token are rejected with `401 Unauthorized`.
- Sessions are cleanly terminated with `200 OK` and `"Success LogOut"` when a valid token obtained after login is provided.
- Unsupported HTTP methods (such as `DELETE` on the login route) are properly rejected with `404 Not Found`.

---

## 📊 2. Test Cases & Results Matrix

| Test ID | Endpoint & Method | Test Scenario | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-LOGOUT-01` | `POST /auth/auth/login` | Log in with verified user email and updated password to obtain a fresh JWT token | `200 OK` response with a valid `token` payload | `200 OK` (`"Login successful"`) with a newly issued JWT token | **PASS ✅** |
| `TC-LOGOUT-02` | `DELETE /auth/auth/login` | Send an unsupported `DELETE` request to the login route | Reject request with `404 Not Found` | `404 Not Found` (`"Can't find this route: /auth/auth/login"`) | **PASS ✅** |
| `TC-LOGOUT-03` | `DELETE /auth/auth/logout` | Send logout request without an Authorization header (`No Auth`) | Deny access with `401 Unauthorized` | `401 Unauthorized` (`"Authorization token is required"`) | **PASS ✅** |
| `TC-LOGOUT-04` | `DELETE /auth/auth/logout` | Send logout request with an expired or invalid `Bearer Token` | Reject invalid session with `401 Unauthorized` | `401 Unauthorized` (`"Unauthorized"`) | **PASS ✅** |
| `TC-LOGOUT-05` | `DELETE /auth/auth/logout` | Send logout request with a fresh, active `Bearer Token` after login | Terminate session with `200 OK` | `200 OK` (`"Success LogOut"`) | **PASS ✅** |

---

## 🔍 3. Execution Details & Key Proven Findings

1. **Session Authentication (`POST /auth/auth/login`):** Logging in with the user's verified email and updated password succeeded with `200 OK` and issued a valid `Bearer Token`.
2. **Unsupported Method Resilience (`DELETE /auth/auth/login`):** Sending a `DELETE` request to the login path returned a structured `404 Not Found` (`ApiError`) without crashing the server.
3. **Auth Middleware Enforcement (`DELETE /auth/auth/logout`):** Unauthenticated requests (`No Auth`) and requests using invalid/expired tokens were consistently blocked with `401 Unauthorized`.
4. **Successful Session Termination:** Passing a fresh `Bearer Token` to `DELETE /auth/auth/logout` terminated the session cleanly and returned `200 OK` with `"Success LogOut"`.

---

## ⚠️ 4. Technical Observations & Recommendations

- **Standardize Auth Route Prefix:** Review router mounting in `index.js` to replace duplicated `/auth/auth/...` prefixes with `/auth/...` for cleaner API design and frontend integration.
- **Guard Server Shutdown on Port Conflicts:** Check `server.listening` before calling `server.close()` in `server.js` to prevent `ERR_SERVER_NOT_RUNNING` exceptions when port `5000` is already in use (`EADDRINUSE`).

---

## 📎 5. Evidence & Screenshots Links (Login & Logout)

* [01-auth-login-200-ok.png](./screenshots/01-auth-login-200-ok.png) — Successful `POST /auth/auth/login` request returning `200 OK` and a new JWT token
* [02-terminal-server-start-and-login-200.jpg](./screenshots/02-terminal-server-start-and-login-200.jpg) — VS Code terminal showing server startup, `MongoDB Connected: 127.0.0.1`, and `200` login log
* [03-auth-login-delete-404-not-found.png](./screenshots/03-auth-login-delete-404-not-found.png) — Postman screenshot showing `DELETE /auth/auth/login` rejected with `404 Not Found`
* [04-terminal-login-200-and-delete-404.jpg](./screenshots/04-terminal-login-200-and-delete-404.jpg) — Terminal log capturing sequential `POST /auth/auth/login 200` and `DELETE /auth/auth/login 404`
* [05-auth-logout-200-ok.png](./screenshots/05-auth-logout-200-ok.png) — Successful `DELETE /auth/auth/logout` request with `Bearer Token` returning `200 OK` (`"Success LogOut"`)
* [06-terminal-login-delete-and-logout-200.jpg](./screenshots/06-terminal-login-delete-and-logout-200.jpg) — Terminal log showing the full sequence: login `200`, rejected `DELETE` `404`, and logout `200`

---
## 🖼️ Visual Evidence & Screenshots (Login & Logout)

### 1. Successful Login (`POST /auth/auth/login` - 200 OK)
![Successful Login 200 OK](./screenshots/01-auth-login-200-ok.png)

### 2. Terminal Log: Server Startup & Login (`200 OK`)
![Terminal Server Start and Login 200](./screenshots/02-terminal-server-start-and-login-200.jpg)

### 3. Rejected DELETE on Login Route (`DELETE /auth/auth/login` - 404 Not Found)
![Rejected DELETE on Login Route 404](./screenshots/03-auth-login-delete-404-not-found.png)

### 4. Terminal Log: Login (`200`) & Rejected DELETE (`404`)
![Terminal Login 200 and Delete 404](./screenshots/04-terminal-login-200-and-delete-404.jpg)

### 5. Successful Logout (`DELETE /auth/auth/logout` - 200 OK)
![Successful Logout 200 OK](./screenshots/05-auth-logout-200-ok.png)

### 6. Terminal Log: Full Sequence (`200` -> `404` -> `200`)
![Terminal Full Sequence Login Delete Logout](./screenshots/06-terminal-login-delete-and-logout-200.jpg)
<p align="center">
  <strong>✨ By: Amany Arafa ✨</strong><br>
  <em>QA &amp; Integration Testing Engineer (Track 11)</em>
</p>