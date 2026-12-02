<div dir="rtl">

# 🛡️ تقرير اختبار الجودة الشامل (QA Test Report): مسار جلب بيانات المستخدم الحالي (`GET /auth/auth/me`)

> **توثيق اختبارات ضمان الجودة والتكامل**  
> **المشروع:** `e-commerce-backend-track11` | **فرع العمل:** `feature/track-11-testing`

---

## 📋 1. معلومات بيئة الاختبار

| البند | التفاصيل |
| :--- | :--- |
| **مهندسة الجودة** | أماني عرفة (Amany Arafa) |
| **نقطة النهاية** | `GET http://localhost:5000/auth/auth/me` |
| **الخادم المحلي** | `Node.js / Express` يعمل على المنفذ `5000` |
| **قاعدة البيانات** | `MongoDB (127.0.0.1)` |
| **أدوات الاختبار** | Postman & VS Code Terminal |
| **الحالة النهائية** | **ناجح بالكامل (PASSED ✅)** |

---

## 🎯 2. أهداف الاختبار ونطاقه

- **المصادقة والتحكم في الوصول:** التأكد من رفض الطلبات غير المصرح بها التي لا تحتوي على `Bearer Token` صالح.
- **دقة البيانات:** التحقق من استرجاع بيانات الملف الشخصي للمستخدم بدقة عند إرفاق رمز JWT صالح.
- **تدقيق الامتثال الأمني:** فحص استجابة JSON للتأكد من استبعاد الحقول الحساسة (`password`، `tokens`، `refreshToken`) تماماً.

---

## 📊 3. ملخص حالات الاختبار

| معرف الاختبار | سيناريو الاختبار | نوع الطلب | النتيجة المتوقعة | النتيجة الفعلية | الحالة | لقطة الإثبات |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`TC-ME-01`** | جلب البيانات بدون توكن (`No Auth`) | `GET /auth/auth/me` | `401 Unauthorized` مع رسالة رفض الوصول | `401 Unauthorized` (`"Authorization token is required"`) | **PASS ✅** | ![TC-ME-01 خطأ 401 بدون توكن](./screenshots/TC-ME-01-GET-auth-me-401-unauthorized.png) |
| **`TC-ME-02`** | جلب البيانات بتوكن صالح (`Bearer Token`) | `GET /auth/auth/me` | `200 OK` + بيانات الحساب بدون `password` | `200 OK` واسترجاع بيانات `amany_arafa_nov29` بأمان | **PASS ✅** | ![TC-ME-02 نجاح 200 OK](./screenshots/TC-ME-02-GET-auth-me-200-ok.png) |

---

## 🔍 4. قصة التنفيذ التفصيلية خطوة بخطوة

### 🔹 أولاً: تشغيل الخادم المحلي واختبار الحالة السلبية (`TC-ME-01` — بدون مصادقة)
1. تم تشغيل الخادم المحلي داخل VS Code Terminal بالأمر `npm run dev` والتأكد من نجاح اتصال قاعدة البيانات بظهور رسالة `MongoDB Connected: 127.0.0.1` وتشغيل السيرفر على المنفذ `5000`.
2. تم فتح برنامج Postman وإرسال طلب `GET` إلى `http://localhost:5000/auth/auth/me` مع ضبط تبويب المصادقة `Authorization` على وضع `No Auth`.
3. **النتيجة المتوقعة:** رفض الطلب فوراً بكود `401 Unauthorized`.
4. **النتيجة الفعلية:** استجاب الخادم بكود `401 Unauthorized` خلال `377 ms` وحجم استجابة `317 B` مع الرسالة التالية:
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