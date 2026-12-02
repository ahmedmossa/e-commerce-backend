# تقرير اختبار التكامل والجودة (QA) — اختبار Auth OTP لتغيير كلمة المرور

* **المشروع:** `e-commerce-backend-track11`
* **الفرع (Branch):** `feature/track-11-testing`
* **بيئة الاختبار:** `http://localhost:5000` | **قاعدة البيانات:** `MongoDB (127.0.0.1)` | **أداة الاختبار:** Postman & VS Code Terminal
* **تاريخ الاختبار:** 1 ديسمبر 2026
* **الحالة النهائية:** ناجح بالكامل (Passed)

![توليد تقرير الجودة وتشغيل الخادم](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/slide-02-qa-report-generation-and-server-startup.jpg?raw=true)

---

## 1. نطاق الاختبار والهدف منه (Test Scope)

اختبار التكامل والجودة (Integration & QA Testing) لمسار **Auth OTP** الخاص بتغيير كلمة المرور والمكوّن من مرحلتين متتابعتين:

1. **إرسال كود التحقق (Send OTP):** `POST /auth/auth/change-password/send-otp`
2. **تأكيد الكود وتحديث كلمة المرور (Verify OTP & Update Password):** `PATCH /auth/auth/change-password/verify-otp`

وشمل الفحص:
* مصادقة المستخدم عبر `Auth Middleware` باستخدام `Bearer Token`.
* التحقق من صحة المدخلات والحقول وحماية المسارات وتحديد معدل الطلبات (`rate limiting`).
* التحقق من كلمة المرور الحالية، وتوليد رمز OTP من 6 أرقام بصلاحية 5 دقائق في وضع التطوير (`[DEV MOCK EMAIL]`)، وتحديث كلمة المرور بنجاح بعد التحقق من الرمز.

---

## 2. تفاصيل المسارات المختبرة (Endpoints Specification)

| المرحلة | الطريقة (`Method`) | المسار (`Endpoint`) | المصادقة | المدخلات / المعطيات المختبرة | النتيجة المحققة | لقطة الإثبات |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. إرسال الـ OTP** | `POST` | `/auth/auth/change-password/send-otp` | `Bearer Token` | `currentPassword` | `200 OK` + إرسال OTP من 6 أرقام بصلاحية 5 دقائق | ![نجاح إرسال رمز التحقق](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-200-ok-send-otp-success.png?raw=true) |
| **2. تأكيد الـ OTP وتغيير الباسورد** | `PATCH` | `/auth/auth/change-password/verify-otp` | `Bearer Token` | `otp` (`"434679"`) + `newPassword` (`"NewStrongPassword123!"`) | `200 OK` + تحديث كلمة المرور وطلب إعادة تسجيل الدخول | ![نجاح تأكيد الكود وتغيير كلمة المرور](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-200-ok-verify-otp-password-changed.png?raw=true) |

---

## 3. سجل تنفيذ حالات الاختبار (Test Execution Log)

### أولاً: حالات الاختبار السلبية والتحقق من الحماية (Negative & Security Cases)

| الحالة | السيناريو المختبر | الطلب المرسل | النتيجة الفعلية | التقييم | لقطة الإثبات |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | إرسال طلب بطريقة `GET` على مسار `/send-otp` مع قيمة تجريبية لكلمة المرور الحالية | `GET /auth/auth/change-password/send-otp` | `404 Not Found` — `"Can't find this route: /auth/auth/change-password/send-otp"` | **Pass** | ![خطأ 404 مع GET على send-otp](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-404-get-send-otp.png?raw=true) |
| **TC-02** | إرسال طلب `POST` على `/send-otp` مع `currentPassword` في الـ `Body` بدون إرفاق التوكن | `POST /auth/auth/change-password/send-otp` (بدون Token) | `401 Unauthorized` — `"Authorization token is required"` | **Pass** | ![خطأ 401 لغياب التوكن](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-401-missing-token-send-otp-body.png?raw=true) |
| **TC-03** | إرسال طلب `POST` على `/send-otp` مع `Bearer Token` صالح وكلمة مرور حالية غير مطابقة | `POST /auth/auth/change-password/send-otp` | `401 Unauthorized` — `"Current password is incorrect"` | **Pass** | ![خطأ 401 لكلمة مرور حالية خاطئة](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-401-incorrect-current-password-send-otp.png?raw=true) |
| **TC-04** | محاولات تحقق سابقة غير مطابقة على `/verify-otp` أثناء تتبع السجل في الطرفية | `PATCH /auth/auth/change-password/verify-otp` | تسجيل استجابات `401` و `400` في سجل الطرفية قبل تأكيد الكود الصحيح | **Pass** | ![سجل استجابات التحقق في الطرفية](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-port5000-restart-otp-885224-verify-401.png?raw=true) |

### ثانياً: حالات الاختبار الإيجابية (Positive End-to-End Flow)

1. **نجاح إرسال كود التحقق (`POST /auth/auth/change-password/send-otp`):**
   * إرفاق `Bearer Token` صالح وإرسال الطلب، فاستجاب الخادم بـ **`200 OK`** (`"success": true` و `"message": "OTP sent successfully. Please check your email."`).
   * ظهرت في الطرفية رسالة `[DEV MOCK EMAIL]` متضمنة رمز التحقق الأول (`885224`) ورمز التحقق الثاني (`434679`) بصلاحية 5 دقائق.
   * ![نجاح إرسال رمز التحقق](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-200-ok-send-otp-success.png?raw=true)
   * ![سجل توليد رمز التحقق في الطرفية](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-port5000-restart-otp-885224-200ok.png?raw=true)

2. **نجاح تأكيد الكود وتحديث كلمة المرور (`PATCH /auth/auth/change-password/verify-otp`):**
   * إرسال الكود الصحيح `"434679"` مع `"newPassword": "NewStrongPassword123!"`، فاستجاب الخادم بـ **`200 OK`** (`"success": true` و `"message": "Password has been changed successfully. Please log in again with your new password."`).
   * ظهر في سجل الطرفية نجاح الطلب النهائي على `PATCH /auth/auth/change-password/verify-otp` برقم `200`.
   * ![نجاح تأكيد الكود وتغيير كلمة المرور](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-200-ok-verify-otp-password-changed.png?raw=true)
   * ![السجل الكامل لنجاح المسار](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-change-password-full-flow-200ok.png?raw=true)

---

## 4. الأعطال التي تمت مواجهتها وكيفية حلها (Issues & Resolutions)

| العطل / المشكلة | السبب | الحل الذي تم | لقطة الإثبات |
| :--- | :--- | :--- | :--- |
| **تعارض المنفذ (`EADDRINUSE` على Port `5000` و `ERR_SERVER_NOT_RUNNING`)** | وجود عملية `node.exe` سابقة (`PID 23408`) حاجزة المنفذ `5000` في الخلفية | إنهاء العملية العالقة عبر `taskkill /F /IM node.exe` ثم إعادة تشغيل الخادم بأمر `node server.js` وتأكيد اتصال `MongoDB` على `127.0.0.1` | ![خطأ تعارض المنفذ في الطرفية](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/track11-qa-report-and-server-startup.png?raw=true) ![إنهاء العملية وإعادة تشغيل الخادم](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-port5000-restart-and-initial-logs.png?raw=true) |
| **`404 Not Found` (`Can't find this route`)** | إرسال الطلب بطريقة `GET` بدلاً من `POST` على `/auth/auth/change-password/send-otp` | ضبط طريقة الطلب على `POST` وتوجيهه إلى المسار الصحيح `/auth/auth/change-password/send-otp` | ![خطأ 404 مع GET](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-404-get-send-otp.png?raw=true) ![شريحة توضيح 404](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/slide-03-postman-404-get-send-otp.jpg?raw=true) |
| **`401 Unauthorized` (`Authorization token is required`)** | إرسال الطلب دون إرفاق التوكن في `Bearer Token` | تفعيل `Bearer Token` في تبويب `Authorization` وإرفاق التوكن الصالح | ![خطأ 401 لغياب التوكن](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-401-missing-token-send-otp-body.png?raw=true) |
| **`401 Unauthorized` (`Current password is incorrect`)** | إدخال قيمة غير مطابقة لكلمة المرور الحالية المخزنة | تصحيح قيمة كلمة المرور الحالية وإرسال الطلب مع توكن صالح للوصول إلى `200 OK` | ![خطأ 401 لكلمة المرور الحالية](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/postman-401-incorrect-current-password-send-otp.png?raw=true) ![سجل الطرفية للطلبات](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/vscode-terminal-port5000-restart-and-401-logs.png?raw=true) |

---

## 5. الخلاصة والتوصيات (Conclusion & Next Steps)

* **الوضع الحالي:** تم التحقق من ميزة **Auth OTP — Change Password** بنجاح من البداية للنهاية؛ حيث تم إرسال كود الـ OTP (`200 OK`) وتأكيده وتحديث كلمة المرور (`200 OK`) مع التحقق من سلوك المسارات المحمية والرفض السليم للطلبات غير المصرح بها أو غير المطابقة.
* **الخطوات المقترحة لإغلاق التوثيق:**
  1. التأكد من نسخ جميع الصور داخل `docs/QA-Documentation/screenshots/` ورفعها على فرع `feature/track-11-testing`.
  2. إرفاق لقطة من `MongoDB Compass` لتأكيد تحديث بيانات المستخدم وتصفير حقول الـ OTP، ولقطة لتسجيل الدخول بكلمة المرور الجديدة (`POST /auth/auth/login`).
  ![التحقق من تحديث كلمة المرور وتصفير الجلسات في MongoDB Compass](https://github.com/ahmedmossa/e-commerce-backend/blob/feature/track-11-testing/docs/QA-Documentation/screenshots/mongodb-compass-user-password-updated-tokens-cleared.png?raw=true)
  ----------------------------
  ![لقطة خطأ 404 Not Found عند إرسال GET على send-otp مع قيمة تجريبية](./screenshots/slide-03-postman-404-get-send-otp.jpg)

![خطأ تعارض المنفذ EADDRINUSE و ERR_SERVER_NOT_RUNNING على المنفذ 5000](./screenshots/track11-qa-report-and-server-startup - Copy.png)

![سجل تعارض المنفذ 5000 وخطأ ERR_SERVER_NOT_RUNNING في الطرفية](./screenshots/track11-qa-report-and-server-startup.png)

![سجل الطرفية الكامل لمسار تغيير كلمة المرور حتى 200 OK](./screenshots/vscode-terminal-change-password-full-flow-200ok - Copy_2.png)

![سجل الطرفية الكامل لمسار تغيير كلمة المرور مع توليد رمز التحقق](./screenshots/vscode-terminal-change-password-full-flow-200ok_2.png)

![إنهاء العملية السابقة وإعادة التشغيل وتسجيل 401 على send-otp](./screenshots/vscode-terminal-port5000-restart-and-401-logs - Copy_2.png)

![إنهاء عملية المنفذ وإعادة تشغيل السيرفر وسجلات 401 في الطرفية](./screenshots/vscode-terminal-port5000-restart-and-401-logs_2.png)
![إنهاء العملية السابقة وإعادة التشغيل وتسجيل أولى طلبات send-otp](./screenshots/vscode-terminal-port5000-restart-and-initial-logs - Copy_2.png)

![إنهاء عملية المنفذ وبدء التشغيل وأولى سجلات send-otp](./screenshots/vscode-terminal-port5000-restart-and-initial-logs_2.png)

![إنهاء العملية السابقة وإعادة التشغيل وتسجيل ستة طلبات متتابعة](./screenshots/vscode-terminal-port5000-restart-and-six-requests-log_2.png)

![توليد رمز التحقق الأول 885224 ونجاح إرساله 200 في الطرفية](./screenshots/vscode-terminal-port5000-restart-otp-885224-200ok_2.png)

![توليد رمز التحقق الأول وتسجيل محاولة التحقق 401 في الطرفية](./screenshots/vscode-terminal-port5000-restart-otp-885224-verify-401_2.png)

![خطأ 404 Not Found عند إرسال GET على send-otp في Postman](./screenshots/postman-404-get-send-otp-v2 - Copy.png)

![خطأ 404 عند إرسال GET مع كلمة مرور تجريبية على send-otp](./screenshots/postman-404-get-send-otp-v2.png)

![توليد تقرير الجودة وتشغيل الخادم المحلي على المنفذ 5000](./screenshots/slide-02-qa-report-generation-and-server-startup - Copy.jpg)

![توليد تقرير الجودة وتشغيل الخادم وتأكيد الاتصال بقاعدة البيانات](./screenshots/slide-02-qa-report-generation-and-server-startup.jpg)

![شريحة توضيح خطأ 404 عند إرسال GET على send-otp](./screenshots/slide-03-postman-404-get-send-otp - Copy.jpg)
![سجل الطرفية الكامل لمسار تغيير كلمة المرور حتى 200 OK](./screenshots/vscode-terminal-change-password-full-flow-200ok - Copy.png)

![سجل الطرفية الكامل لمسار تغيير كلمة المرور مع توليد رمز التحقق](./screenshots/vscode-terminal-change-password-full-flow-200ok.png)

![إنهاء العملية السابقة وإعادة التشغيل وتسجيل 401 على send-otp](./screenshots/vscode-terminal-port5000-restart-and-401-logs - Copy.png)

![إنهاء عملية المنفذ وإعادة تشغيل السيرفر وسجلات 401 في الطرفية](./screenshots/vscode-terminal-port5000-restart-and-401-logs.png)

![إنهاء العملية السابقة وإعادة التشغيل وتسجيل أولى طلبات send-otp](./screenshots/vscode-terminal-port5000-restart-and-initial-logs - Copy.png)

![إنهاء عملية المنفذ وبدء التشغيل وأولى سجلات send-otp](./screenshots/vscode-terminal-port5000-restart-and-initial-logs.png)

![إنهاء العملية السابقة وإعادة التشغيل وتسجيل ستة طلبات متتابعة](./screenshots/vscode-terminal-port5000-restart-and-six-requests-log.png)

![توليد رمز التحقق الأول 885224 ونجاح إرساله 200 في الطرفية](./screenshots/vscode-terminal-port5000-restart-otp-885224-200ok.png)

![توليد رمز التحقق الأول وتسجيل محاولة التحقق 401 في الطرفية](./screenshots/vscode-terminal-port5000-restart-otp-885224-verify-401.png)

![نجاح إرسال رمز التحقق 200 OK مع Bearer Token في Postman](./screenshots/postman-200-ok-send-otp-success - Copy.png)