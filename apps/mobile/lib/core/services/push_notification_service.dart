import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import '../config/app_config.dart';

/// Top-level background handler required by firebase_messaging.
@pragma('vm:entry-point')
Future<void> homePulseBackgroundMessageHandler(RemoteMessage message) async {
  try {
    if (Firebase.apps.isEmpty) {
      await Firebase.initializeApp();
    }
  } catch (_) {}
  final type = message.data['type'];
  if (type == AppConfig.pushLocationPing) {
    debugPrint('[FCM BG] LOCATION_PING received — trigger one-shot FusedLocation fetch.');
  } else if (type == AppConfig.pushForceLogoutWipe) {
    debugPrint('[FCM BG] FORCE_LOGOUT_WIPE received — mark local session wiped.');
  }
}

class PushNotificationService {
  PushNotificationService._();
  static final PushNotificationService instance = PushNotificationService._();

  bool _initialized = false;
  String? lastToken;

  bool get isLive => _initialized;

  Future<bool> initialize({
    required void Function(Map<String, dynamic> data) onDataPush,
    required void Function(String newToken) onTokenRefresh,
  }) async {
    if (_initialized) return true;
    try {
      if (Firebase.apps.isEmpty) {
        // Uses google-services.json (Android) / GoogleService-Info.plist (iOS)
        // Generate firebase_options.dart with `flutterfire configure` for Web too.
        await Firebase.initializeApp();
      }
      FirebaseMessaging.onBackgroundMessage(homePulseBackgroundMessageHandler);

      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
        criticalAlert: false, // Reserve Critical Alerts strictly for SOS entitlement
      );

      lastToken = await messaging.getToken();
      if (lastToken != null && lastToken!.isNotEmpty) {
        onTokenRefresh(lastToken!);
      }

      messaging.onTokenRefresh.listen(onTokenRefresh);
      FirebaseMessaging.onMessage.listen((msg) => onDataPush(msg.data));
      FirebaseMessaging.onMessageOpenedApp.listen((msg) => onDataPush(msg.data));

      _initialized = true;
      debugPrint('[FCM] Live initialized. Token length=${lastToken?.length ?? 0}');
      return true;
    } catch (e) {
      debugPrint('[FCM] Running in fallback/dry-run mode (configure Firebase keys to enable): $e');
      return false;
    }
  }
}
