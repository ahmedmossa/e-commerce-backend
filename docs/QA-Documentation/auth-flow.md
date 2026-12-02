# Authentication Flow QA Report — Registration & OTP Verification

**Author:** Eng. Amani Arafa (`م. أماني عرفة`)  
**Project:** E-Commerce Backend — Core Team 6 (`Track 11 — Quality Assurance`)  
**Branch:** `feature/track-11-testing`  
**Environment:** Localhost (`http://localhost:5000`) • Node.js • Express • MongoDB (`127.0.0.1:27017`) • Postman

---

## 1. Adjustments Made

### `.env` *(Local Only — Do Not Commit)*
Added `OTP_SECRET`, configured local database settings, and removed duplicate keys:

```env
MONGO_URI=mongodb://127.0.0.1:27017/e-commerce-backend
OTP_SECRET=my_local_otp_secret_key_2026
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=amanyarafa2026@gmail.com
EMAIL_PASS=your_app_password
```

### `utils/sendEmail.js` — Local Dev Mock Email
Added console logging for OTP codes during local development (`NODE_ENV !== "production"`) when a 16-character Gmail App Password is not provided, while keeping real `nodemailer` delivery in production:

```javascript
const sendEmail = async ({ to, subject, text }) => {
    const cleanPass = (process.env.EMAIL_PASS || "").trim();
    const looksLikeGmailAppPassword = /^[a-zA-Z0-9]{16}$/.test(cleanPass);

    if (process.env.NODE_ENV !== "production" && !looksLikeGmailAppPassword) {
        console.log("========== [DEV MOCK EMAIL] ==========");
        console.log("To:", to);
        console.log("Subject:", subject);
        console.log("Body / OTP:", text);
        console.log("======================================");
        return { accepted: [to], mocked: true };
    }

    return transporter.sendMail({
        from: process.env.EMAIL_USER,
        to,
        subject,
        text
    });
};
```

---

## 2. Issues & Fixes

### Initial Port, Route Errors & Router Inspection (`01` – `08`)
* **Cause:** Using a `<PORT>` placeholder instead of a port number or testing route paths that did not match the router mounted in `index.js` (`app.use('/auth', authRoutes)`).
* **Fix:** Inspected route mounting in `index.js`, ran `test-celebrate.js` to verify test reporting readiness, and corrected the port and route path.

![01](./screenshots/01-postman-port-placeholder-error.png)  
![02](./screenshots/02-terminal-404-api-auth-register-send-otp.png)  
![03](./screenshots/03-postman-404-api-auth-register-send-otp.png)  
![04](./screenshots/04-terminal-select-string-auth-routes-mount.png)  
![05](./screenshots/05-vscode-index-header-and-test-celebrate-qa-report.png)  
![06](./screenshots/06-postman-404-api-auth-register-send-otp-63ms.png)  
![07](./screenshots/07-terminal-test-celebrate-passed-and-404-on-api-auth-register.png)  
![08](./screenshots/08-terminal-test-celebrate-and-404-api-v1-auth-register.png)

### Validation, Conflict & Missing `OTP_SECRET` Errors (`09` – `13`)
* **Cause:** Missing `username` (`400 Bad Request`), duplicate email (`409 Conflict`), and missing `OTP_SECRET` in local `.env` (`500 Internal Server Error`).
* **Fix:** Provided complete payload fields, used a unique email, and configured `OTP_SECRET` in `.env`.

![09](./screenshots/09-postman-400-validation-username-required.png)  
![10](./screenshots/10-terminal-test-celebrate-and-400-on-auth-auth-register-send-otp.png)  
![11](./screenshots/11-postman-409-conflict-email-already-exists.png)  
![12](./screenshots/12-postman-500-otp-secret-not-configured.png)  
![13](./screenshots/13-terminal-test-celebrate-and-500-on-auth-auth-register-send-otp.png)

### Port Conflict & Server Crash (`EADDRINUSE :::5000` / `ERR_SERVER_NOT_RUNNING`)
* **Cause:** A leftover `node.exe` process still bound port `5000`.
* **Fix:** Killed stale `node` processes (`Get-Process -Name node ... | Stop-Process -Force`) and restarted via `npm run dev`.

![15](./screenshots/15-terminal-eaddrinuse-port-5000-and-err-server-not-running.png)  
![20](./screenshots/20-terminal-kill-stale-node-and-restart-500-send-otp.png)

### Rate Limit Exceeded (`429 Too Many Requests` on `send-otp`)
* **Cause:** Repeated requests hit `otpSendLimiter` within a short window during testing.
* **Fix:** Restarted the server or waited for the rate limit window to reset before sending a new request.

![16](./screenshots/16-postman-429-rate-limit-exceeded-send-otp.png)

### SMTP Auth Failure (`500` / `535-5.7.8 BadCredentials`)
* **Cause:** Using a regular Gmail password instead of a 16-character Google App Password with duplicate/incomplete `.env` values.
* **Fix:** Cleaned `.env` and added `Dev Mock Email` in `utils/sendEmail.js`, logging OTP `838409` in the terminal and returning `201 Created` on `send-otp`.

![17](./screenshots/17-postman-500-gmail-smtp-535-bad-credentials-send-otp.png)  
![18](./screenshots/18-postman-500-gmail-smtp-535-bad-credentials-repeat.png)  
![21](./screenshots/21-terminal-dev-mock-email-otp-838409-and-201-send-otp.png)  
![23](./screenshots/23-terminal-full-send-otp-recovery-to-201-dev-mock-838409.png)  
![24](./screenshots/24-vscode-terminal-dev-mock-email-masked-and-source-control-5.png)  
![27](./screenshots/27-postman-201-created-otp-sent-amany-arafa-nov29.png)

### Pending Registration Stored in MongoDB (`otps`)
* **Cause:** Pending registration data, hashed OTP, expiration timestamp (`expiresAt`), and attempt counter need to be staged before account creation.
* **Fix:** Inspected the `otps` document in MongoDB Compass and verified `email`, hashed `otp`, `expiresAt`, `purpose: "register"`, `userData`, and `attempts`.

![22](./screenshots/22-compass-otps-collection-amany-arafa-nov29-hashed-otp.png)

### Route Not Found (`404 Not Found` on `/auth/auth/register/verify-otp`)
* **Cause:** Verification was requested on `/auth/auth/register/verify-otp`, while the active auth router mounts `/auth/verify-otp` under `/auth`.
* **Fix:** Corrected the verification request path in Postman to match the mounted auth routes.

![25](./screenshots/25-postman-404-auth-auth-register-verify-otp.png)  
![26](./screenshots/26-terminal-send-otp-201-and-verify-otp-404-in-vscode.png)  
![28](./screenshots/28-vscode-terminal-send-otp-201-masked-and-auth-routes-selected.png)

### OTP Verification & Account Creation (`916844` — `201 Created`)
* **Cause:** Validating the OTP code within its 5-minute window is required to finalize user creation.
* **Fix:** Verified OTP `916844` with `201 Created` and confirmed the created user record.

![29](./screenshots/29-postman-201-created-otp-sent-with-phone-amany-arafa-nov29.png)  
![30](./screenshots/30-postman-201-created-verify-otp-916844-account-created.png)  
![31](./screenshots/31-terminal-end-to-end-send-otp-and-verify-otp-201-916844.png)  
![32](./screenshots/32-postman-201-created-verify-otp-916844-confirmed.png)

---

## 3. Verified Outcome

OTP verification succeeded with `201 Created`, and `amany_arafa_nov29` was verified in the `users` collection with `isVerified: true` and a `bcrypt`-hashed password.

## 3. Verified Outcome

OTP verification succeeded with `201 Created`, and `amany_arafa_nov29` was verified in the `users` collection with `isVerified: true` and a `bcrypt`-hashed password.

![33](./screenshots/33-compass-users-collection-isverified-true-after-verify-otp.png)  
![31-2](./screenshots/31-terminal-end-to-end-send-otp-and-verify-otp-201-916844%20(2).png)  
![32-2](./screenshots/32-postman-201-created-verify-otp-916844-confirmed%20(2).png)  
![32-3](./screenshots/32-postman-201-created-verify-otp-916844-confirmed%20(3).png)
---

## 4. Recommendations for Track Owners

1. Keep `send-otp` and `verify-otp` paths consistent or document the mounted auth routes clearly in the API docs.
2. Add `OTP_SECRET` to `.env.example` in the repository.
3. Keep `Dev Mock Email` in `utils/sendEmail.js` for local development while keeping real email delivery in production.
---

**By Amani Arafa** *(أماني عرفة)*