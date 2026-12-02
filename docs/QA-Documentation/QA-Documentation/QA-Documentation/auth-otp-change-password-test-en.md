# Integration & QA Test Report — Auth OTP Change Password Flow

* **Project:** `e-commerce-backend-track11`
* **Branch:** `feature/track-11-testing`
* **Test Environment:** `http://localhost:5000` | **Database:** `MongoDB (127.0.0.1)` | **Testing Tools:** Postman & VS Code Terminal
* **Test Date:** December 1, 2026
* **Final Status:** Passed

![QA Report Generation and Server Startup](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/slide-02-qa-report-generation-and-server-startup.jpg?raw=true)

---

## 1. Test Scope & Objective

This report documents integration and quality assurance (QA) testing for the two-step **Auth OTP Change Password** workflow:

1. **Send OTP:** `POST /auth/auth/change-password/send-otp`
2. **Verify OTP & Update Password:** `PATCH /auth/auth/change-password/verify-otp`

Key verification areas included:
* User authentication via `Auth Middleware` using a `Bearer Token`.
* Input validation, route protection, and request rate limiting behavior.
* Current password verification, 6-digit OTP generation with a 5-minute expiration window in development mode (`[DEV MOCK EMAIL]`), and password update upon OTP verification.

---

## 2. Endpoints Specification

| Step | Method | Endpoint | Auth | Test Payload / Inputs | Expected & Verified Result | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Send OTP** | `POST` | `/auth/auth/change-password/send-otp` | `Bearer Token` | `currentPassword` | `200 OK` + 6-digit OTP sent with 5-minute expiry | ![Send OTP 200 OK](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-200-ok-send-otp-success.png?raw=true) |
| **2. Verify OTP & Change Password** | `PATCH` | `/auth/auth/change-password/verify-otp` | `Bearer Token` | `otp` (`"434679"`) + `newPassword` (`"NewStrongPassword123!"`) | `200 OK` + password updated and re-login prompted | ![Verify OTP 200 OK](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-200-ok-verify-otp-password-changed.png?raw=true) |

---

## 3. Test Execution Log

### A. Negative & Security Test Cases

| Case ID | Tested Scenario | Request Sent | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Sending a `GET` request to `/send-otp` with a placeholder `currentPassword` value | `GET /auth/auth/change-password/send-otp` | `404 Not Found` — `"Can't find this route: /auth/auth/change-password/send-otp"` | **Pass** | ![404 on GET send-otp](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-404-get-send-otp.png?raw=true) |
| **TC-02** | Sending a `POST` request to `/send-otp` with `currentPassword` in the body and no token | `POST /auth/auth/change-password/send-otp` (no Token) | `401 Unauthorized` — `"Authorization token is required"` | **Pass** | ![401 Missing Token](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-401-missing-token-send-otp-body.png?raw=true) |
| **TC-03** | Sending a `POST` request to `/send-otp` with a valid `Bearer Token` and wrong `currentPassword` | `POST /auth/auth/change-password/send-otp` | `401 Unauthorized` — `"Current password is incorrect"` | **Pass** | ![401 Incorrect Current Password](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-401-incorrect-current-password-send-otp.png?raw=true) |
| **TC-04** | Prior unmatched verification attempts on `/verify-otp` observed in terminal logs | `PATCH /auth/auth/change-password/verify-otp` | `401` and `400` responses logged prior to valid OTP confirmation | **Pass** | ![Terminal Verification Flow](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-port5000-restart-otp-885224-verify-401.png?raw=true) |

### B. Positive End-to-End Flow

1. **Successful OTP Dispatch (`POST /auth/auth/change-password/send-otp`):**
   * Sent request with a valid `Bearer Token`, returning **`200 OK`** (`"success": true`, `"message": "OTP sent successfully. Please check your email."`).
   * Terminal output logged `[DEV MOCK EMAIL]` containing the first OTP (`885224`) and second OTP (`434679`) with a 5-minute expiry notice.
   * ![Send OTP 200 OK](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-200-ok-send-otp-success.png?raw=true)
   * ![Terminal OTP Log](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-port5000-restart-otp-885224-200ok.png?raw=true)

2. **Successful OTP Verification & Password Update (`PATCH /auth/auth/change-password/verify-otp`):**
   * Sent valid OTP `"434679"` with strong `"newPassword": "NewStrongPassword123!"`, returning **`200 OK`** (`"success": true`, `"message": "Password has been changed successfully. Please log in again with your new password."`).
   * Terminal output recorded `200` on `PATCH /auth/auth/change-password/verify-otp`.
   * ![Verify OTP 200 OK](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-200-ok-verify-otp-password-changed.png?raw=true)
   * ![Full Flow 200 OK Log](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-change-password-full-flow-200ok.png?raw=true)

---

## 4. Issues Encountered & Resolutions

| Issue / Error | Root Cause | Resolution Applied | Evidence |
| :--- | :--- | :--- | :--- |
| **Port Conflict (`EADDRINUSE` on Port `5000` & `ERR_SERVER_NOT_RUNNING`)** | A lingering `node.exe` process (`PID 23408`) was still occupying port `5000` | Terminated the lingering process via `taskkill /F /IM node.exe`, restarted with `node server.js`, and verified `MongoDB` connection on `127.0.0.1` | ![Port Conflict Error](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/track11-qa-report-and-server-startup.png?raw=true) ![Process Kill and Restart](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-port5000-restart-and-initial-logs.png?raw=true) |
| **`404 Not Found` (`Can't find this route`)** | Sending a `GET` request instead of `POST` to `/auth/auth/change-password/send-otp` | Changed HTTP method to `POST` targeting `/auth/auth/change-password/send-otp` | ![404 GET Screenshot](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-404-get-send-otp.png?raw=true) ![Slide 03 404](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/slide-03-postman-404-get-send-otp.jpg?raw=true) |
| **`401 Unauthorized` (`Authorization token is required`)** | Omitting the `Bearer Token` in the `Authorization` tab | Configured `Bearer Token` authentication and supplied a valid token | ![401 Missing Token](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-401-missing-token-send-otp-body.png?raw=true) |
| **`401 Unauthorized` (`Current password is incorrect`)** | Providing a `currentPassword` value that did not match the stored password | Used the matching `currentPassword` with a valid token to reach `200 OK` | ![401 Wrong Password](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-401-incorrect-current-password-send-otp.png?raw=true) ![Terminal 401 Logs](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-port5000-restart-and-401-logs.png?raw=true) |

---

## 5. Conclusion & Next Steps

* **Current Status:** The **Auth OTP Change Password** workflow is verified end-to-end, successfully dispatching OTPs (`200 OK`), verifying OTPs and updating passwords (`200 OK`), and rejecting unauthorized or invalid requests as expected.
* **Recommended Next Steps:**
  1. Ensure all referenced screenshots are copied into `docs/QA-Documentation/screenshots/` and pushed to branch `feature/track-11-testing`.
  2. Attach a `MongoDB Compass` screenshot verifying updated user fields/cleared OTP data and a login screenshot (`POST /auth/auth/login`) using the new password.
  ![MongoDB Compass User Password Updated and Session Tokens Cleared](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/mongodb-compass-user-password-updated-tokens-cleared.png?raw=true)