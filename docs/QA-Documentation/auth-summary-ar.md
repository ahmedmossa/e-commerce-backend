<div dir="rtl">

# 🛡️ التقرير الشامل لاختبارات ضمان الجودة والتكامل — موديول المصادقة (`Auth Module`)

> **توثيق اختبارات ضمان الجودة والتكامل — Track 11**  
> **المشروع:** `e-commerce-backend-track11` | **فرع العمل:** `feature/track-11-testing`  
> **مهندسة الجودة:** أماني عرفة (Amany Arafa) | **التاريخ:** ديسمبر 2026

---

## 📋 1. نطاق الاختبار (ماذا كنا نختبر؟)

تم تنفيذ اختبارات تكامل وأمان شاملة على نقاط النهاية الخاصة بدورة حياة حساب المستخدم وإدارة الجلسات على فرع `feature/track-11-testing`، وشملت المسارات التالية:

1. **إنشاء حساب جديد وتفعيله (`Register & Verify OTP`):**
   * `POST /auth/auth/register/send-otp`
   * `POST /auth/auth/verify-otp`
2. **تسجيل الدخول وجلب بيانات الجلسة (`Login & Get Current User`):**
   * `POST /auth/auth/login`
   * `GET /auth/auth/me`
3. **تغيير كلمة المرور للمستخدم المسجل (`Change Password with OTP`):**
   * `POST /auth/auth/change-password/send-otp`
   * `PATCH /auth/auth/change-password/verify-otp`
4. **استعادة كلمة المرور عند نسيانها (`Forgot Password with OTP`):**
   * `POST /auth/auth/forgotpassword/send-otp`
   * `POST /auth/auth/forgotpassword/verify-otp`
5. **تسجيل الخروج وإبطال الجلسة (`Logout`):**
   * `DELETE /auth/auth/logout`

---

## 📊 2. مصفوفة النتائج المتوقعة مقابل الفعلية (Expected vs. Actual Results)

| المسار (Endpoint) | السيناريو المختبر | النتيجة المتوقعة | النتيجة الفعلية | التقييم |
| :--- | :--- | :--- | :--- | :--- |
| `POST /auth/auth/register/send-otp` | كلمة مرور قصيرة (`"123"`) | رفض المدخلات بكود `400 Bad Request` | `400 Bad Request` (`"password" length must be at least 8 characters long`) | **PASS ✅** |
| `POST /auth/auth/register/send-otp` | بريد إلكتروني مسجل مسبقاً | منع التكرار بكود `409 Conflict` | `409 Conflict` (`"Email already exists. Please use another email."`) | **PASS ✅** |
| `POST /auth/auth/register/send-otp` | بيانات مستخدم جديد سليمة وكاملة | قبول الطلب وتوليد رمز OTP من 6 أرقام | `201 Created` وإرسال الرمز عبر `[DEV MOCK EMAIL]` | **PASS ✅** |
| `POST /auth/auth/verify-otp` | رمز OTP غير مطابق للنمط (`"980.540"`) | رفض التنسيق بكود `400 Bad Request` | `400 Bad Request` (`fails to match the required pattern: /^[0-9]{6}$/`) | **PASS ✅** |
| `POST /auth/auth/verify-otp` | رمز OTP منتهي الصلاحية (`963477`) | رفض الرمز المنتهي بكود `400 Bad Request` | `400 Bad Request` (`"No pending registration found or it expired. Please register again."`) | **PASS ✅** |
| `POST /auth/auth/verify-otp` | رمز OTP صحيح وساري (`649516`) | تفعيل البريد وإنشاء الحساب في قاعدة البيانات | `201 Created` (`"Email verified. Account created successfully."`) | **PASS ✅** |
| `POST /auth/auth/forgotpassword/send-otp` | إرسال طلب استعادة لبريد مسجل ومفعل | استجابة `200 OK` وتوليد رمز استعادة في السجل | `200 OK` وإرسال الرمز `624925` صالح لمدة 5 دقائق | **PASS ✅** |
| `POST /auth/auth/forgotpassword/verify-otp` | إدخال الرمز الصحيح مع كلمة مرور قوية جديدة | تحديث كلمة المرور بنجاح (`200 OK`) | `200 OK` (`"Password has been reset successfully. You can now log in with your new password."`) | **PASS ✅** |
| `POST /auth/auth/login` | تسجيل الدخول بكلمة المرور الجديدة (`ResetPassword123!`) | نجاح الدخول وتوليد JWT Token جديد | `200 OK` (`"Login successful"`) وإرجاع الـ `token` | **PASS ✅** |
| `DELETE /auth/auth/logout` | إرسال الطلب بدون توكن (`No Auth`) | رفض الوصول بكود `401 Unauthorized` | `401 Unauthorized` (`"Authorization token is required"`) | **PASS ✅** |
| `DELETE /auth/auth/logout` | إرسال الطلب بتوكن منتهي أو غير صالح | رفض الجلسة بكود `401 Unauthorized` | `401 Unauthorized` (`"Unauthorized"`) | **PASS ✅** |

---

## ⚠️ 3. الأعطال والملاحظات المكتشفة أثناء الاختبار (Defects & Observations)

1. **خطأ تعارض المنفذ وإغلاق الخادم غير النشط (`EADDRINUSE` / `ERR_SERVER_NOT_RUNNING`):**
   * **الوصف:** عند محاولة تشغيل الخادم بينما توجد عملية `node.exe` سابقة تشغل المنفذ `5000`، يظهر خطأ `EADDRINUSE` متبوعاً باستثناء غير معالج في دالة الإغلاق (`Error while closing HTTP server: ERR_SERVER_NOT_RUNNING`).
2. **صلاحية رمز التحقق القصيرة (5 دقائق) وحذف التسجيل المعلّق:**
   * **الوصف:** عند تأخر إدخال كود التحقق لأكثر من 5 دقائق، يتم حذف السجل المعلّق ويطلب النظام إعادة التسجيل من البداية (`"No pending registration found or it expired. Please register again."`)، وهو سلوك أمني سليم لكنه يتطلب تنبيه المستخدم في الواجهة الأمامية بعدّاد تنازلي واضح.
3. **استجابة `401 Unauthorized` عند تمرير توكن غير صالح أو منتهي الصلاحية في `DELETE /auth/auth/logout` و `GET /auth/auth/me`:**
   * **الوصف:** عند إرسال توكن منتهي الصلاحية أو غير متطابق مع جلسة الخادم الحالية، يقوم الوسيط `Auth` برفض الطلب فوراً بكود `401 Unauthorized` (`"Unauthorized"`).
4. **استقرار الخادم أمام أخطاء استخدام المسارات وطرق الـ HTTP (Client-Side Edge Cases):**
   * **الوصف:** تم التحقق من استجابة الخادم لحالات الخطأ مثل إرسال `GET` على مسار `POST` (`/auth/auth/change-password/send-otp`) أو `DELETE` على `/auth/auth/login`، وكذلك إرسال JSON غير مكتمل الفواصل، وأثبت الخادم استقراره بإرجاع أكواد خطأ منظمة (`404 Not Found` و `400 Bad Request`) دون توقف الخادم.

---

## ✅ 4. ما الذي أثبتناه عملياً؟ (Key Proven Findings)

* **قوة التحقق من المدخلات (`Joi Validation`):** أثبتنا أن جميع قواعد التحقق تعمل بدقة؛ حيث تمنع كلمات المرور الضعيفة (أقل من 8 أحرف أو الخالية من الأحرف الكبيرة والصغيرة والأرقام والرموز)، وتمنع صيغ رموز التحقق غير المطابقة لـ 6 أرقام (`^[0-9]{6}$`)، وتلتقط أخطاء تنسيق JSON قبل الوصول إلى منطق قاعدة البيانات.
* **حماية خصوصية البريد الإلكتروني (`Anti-Enumeration`):** أثبتنا أن مسار `forgotpassword/send-otp` يُرجع رسالة موحدة (`"If the email exists, a password reset OTP will be sent."`) سواء كان الحساب مفعلاً أم غير موجود، مما يمنع المهاجمين من تخمين الإيميلات المسجلة في النظام.
* **تكامل دورة حياة الحساب وكلمة المرور (`End-to-End Flow`):** أثبتنا نجاح الدورة الكاملة بدءاً من إنشاء الحساب وتفعيله بالرمز `649516`، مروراً بإعادة تعيين كلمة المرور عبر الرمز `624925`، ووصولاً إلى تسجيل الدخول الفعلي بكلمة المرور الجديدة `ResetPassword123!` والحصول على JWT Token صالح.
* **حماية المسارات المحمية (`Auth Middleware`):** أثبتنا عدم إمكانية الوصول لمسارات `logout` أو `me` أو `change-password` بدون توكن صالح، حيث يرفض النظام الطلبات غير المصرح بها بكود `401`.

---

## 💡 5. التوصيات الموجهة لفريق التطوير (Recommendations for the Dev Team)

1. **معالجة إغلاق السيرفر عند تعارض المنفذ (`server.js`):** إضافة شرط للتحقق من أن السيرفر في حالة `listening` قبل استدعاء `server.close()` لتجنب ظهور خطأ `ERR_SERVER_NOT_RUNNING` عند حدوث `EADDRINUSE`.
2. **توحيد مسار الجذر للـ Auth (`/auth` بدلاً من `/auth/auth`):** مراجعة ربط الـ Router في `index.js` بحيث يصبح المسار `/auth/login` و `/auth/register/send-otp` بدلاً من تكرار `/auth/auth/...` لتسهيل التكامل مع فريق الواجهة الأمامية (Frontend).
3. **إضافة ميزة إعادة إرسال رمز التحقق (`Resend OTP`):** توفير مسار مخصص لإعادة إرسال كود OTP جديد في حال انتهاء مهلة الـ 5 دقائق أثناء التسجيل دون إجبار المستخدم على إعادة إدخال جميع بياناته من الصفر.
4. **عرض تنبيه واضح في الواجهة الأمامية بمدة صلاحية الكود:** إظهار مؤقت زمني مدته 5 دقائق بجانب حقل إدخال الـ OTP لتقليل محاولات الإدخال المنتهية الصلاحية.

---

## 📎 6. الدلائل والشواهد المرفقة (Evidence & Artifacts)

تم توثيق جميع الاختبارات بالأدلة التالية والمحفوظة داخل مستودع المشروع على فرع `feature/track-11-testing` تحت مجلد `docs/QA-Documentation/`:

* **لقطات استجابات Postman:** توثّق أكواد الحالة (`200 OK`، `201 Created`، `400 Bad Request`، `401 Unauthorized`، `404 Not Found`، `409 Conflict`) ونصوص الرسائل الفعلية لكل حالة اختبار.
* **سجلات طرفية الخادم (`VS Code Terminal Logs`):** توثّق زمن الاستجابة بالمللي ثانية، اتصال `MongoDB Connected: 127.0.0.1`، ومخرجات `[DEV MOCK EMAIL]` المتضمنة لرموز التحقق (`649516` للتسجيل، `624925` لاستعادة كلمة المرور، و `434679` لتغيير كلمة المرور).
* **لقطات قاعدة البيانات (`MongoDB Compass`):** تثبت إنشاء مستندات المستخدمين، وتفعيل حالة `isVerified: true`، وتشفير كلمات المرور بواسطة `bcrypt`، وإدارة مصفوفة `tokens`.
* **تقارير التوثيق التفصيلية ثنائية اللغة (`.md`):** ملفات Markdown منظمة باللغتين العربية والإنجليزية لكل مسار من مسارات المصادقة.

---

<p align="center">
  <strong>✨ By: أماني عرفة | Amany Arafa ✨</strong><br>
  <em>QA &amp; Integration Testing — Track 11</em>
</p>

</div>
---

**✨ إعداد: أماني عرفة | By: Amany Arafa ✨**  
*مهندسة ضمان الجودة واختبار التكامل — QA & Integration Testing (Track 11)*