
<div dir="rtl">

# 🚪 تقرير اختبارات ضمان الجودة — تسجيل الخروج (`Logout`)

> **توثيق اختبارات ضمان الجودة والتكامل — Track 11**  
> **المشروع:** `e-commerce-backend-track11` | **التاريخ:** 2 ديسمبر 2026  
> **المسار المختبر:** `DELETE /auth/auth/logout` | **بيئة الاختبار:** Node.js, Express, MongoDB (`127.0.0.1`), Postman & VS Code Terminal

---

## 🎯 1. الهدف من الاختبار ونطاقه
التحقق من سلوك نقطة النهاية الخاصة بتسجيل الخروج (`DELETE /auth/auth/logout`) والتأكد من:
* رفض الطلبات غير المصرح بها التي لا تحتوي على `Bearer Token`.
* رفض التوكنات غير الصالحة أو المنتهية الصلاحية عبر وسيط المصادقة (`Auth Middleware`).
* إتمام تسجيل الخروج بنجاح (`200 OK`) عند تمرير توكن جديد وسليم تم توليده بعد تسجيل الدخول.
* التأكد من عدم قبول طريقة `DELETE` على مسار الدخول (`DELETE /auth/auth/login`).

---

## 📊 2. مصفوفة النتائج المتوقعة مقابل الفعلية

| معرف الحالة | المسار والطريقة | السيناريو المختبر | النتيجة المتوقعة | النتيجة الفعلية | الحالة |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-LOGOUT-01` | `DELETE /auth/auth/logout` | إرسال الطلب بدون توكن (`No Auth`) | رفض الوصول بكود `401 Unauthorized` | `401 Unauthorized` (`"Authorization token is required"`) | **PASS ✅** |
| `TC-LOGOUT-02` | `DELETE /auth/auth/logout` | إرسال الطلب بتوكن غير صالح أو منتهي | رفض الجلسة بكود `401 Unauthorized` | `401 Unauthorized` (`"Unauthorized"`) | **PASS ✅** |
| `TC-LOGOUT-03` | `DELETE /auth/auth/login` | إرسال طريقة `DELETE` على مسار تسجيل الدخول | رفض المسار بكود `404 Not Found` | `404 Not Found` (`"Can't find this route: /auth/auth/login"`) | **PASS ✅** |
| `TC-LOGOUT-04` | `DELETE /auth/auth/logout` | إرسال الطلب بتوكن طازج وسليم بعد `login` | إنهاء الجلسة بنجاح بكود `200 OK` | `200 OK` (`"Success LogOut"`) | **PASS ✅** |

---

## ✅ 3. ما تم إثباته في اختبار `Logout`
* حماية مسار `DELETE /auth/auth/logout` بحيث لا يُسمح بتنفيذه إلا بوجود توكن مصادقة معتبر.
* إرجاع رسالة واضحة ومحددة عند غياب التوكن (`"Authorization token is required"`) وعند عدم صلاحية التوكن (`"Unauthorized"`).
* نجاح إنهاء الجلسة بالكامل وإرجاع `"Success LogOut"` بكود `200 OK` عند استخدام توكن جديد صالح بعد نجاح `POST /auth/auth/login`.

---

## ⚠️ 4. الملاحظات والتوصيات
* التأكد في الواجهة الأمامية من إرسال التوكن بصيغة `Bearer <token>` وحذفه من التخزين المحلي (`localStorage` / `sessionStorage`) فور استلام استجابة `200 OK`.
* التأكد من استخدام المسار والطريقة الصحيحة (`DELETE /auth/auth/logout`) وتجنب استدعاء `DELETE` على `/auth/auth/login`.

---

## 📎 5. الدلائل والشواهد
* لقطات استجابات **Postman** الموثقة لأكواد الحالة `401 Unauthorized`، `404 Not Found`، و `200 OK` (`"Success LogOut"`).
* سجلات **VS Code Terminal** أثناء تشغيل الخادم المحلي وربطه بقاعدة البيانات `MongoDB Connected: 127.0.0.1`.




---
## 📎 جدول توثيق الشواهد والروابط

| الرقم | اسم الملف | وصف الدليل | رابط الصورة في المستودع |
| :--- | :--- | :--- | :--- |
| 1 | `01-auth-login-200-ok.png` | إرسال طلب تسجيل دخول مع بيانات الحساب وكلمة المرور الجديدة واستلام استجابة ناجحة برمز حالة مئتان مع رمز تحقق جديد | [01-auth-login-200-ok.png](./screenshots/01-auth-login-200-ok.png) |
| 2 | `02-terminal-server-start-and-login-200.jpg` | الانتقال إلى مجلد المشروع وتشغيل الخادم مع تأكيد اتصال قاعدة البيانات المحلية وتسجيل نجاح طلب الدخول برمز حالة مئتان | [02-terminal-server-start-and-login-200.jpg](./screenshots/02-terminal-server-start-and-login-200.jpg) |
| 3 | `03-auth-login-delete-404-not-found.png` | إرسال طلب حذف على مسار تسجيل الدخول مع بيانات الحساب واستلام استجابة خطأ برمز حالة أربعمئة وأربعة وتفاصيل كائن الخطأ | [03-auth-login-delete-404-not-found.png](./screenshots/03-auth-login-delete-404-not-found.png) |
| 4 | `04-terminal-login-200-and-delete-404.jpg` | استمرار تشغيل الخادم على فرع التوثيق مع اتصال قاعدة البيانات وتسجيل نجاح طلب الدخول برمز مئتان ورفض طلب الحذف برمز أربعمئة وأربعة | [04-terminal-login-200-and-delete-404.jpg](./screenshots/04-terminal-login-200-and-delete-404.jpg) |
| 5 | `05-auth-logout-200-ok.png` | إرسال طلب تسجيل الخروج مع تمرير رمز المصادقة واستلام استجابة ناجحة برمز حالة مئتان ورسالة نجاح تسجيل الخروج | [05-auth-logout-200-ok.png](./screenshots/05-auth-logout-200-ok.png) |
| 6 | `06-terminal-login-delete-and-logout-200.jpg` | استمرار تشغيل الخادم على فرع التوثيق وتسجيل ثلاثة طلبات متتالية هي نجاح الدخول برمز مئتان ورفض الحذف برمز أربعمئة وأربعة ونجاح الخروج برمز مئتان | [06-terminal-login-delete-and-logout-200.jpg](./screenshots/06-terminal-login-delete-and-logout-200.jpg) |

* **الأدوات والمشروع والتراك:** `Postman`، `VS Code`، `MongoDB`، `e-commerce-backend-track11`، `Track 11`
----------------------
<p align="center">
  <strong>✨ إعداد: أماني عرفة | By: Amany Arafa ✨</strong><br>
  <em>مهندسة ضمان الجودة واختبار التكامل — QA &amp; Integration Testing (Track 11)</em>
</p>

</div>
```[cite: 12, 13, 18, 19, 20, 21, 22, 23]

---

