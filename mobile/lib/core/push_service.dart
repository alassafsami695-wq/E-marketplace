import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import 'app_state.dart';

/// معالج رسائل الخلفية (يجب أن يكون دالة عليا).
@pragma('vm:entry-point')
Future<void> firebaseBackgroundHandler(RemoteMessage message) async {
  try {
    if (Firebase.apps.isEmpty) {
      await Firebase.initializeApp();
    }
  } catch (_) {
    // لم تُضف إعدادات Firebase بعد.
  }
}

/// تهيئة الإشعارات الفورية (Firebase Cloud Messaging) بشكل «آمن»:
/// إن لم تكن ملفات إعداد Firebase (google-services.json / GoogleService-Info.plist) مضافة
/// يتم تجاهل التهيئة بصمت، وتبقى جميع الإشعارات محفوظة في قاعدة البيانات وتظهر داخل التطبيق.
Future<void> initPushNotifications(AppState state) async {
  // على الويب يلزم تمرير FirebaseOptions صراحة؛ بدون إعدادات Firebase نتخطى بأمان.
  if (kIsWeb) {
    debugPrint('FCM متوقف على الويب (لا توجد إعدادات Firebase).');
    return;
  }

  try {
    if (Firebase.apps.isEmpty) {
      await Firebase.initializeApp();
    }
    FirebaseMessaging.onBackgroundMessage(firebaseBackgroundHandler);

    final messaging = FirebaseMessaging.instance;
    try {
      await messaging.requestPermission(alert: true, badge: true, sound: true);
      await messaging.setForegroundNotificationPresentationOptions(alert: true, badge: true, sound: true);
    } catch (_) {}

    try {
      // ignore: deprecated_member_use
      final token = await messaging.getToken();
      if (token != null && token.isNotEmpty) {
        await state.saveDeviceToken(token);
      }
    } catch (_) {}

    // ignore: deprecated_member_use
    messaging.onTokenRefresh.listen((token) {
      state.saveDeviceToken(token);
    });

    // عند وصول إشعار والتطبيق مفتوح: نحدّث عدّاد الإشعارات غير المقروءة
    // (الإشعار محفوظ في قاعدة البيانات ويظهر في شاشة الإشعارات).
    FirebaseMessaging.onMessage.listen((RemoteMessage message) {
      state.refreshUnread();
    });
  } catch (e) {
    debugPrint('FCM غير مهيأ (يفضّل إضافة إعدادات Firebase لتفعيل الإشعارات الفورية): $e');
  }
}
