class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:4000', // Android emulator -> host localhost
  );

  // Locked push data payload `type` keys (matches docs/PUSH_AND_API_CONTRACT.md)
  static const String pushLocationPing = 'LOCATION_PING';
  static const String pushSharedAlarm = 'SHARED_ALARM';
  static const String pushSosAlert = 'SOS_ALERT';
  static const String pushSosResolved = 'SOS_RESOLVED';
  static const String pushForceLogoutWipe = 'FORCE_LOGOUT_WIPE';
  static const String pushPlanUpdated = 'PLAN_UPDATED';
}
