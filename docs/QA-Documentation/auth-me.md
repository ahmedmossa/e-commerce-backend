<div dir="ltr">

# 🛡️ QA Test Report: Get Current User Endpoint (`GET /auth/auth/me`)

> **Quality Assurance & Integration Testing Documentation**  
> **Project:** `e-commerce-backend-track11` | **Git Branch:** `feature/track-11-testing`

---

## 📋 1. Test Environment & Metadata

| Item | Details |
| :--- | :--- |
| **QA Engineer** | Amany Arafa (أماني عرفة) |
| **Endpoint Under Test** | `GET http://localhost:5000/auth/auth/me` |
| **Local Server** | Node.js / Express running on port `5000` |
| **Database** | MongoDB (`127.0.0.1`) |
| **Testing Tools** | Postman & VS Code Terminal |
| **Overall Status** | **PASSED ✅** |

---

## 🎯 2. Test Objectives & Scope

- **Authentication & Access Control:** Verify that unauthorized requests without a valid Bearer Token are strictly rejected.
- **Data Accuracy:** Verify that accurate user profile details are returned when a valid JWT token is provided.
- **Security Compliance Audit:** Inspect the JSON response payload to ensure sensitive fields (`password`, `tokens`, `refreshToken`) are completely excluded.

---

## 📊 3. Test Cases Summary

| Test ID | Test Scenario | Method & Endpoint | Expected Result | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`TC-ME-01`** | Fetch user profile without authentication token (`No Auth`) | `GET /auth/auth/me` | `401 Unauthorized` with access denial message | `401 Unauthorized` (`"Authorization token is required"`) | **PASS ✅** | ![TC-ME-01 401 Unauthorized](./screenshots/TC-ME-01-GET-auth-me-401-unauthorized.png) |
| **`TC-ME-02`** | Fetch user profile with a valid token (`Bearer Token`) | `GET /auth/auth/me` | `200 OK` with user data excluding `password` | `200 OK` returning `amany_arafa_nov29` profile securely | **PASS ✅** | ![TC-ME-02 200 OK](./screenshots/TC-ME-02-GET-auth-me-200-ok.png) |

---

## 🔍 4. Detailed Execution Steps

### 🔹 Step 1: Negative Test Case (`TC-ME-01` — Unauthenticated Request)
1. Started the local development server using `npm run dev` and verified database connection (`MongoDB Connected: 127.0.0.1`).
2. Opened Postman and configured a `GET` request to `http://localhost:5000/auth/auth/me` with Authorization set to `No Auth`.
3. **Expected Result:** Request rejected with status code `401 Unauthorized`.
4. **Actual Result:** Server responded with `401 Unauthorized` in `377 ms` (`317 B`) with the following payload:
   ```json
   {
     "success": false,
     "message": "Authorization token is required"
   }
   ![بدء تشغيل الخادم وسجل 404 في الطرفية](./screenshots/vscode-terminal-server-startup-and-404-log.png)

![خطأ 404 عند إرسال GET على مسار تسجيل الدخول في Postman](./screenshots/GET-auth-login-404-error.png)

![نجاح تسجيل الدخول 200 OK وتوليد التوكن الجديد في Postman](./screenshots/POST-auth-login-200-ok-new-token.png)

![سجل الطرفية مع شرح عربي لنجاح تسجيل الدخول 200](./screenshots/POST-auth-login-vscode-terminal-annotated-ar.jpg)

![سجل الطرفية مع شرح ثنائي اللغة لطلبات تسجيل الدخول](./screenshots/POST-auth-login-vscode-terminal-annotated-bilingual.jpg)

![شرح ثنائي اللغة لحالة 401 على GET /auth/auth/me](./screenshots/TC-ME-01-GET-auth-me-401-annotated-bilingual.jpg)

![خطأ 401 بدون توكن على GET /auth/auth/me في الطرفية](./screenshots/TC-ME-01-GET-auth-me-401-unauthorized.png)

![نجاح GET /auth/auth/me بكود 200 OK وإرجاع بيانات الحساب](./screenshots/TC-ME-02-GET-auth-me-200-ok.png)

![خطأ 401 Require Auth عند إدخال توكن غير منسق في Postman](./screenshots/TC-ME-02-GET-auth-me-401-require-auth.png)

![سجل الطرفية لنجاح POST /auth/auth/login ثم GET /auth/auth/me بكود 200](./screenshots/TC-ME-02-vscode-terminal-200-ok-log.png)