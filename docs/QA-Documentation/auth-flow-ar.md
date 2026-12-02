# تقرير اختبار التسجيل والتحقق (Registration & OTP Verification)

**إعداد:** م. أماني عرفة (`Eng. Amani Arafa`)  
**المشروع:** E-Commerce Backend — Core Team 6 (`Track 11 — Quality Assurance`)  
**الفرع:** `feature/track-11-testing`  
**البيئة:** Localhost (`http://localhost:5000`) • Node.js • Express • MongoDB (`127.0.0.1:27017`) • Postman

---

## 1. التعديلات التي تمت

### `.env` *(محلي فقط — لا يُرفع على GitHub)*
تمت إضافة `OTP_SECRET` وضبط إعدادات قاعدة البيانات المحلية وإزالة التكرار:

```env
MONGO_URI=mongodb://127.0.0.1:27017/e-commerce-backend
OTP_SECRET=my_local_otp_secret_key_2026
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=amanyarafa2026@gmail.com
EMAIL_PASS=your_app_password
```

### `utils/sendEmail.js` — محاكاة البريد محليًا (`Dev Mock Email`)
تمت إضافة طباعة كود التحقق في الـ `Terminal` أثناء التطوير المحلي (`NODE_ENV !== "production"`) عند عدم توفر `Gmail App Password` من 16 حرفًا، مع بقاء `nodemailer` في الإنتاج:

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

## 2. الأعطال وحلولها

### أخطاء المنفذ والمسارات الأولية وفحص الراوتر (`01` – `08`)
* **السبب:** استخدام `<PORT>` كنص بدل المنفذ أو تجربة مسارات غير مطابقة للراوتر المركب في `index.js` (`app.use('/auth', authRoutes)`).
* **الحل:** فحص تركيب الراوترات في `index.js`، تشغيل `test-celebrate.js` للتأكد من جاهزية بيئة الاختبار، وتصحيح المسار والمنفذ.

![01](./screenshots/01-postman-port-placeholder-error.png)  
![02](./screenshots/02-terminal-404-api-auth-register-send-otp.png)  
![03](./screenshots/03-postman-404-api-auth-register-send-otp.png)  
![04](./screenshots/04-terminal-select-string-auth-routes-mount.png)  
![05](./screenshots/05-vscode-index-header-and-test-celebrate-qa-report.png)  
![06](./screenshots/06-postman-404-api-auth-register-send-otp-63ms.png)  
![07](./screenshots/07-terminal-test-celebrate-passed-and-404-on-api-auth-register.png)  
![08](./screenshots/08-terminal-test-celebrate-and-404-api-v1-auth-register.png)

### أخطاء التحقق والتعارض وغياب `OTP_SECRET` (`09` – `13`)
* **السبب:** نقص حقل `username` (`400 Bad Request`)، أو تكرار البريد الإلكتروني (`409 Conflict`)، ثم غياب `OTP_SECRET` في ملف `.env` (`500 Internal Server Error`).
* **الحل:** استكمال بيانات الطلب، استخدام بريد جديد، وإضافة `OTP_SECRET` إلى ملف `.env`.

![09](./screenshots/09-postman-400-validation-username-required.png)  
![10](./screenshots/10-terminal-test-celebrate-and-400-on-auth-auth-register-send-otp.png)  
![11](./screenshots/11-postman-409-conflict-email-already-exists.png)  
![12](./screenshots/12-postman-500-otp-secret-not-configured.png)  
![13](./screenshots/13-terminal-test-celebrate-and-500-on-auth-auth-register-send-otp.png)

### تعارض المنفذ ووقوع السيرفر (`EADDRINUSE :::5000` / `ERR_SERVER_NOT_RUNNING`)
* **السبب:** بقاء عملية `node.exe` قديمة حاجزة المنفذ `5000`.
* **الحل:** إنهاء العمليات العالقة (`Get-Process -Name node ... | Stop-Process -Force`) وإعادة تشغيل السيرفر بـ `npm run dev`.

![15](./screenshots/15-terminal-eaddrinuse-port-5000-and-err-server-not-running.png)  
![20](./screenshots/20-terminal-kill-stale-node-and-restart-500-send-otp.png)

### تجاوز حد الطلبات (`429 Too Many Requests` على `send-otp`)
* **السبب:** تخطي حد `otpSendLimiter` خلال وقت قصير بسبب تكرار المحاولات أثناء الاختبار.
* **الحل:** إعادة تشغيل السيرفر أو انتظار انتهاء نافذة الـ Rate Limit ثم إرسال طلب جديد.

![16](./screenshots/16-postman-429-rate-limit-exceeded-send-otp.png)

### فشل المصادقة مع البريد (`500` / `535-5.7.8 BadCredentials`)
* **السبب:** استخدام كلمة مرور عادية بدل `Google App Password` (16 حرفًا) مع بعض القيم المكررة أو الناقصة في `.env`.
* **الحل:** تنظيف `.env` وتفعيل `Dev Mock Email` في `utils/sendEmail.js`، فظهر الكود `838409` في الـ Terminal وعاد `send-otp` بحالة `201 Created`.

![17](./screenshots/17-postman-500-gmail-smtp-535-bad-credentials-send-otp.png)  
![18](./screenshots/18-postman-500-gmail-smtp-535-bad-credentials-repeat.png)  
![21](./screenshots/21-terminal-dev-mock-email-otp-838409-and-201-send-otp.png)  
![23](./screenshots/23-terminal-full-send-otp-recovery-to-201-dev-mock-838409.png)  
![24](./screenshots/24-vscode-terminal-dev-mock-email-masked-and-source-control-5.png)  
![27](./screenshots/27-postman-201-created-otp-sent-amany-arafa-nov29.png)

### حفظ طلب التسجيل المؤقت في MongoDB (`otps`)
* **السبب:** الحاجة لتخزين بيانات المستخدم المؤقتة وكود الـ `OTP` المشفّر ومدة الصلاحية (`expiresAt`) قبل تأكيد البريد.
* **الحل:** التحقق من مستند `otps` في MongoDB Compass والتأكد من وجود الحقول (`email`, `otp` مشفر، `expiresAt`, `purpose: "register"`, `userData`, `attempts`).

![22](./screenshots/22-compass-otps-collection-amany-arafa-nov29-hashed-otp.png)

### خطأ المسار (`404 Not Found` على `/auth/auth/register/verify-otp`)
* **السبب:** إرسال طلب التحقق على `/auth/auth/register/verify-otp` بينما المسار الفعلي في `routes/auth.routes.js` هو `/auth/verify-otp` (تحت `/auth`).
* **الحل:** تصحيح مسار التحقق في Postman ليطابق الراوتر الفعلي في المشروع.

![25](./screenshots/25-postman-404-auth-auth-register-verify-otp.png)  
![26](./screenshots/26-terminal-send-otp-201-and-verify-otp-404-in-vscode.png)  
![28](./screenshots/28-vscode-terminal-send-otp-201-masked-and-auth-routes-selected.png)

### تأكيد كود التحقق وإنشاء الحساب (`916844` — `201 Created`)
* **السبب:** ضرورة إدخال كود التحقق الصحيح قبل انتهاء صلاحية الـ 5 دقائق لإنشاء الحساب النهائي.
* **الحل:** إرسال طلب التحقق بكود `916844` بنجاح (`201 Created`) وتأكيد الحساب في مجموعة `users`.

![29](./screenshots/29-postman-201-created-otp-sent-with-phone-amany-arafa-nov29.png)  
![30](./screenshots/30-postman-201-created-verify-otp-916844-account-created.png)  
![31](./screenshots/31-terminal-end-to-end-send-otp-and-verify-otp-201-916844.png)  
![32](./screenshots/32-postman-201-created-verify-otp-916844-confirmed.png)
## 3. Verified Outcome

OTP verification succeeded with `201 Created`, and `amany_arafa_nov29` was verified in the `users` collection with `isVerified: true` and a `bcrypt`-hashed password.


---

## 3. النتيجة النهائية وتأكيد MongoDB

نجح التحقق من البريد وإنشاء الحساب (`201 Created`)، وتم تأكيد حساب `amany_arafa_nov29` في مجموعة `users` مع `isVerified: true` وكلمة مرور مشفرة بـ `bcrypt`.

![33](./screenshots/33-compass-users-collection-isverified-true-after-verify-otp.png)
<<<<<<< HEAD
=======
## 3. Verified Outcome

OTP verification succeeded with `201 Created`, and `amany_arafa_nov29` was verified in the `users` collection with `isVerified: true` and a `bcrypt`-hashed password.

>>>>>>> 3d693fc (docs(qa): add login QA reports and update screenshots)
![33](./screenshots/33-compass-users-collection-isverified-true-after-verify-otp.png)  
![31-2](./screenshots/31-terminal-end-to-end-send-otp-and-verify-otp-201-916844%20(2).png)  
![32-2](./screenshots/32-postman-201-created-verify-otp-916844-confirmed%20(2).png)  
![32-3](./screenshots/32-postman-201-created-verify-otp-916844-confirmed%20(3).png)
---

## 4. توصيات لأصحاب التراك (`Track Owners`)

1. توحيد مسارات التسجيل أو توثيق مسارات `send-otp` و`verify-otp` بوضوح في دليل الـ API.
2. إضافة `OTP_SECRET` إلى ملف `.env.example` في المستودع.
3. الإبقاء على `Dev Mock Email` في `utils/sendEmail.js` لبيئة التطوير مع الحفاظ على الإرسال الحقيقي في الإنتاج.
---

**By Amani Arafa** *(أماني عرفة)*
