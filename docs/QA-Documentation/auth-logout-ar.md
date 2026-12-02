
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
4. **النتيجة الفعلية:** استجاب الخادم بكود `401 Unauthorized` خلال `377 ms` وحجم استجابة `317 B` مع الرسالة التالية:
   ```json
   {
     "success": false,
     "message": "Authorization token is required"
   }


   ## 📎 روابط لقطات الإثبات (Login & Logout)

* [01-auth-login-200-ok.png](./screenshots/01-auth-login-200-ok.png)
* [02-terminal-server-start-and-login-200.jpg](./screenshots/02-terminal-server-start-and-login-200.jpg)
* [03-auth-login-delete-404-not-found.png](./screenshots/03-auth-login-delete-404-not-found.png)
* [04-terminal-login-200-and-delete-404.jpg](./screenshots/04-terminal-login-200-and-delete-404.jpg)
* [05-auth-logout-200-ok.png](./screenshots/05-auth-logout-200-ok.png)
* [06-terminal-login-delete-and-logout-200.jpg](./screenshots/06-terminal-login-delete-and-logout-200.jpg)