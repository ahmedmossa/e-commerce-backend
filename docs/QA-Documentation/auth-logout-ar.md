<div dir="rtl">

# 🚪 تقرير اختبار الجودة والتكامل: مسار تسجيل الخروج (`DELETE /auth/auth/logout`)

> **توثيق اختبارات ضمان الجودة والتكامل — المسار الحادي عشر**  
> **المشروع:** `e-commerce-backend-track11` | **فرع العمل:** `feature/track-11-docs-clean`  
> **بيئة العمل:** خادم `Node.js / Express` على المنفذ `5000`، قاعدة بيانات `MongoDB (127.0.0.1)`، أداة `Postman`، وطرفية `VS Code`

---

## 📋 1. هدف الاختبار ونطاقه

يهدف هذا الاختبار إلى التحقق من أمان وصحة مسار تسجيل الخروج (`DELETE /auth/auth/logout`) وإدارة الجلسات المرتبطة به، والتأكد من:
- حماية المسار بحيث لا يُسمح بتنفيذه إلا بوجود رمز مصادقة (`Bearer Token`) صالح ونشط.
- رفض الطلبات التي تفتقد لرمز المصادقة أو تحمل رمزاً غير صالح أو منتهي الصلاحية بكود `401 Unauthorized`.
- إنهاء الجلسة بنجاح وإرجاع استجابة `200 OK` مع رسالة `"Success LogOut"` عند إرسال طلب سليم بعد تسجيل الدخول.
- التحقق من استجابة الخادم عند إرسال طريقة طلب غير مدعومة (`DELETE`) على مسار تسجيل الدخول (`404 Not Found`).

---

## 📊 2. مصفوفة حالات الاختبار والنتائج

| رمز الاختبار | المسار وطريقة الطلب | سيناريو الاختبار | النتيجة المتوقعة | النتيجة الفعلية | الحالة |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **اختبار الدخول الأول** | `POST /auth/auth/login` | تسجيل الدخول بحساب المستخدم وكلمة المرور الجديدة للحصول على توكن جديد | استجابة ناجحة بكود `200 OK` وإرجاع `token` صالح | استجابة `200 OK` مع رسالة `"Login successful"` وتوليد توكن جديد | **ناجح ✅** |
| **اختبار الدخول الثاني** | `DELETE /auth/auth/login` | إرسال طلب من نوع `DELETE` على مسار تسجيل الدخول | رفض الطلب بكود `404 Not Found` | رفض الطلب بكود `404 Not Found` (`"Can't find this route: /auth/auth/login"`) | **ناجح ✅** |
| **اختبار الخروج الأول** | `DELETE /auth/auth/logout` | إرسال طلب تسجيل الخروج بدون تمرير توكن (`No Auth`) | رفض الطلب بكود `401 Unauthorized` | رفض الطلب بكود `401 Unauthorized` مع رسالة `"Authorization token is required"` | **ناجح ✅** |
| **اختبار الخروج الثاني** | `DELETE /auth/auth/logout` | إرسال طلب تسجيل الخروج بتوكن غير صالح أو منتهي | رفض الجلسة بكود `401 Unauthorized` | رفض الطلب بكود `401 Unauthorized` (`"Unauthorized"`) | **ناجح ✅** |
| **اختبار الخروج الثالث** | `DELETE /auth/auth/logout` | إرسال طلب تسجيل الخروج بتوكن `Bearer` نشط وسليم بعد الدخول | إنهاء الجلسة بنجاح بكود `200 OK` | استجابة ناجحة بكود `200 OK` ورسالة `"Success LogOut"` | **ناجح ✅** |

---

## 🔍 3. تفاصيل التنفيذ وما تم إثباته

1. **التحقق من الجلسة وتسجيل الدخول:** تم إرسال طلب `POST` إلى `/auth/auth/login` مع بيانات الحساب وكلمة المرور الجديدة فاستجاب الخادم بكود `200 OK` وأصدر رمز مصادقة جديد.
2. **التعامل مع طريقة طلب غير مدعومة على مسار الدخول:** عند إرسال طلب `DELETE` إلى `/auth/auth/login` أعاد الخادم `404 Not Found` بكائن خطأ منظم (`ApiError`) دون تعطل الخادم.
3. **حماية مسار تسجيل الخروج:** تم التأكد من رفض الطلبات غير المصرح بها أو ذات الرمز غير الصالح بكود `401 Unauthorized` (مثل غياب رمز التفويض).
4. **إتمام تسجيل الخروج بنجاح:** عند تمرير رمز `Bearer` السليم في طلب `DELETE /auth/auth/logout` استجاب الخادم بكود `200 OK` وأعاد `"Success LogOut"`.

---

## ⚠️ 4. ملاحظات تقنية وتوصيات

- **توحيد بادئة المسارات:** يُنصح بمراجعة تركيب مسارات المصادقة في `index.js` لتجنب تكرار المقطع `/auth/auth/...` وتسهيل التكامل مع الواجهة الأمامية.
- **تأمين إغلاق الخادم عند تعارض المنافذ:** يُفضّل التحقق من حالة تشغيل الخادم قبل استدعاء `server.close()` لتجنب أخطاء تعارض المنافذ (`EADDRINUSE` / `ERR_SERVER_NOT_RUNNING`).

---

## 📎 5. روابط لقطات الإثبات (Login & Logout)

* [01-auth-login-200-ok.png](./screenshots/01-auth-login-200-ok.png) — طلب تسجيل الدخول الناجح بكود `200 OK` وإصدار رمز جديد
* [02-terminal-server-start-and-login-200.jpg](./screenshots/02-terminal-server-start-and-login-200.jpg) — تشغيل الخادم وتأكيد اتصال قاعدة البيانات وتسجيل طلب الدخول `200`
* [03-auth-login-delete-404-not-found.png](./screenshots/03-auth-login-delete-404-not-found.png) — إرسال طلب `DELETE` على مسار الدخول واستلام خطأ `404 Not Found`
* [04-terminal-login-200-and-delete-404.jpg](./screenshots/04-terminal-login-200-and-delete-404.jpg) — سجل الطرفية لتشغيل الخادم وتسجيل دخول `200` ثم رفض `DELETE` بكود `404`
* [05-auth-logout-200-ok.png](./screenshots/05-auth-logout-200-ok.png) — إرسال طلب `DELETE` لتسجيل الخروج بتوكن `Bearer` واستلام `200 OK` مع `"Success LogOut"`
* [06-terminal-login-delete-and-logout-200.jpg](./screenshots/06-terminal-login-delete-and-logout-200.jpg) — سجل الطرفية للطلبات الثلاثة المتتالية: دخول `200`، رفض حذف `404`، وخروج `200`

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
  <strong>✨ إعداد: أماني عرفة ✨</strong><br>
  <em>مهندسة ضمان الجودة واختبار التكامل — QA &amp; Integration Testing (Track 11)</em>
</p>

</div>