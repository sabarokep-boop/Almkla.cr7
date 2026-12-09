# تطبيق iOS (Saba Rokeb) — Saba Rokeb School

تطبيق iOS أصلي يغلّف موقع المجمع (WKWebView) ويدعم إشعارات Push (APNs).

> **ملاحظة:** بناء تطبيق iOS يتطلب Mac + Xcode + حساب Apple Developer ($99/سنة). هذا المجلد يحتوي كود Swift جاهز + تعليمات.

## خطوات البناء

1. افتح Xcode → **File → New → Project → iOS → App**.
   - Product Name: `SabaRokeb`
   - Interface: `SwiftUI`
   - Language: `Swift`
   - Bundle ID: `com.sabarokep.sabarokeb` (أو ما تختار)
   - Minimum iOS: `15.0`
2. احذف ملفات `ContentView.swift` و `SabaRokebApp.swift` الافتراضية، ثم أضف ملفات هذا المجلد (`SabaRokebApp.swift`, `ContentView.swift`, `PushManager.swift`).
3. في **Signing & Capabilities**:
   - أضف Capability: **Push Notifications**
   - أضف Capability: **Background Modes** → فعّل `Remote notifications`
4. في `Info.plist` أضف:
   - `NSAppTransportSecurity` → `NSAllowsArbitraryLoads` = NO (الموقع HTTPS، لا حاجة)
5. في Apple Developer portal:
   - أنشئ App ID مع Push Notifications
   - أنشئ APNs Key (.p8) أو شهادة
   - في Supabase / خادمك، أرسل الإشعارات عبر APNs (يتطلب خادمًا يرسل إلى APNs)
6. شغّل على جهاز/محاكي (الإشعارات لا تعمل على المحاكي — استخدم جهاز حقيقي).

## ملاحظة هامة
الإشعارات trên iOS الأصلي تتطلب خادمًا (backend) يرسل إلى APNs. هذا المشروع (GitHub Pages) ثابت (static) ولا يرسل إشعارات. لتفعيل Push في التطبيق الأصلي، تحتاج:
- خادم (Supabase Edge Function أو خادم Node) يرسل إلى APNs باستخدام APNs Key.
- أو استخدام خدمة (OneSignal, Firebase Cloud Messaging) التي تدير APNs.

الخيار الأسهل للمستخدم (بدون Mac) هو PWA (manifest + service worker) already في جذر المستودع، which works on iPhone (iOS 16.4+) after "Add to Home Screen".