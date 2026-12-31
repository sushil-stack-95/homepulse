import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'core/l10n/strings.dart';
import 'core/network/api_client.dart';
import 'core/config/app_config.dart';
import 'core/services/auth_service.dart';
import 'core/services/location_service.dart';
import 'core/services/push_notification_service.dart';
import 'features/auth/login_screen.dart';
import 'features/onboarding/permission_onboarding_screen.dart';
import 'features/home/home_dashboard_screen.dart';
import 'features/home/home_map_widget.dart';
import 'features/families/family_screen.dart';
import 'features/alarms/alarms_screen.dart';
import 'features/sos/sos_screen.dart';
import 'features/profile/profile_transparency_screen.dart';
import 'features/senior_mode/senior_home_screen.dart';
import 'features/readiness/readiness_screen.dart';

void main() {
  runApp(const HomePulseApp());
}

class HomePulseApp extends StatefulWidget {
  const HomePulseApp({super.key});

  @override
  State<HomePulseApp> createState() => _HomePulseAppState();
}

class _HomePulseAppState extends State<HomePulseApp> {
  final GlobalKey<ScaffoldMessengerState> _messengerKey = GlobalKey<ScaffoldMessengerState>();
  final ApiClient _api = ApiClient();

  String _lang = 'en';
  bool _loggedIn = false;
  bool _onboarded = false;
  bool _seniorMode = false;
  int _tabIndex = 0;

  // Live synced state from NestJS Backend
  String _userId = '';
  String _userName = kDebugMode ? 'Aarav Sharma' : 'HomePulse User';
  String _countryCode = 'IN';
  String _sharingStatus = 'active';
  String? _pauseReason;
  int _readinessScore = 4;
  List<String> _readinessMissing = ['battery_optimization'];
  List<FamilySummary> _families = [];
  FamilySummary? _activeFamily;
  List<MemberRosterItem> _members = [];
  List<SafeZoneCircle> _safeZones = [];
  List<Map<String, dynamic>> _alarms = [];
  List<Map<String, dynamic>> _transparencyLogs = [];
  String? _activeSosId;
  double _lastLat = 26.8467;
  double _lastLng = 80.9462;

  String get _emergencyPhone {
    switch (_countryCode.toUpperCase()) {
      case 'US':
      case 'CA':
        return '911';
      case 'GB':
      case 'UK':
        return '999';
      default:
        return '112';
    }
  }

  void _showSnack(String message, {bool isError = false}) {
    _messengerKey.currentState?.showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? const Color(0xFFB91C1C) : const Color(0xFF0F766E),
      ),
    );
  }

  void _toggleLang() => setState(() => _lang = _lang == 'en' ? 'hi' : 'en');

  Future<void> _handleSignIn(String provider, bool _) async {
    try {
      String? name;
      String? email;
      String? idToken;

      if (provider == 'google') {
        final googleUser = await AuthService.instance.signInWithGoogle();
        if (googleUser != null) {
          name = googleUser.name;
          email = googleUser.email;
          idToken = googleUser.idToken;
        } else if (!kDebugMode) {
          final authErr = AuthService.instance.lastError;
          if (authErr != null) {
            _showSnack(
              'Google Sign-In failed. Please check Play Services & Firebase OAuth setup.',
              isError: true,
            );
          }
          return;
        }
      } else if (provider == 'apple' && !kDebugMode) {
        _showSnack('Sign in with Apple is coming soon on iOS.', isError: true);
        return;
      }

      if (email == null) {
        if (kDebugMode) {
          name = 'Aarav Sharma';
          email = 'aarav@demo.homepulse.app';
        } else {
          // Never silently fall back to a demo account in production release builds!
          _showSnack('Sign-In could not be completed. Please try again.', isError: true);
          return;
        }
      }

      final res = await _api.postIdempotent('/v1/auth/login', {
        'provider': provider,
        'name': name ?? 'HomePulse User',
        'email': email,
        'countryCode': _countryCode,
        'ageVerifiedBand': '18_plus',
        if (idToken != null) 'idToken': idToken,
      });
      final token = res['accessToken']?.toString();
      if (token != null && token.isNotEmpty) {
        await _api.saveToken(token);
        await _initPushNotifications();
        await _syncDashboardData();
      }
      if (mounted) setState(() => _loggedIn = true);
    } catch (e) {
      // In debug/widget tests allow preview; in release builds show real error and stay on login screen
      if (kDebugMode && mounted) {
        setState(() => _loggedIn = true);
      } else {
        _showSnack('Unable to sign in right now: $e', isError: true);
      }
    }
  }

  Future<void> _initPushNotifications() async {
    await PushNotificationService.instance.initialize(
      onTokenRefresh: (pushToken) async {
        try {
          final locPerm = await LocationService.instance.getBackendPermissionStatus();
          await _api.postIdempotent('/v1/user/devices/register', {
            'deviceId': 'hp_${pushToken.substring(0, pushToken.length > 16 ? 16 : pushToken.length)}',
            'platform': 'android',
            'pushToken': pushToken,
            'locationPermStatus': locPerm,
            'pushPermStatus': 'granted',
          });
        } catch (_) {}
      },
      onDataPush: (data) async {
        final type = data['type'];
        if (type == AppConfig.pushForceLogoutWipe) {
          await _handleLogout();
        } else if (type == AppConfig.pushPlanUpdated || type == AppConfig.pushSosAlert || type == AppConfig.pushSosResolved) {
          await _syncDashboardData();
        }
      },
    );
  }

  Future<void> _syncDashboardData() async {
    try {
      final me = await _api.get('/v1/user/me') as Map<String, dynamic>?;
      final user = me?['user'] as Map<String, dynamic>?;
      final readiness = me?['safetyReadiness'] as Map<String, dynamic>?;
      final famsRaw = (await _api.get('/v1/families') as List<dynamic>?) ?? [];
      final parsedFams = famsRaw
          .map((e) => e as Map<String, dynamic>)
          .map((f) => FamilySummary(
                id: f['id'].toString(),
                name: f['name'].toString(),
                planTier: f['plan_tier']?.toString() ?? 'free',
                inviteCode: f['invite_code']?.toString() ?? '',
                role: f['role']?.toString() ?? 'member',
              ))
          .toList();

      final alarmsRaw = (await _api.get('/v1/alarms') as List<dynamic>?) ?? [];
      final logsRaw = (await _api.get('/v1/transparency-logs') as List<dynamic>?) ?? [];
      final targetFam = _activeFamily ?? (parsedFams.isNotEmpty ? parsedFams.first : null);
      List<MemberRosterItem> loadedMembers = [];
      List<SafeZoneCircle> loadedZones = [];

      if (targetFam != null) {
        try {
          final memRaw = (await _api.get('/v1/families/${targetFam.id}/members') as List<dynamic>?) ?? [];
          loadedMembers = memRaw.map((e) => e as Map<String, dynamic>).map((m) => MemberRosterItem(
                membershipId: m['membership_id']?.toString() ?? '',
                userId: m['user_id'].toString(),
                name: m['name']?.toString() ?? 'Member',
                role: m['role']?.toString() ?? 'adult',
                membershipStatus: m['membership_status']?.toString() ?? 'active',
                sharingStatus: m['sharing_status']?.toString() ?? 'active',
                pauseReason: m['pause_reason']?.toString(),
                batteryPct: (m['battery_pct'] as num?)?.toInt(),
                lat: (m['lat'] as num?)?.toDouble(),
                lng: (m['lng'] as num?)?.toDouble(),
              )).toList();

          final zRaw = (await _api.get('/v1/safe-zones', query: {'familyId': targetFam.id}) as List<dynamic>?) ?? [];
          loadedZones = zRaw.map((e) => e as Map<String, dynamic>).map((z) => SafeZoneCircle(
                id: z['id'].toString(),
                name: z['name']?.toString() ?? 'Safe Zone',
                lat: (z['lat'] as num).toDouble(),
                lng: (z['lng'] as num).toDouble(),
                radiusMeters: (z['radius_meters'] as num).toDouble(),
              )).toList();
        } catch (_) {}
      }

      if (!mounted) return;
      setState(() {
        _userId = user?['id']?.toString() ?? _userId;
        _userName = user?['name']?.toString() ?? _userName;
        _countryCode = user?['country_code']?.toString() ?? _countryCode;
        _sharingStatus = user?['sharing_status']?.toString() ?? _sharingStatus;
        _pauseReason = user?['pause_reason']?.toString();
        _readinessScore = (readiness?['score'] as num?)?.toInt() ?? _readinessScore;
        _readinessMissing = ((readiness?['missingItems'] as List<dynamic>?) ?? [])
            .map((e) => e.toString())
            .toList();
        _families = parsedFams;
        _activeFamily = targetFam;
        _members = loadedMembers;
        _safeZones = loadedZones;
        _alarms = alarmsRaw.cast<Map<String, dynamic>>();
        _transparencyLogs = logsRaw.cast<Map<String, dynamic>>();
      });
    } catch (_) {
      // keep existing state cleanly
    }
  }

  Future<void> _updateStatus(Map<String, dynamic> payload) async {
    try {
      await _api.patch('/v1/user/status', payload);
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _sharingStatus = payload['sharingStatus']?.toString() ?? 'active';
      _pauseReason = payload['pauseReason']?.toString();
    });
  }

  Future<String> _pingMember(String targetUserId) async {
    if (_activeFamily == null || targetUserId.isEmpty) {
      return 'Connect backend & select a family circle to send a live ping.';
    }
    try {
      if (targetUserId == _userId) {
        final fix = await LocationService.instance.getCurrentFix();
        if (fix != null) {
          await _api.postIdempotent('/v1/location/update', {
            'lat': fix.lat,
            'lng': fix.lng,
            'accuracyM': fix.accuracyM,
            'source': 'ping',
          });
          if (mounted) {
            setState(() {
              _lastLat = fix.lat;
              _lastLng = fix.lng;
            });
          }
        }
      }
      final res = await _api.postIdempotent('/v1/location/request', {
        'familyId': _activeFamily!.id,
        'targetUserId': targetUserId,
      });
      await _syncDashboardData();
      return 'Ping status: ${res['status'] ?? 'SENT'}';
    } catch (e) {
      return 'Ping failed: $e';
    }
  }

  Future<String> _ringMember(String targetUserId) async {
    if (_activeFamily == null) return 'Select a family circle first.';
    try {
      final res = await _api.postIdempotent('/v1/safety/ring', {
        'familyId': _activeFamily!.id,
        'targetUserId': targetUserId,
      });
      return 'Ring sent! (Used today: ${res['usedToday']})';
    } catch (e) {
      return 'Ring failed: $e';
    }
  }

  Future<String> _createSafeZone(String name, int radiusMeters) async {
    if (_activeFamily == null) return 'Select a family circle first.';
    try {
      await _api.postIdempotent('/v1/safe-zones', {
        'familyId': _activeFamily!.id,
        'name': name,
        'lat': _lastLat,
        'lng': _lastLng,
        'radiusMeters': radiusMeters,
      });
      await _syncDashboardData();
      return 'Safe Zone "$name" (${radiusMeters}m) saved!';
    } catch (e) {
      return 'Safe Zone error: $e';
    }
  }

  Future<String> _triggerSos() async {
    if (_activeFamily == null) return 'Join or create a family circle first.';
    try {
      final fix = await LocationService.instance.getCurrentFix();
      final lat = fix?.lat ?? _lastLat;
      final lng = fix?.lng ?? _lastLng;
      final res = await _api.postIdempotent('/v1/sos/trigger', {
        'familyId': _activeFamily!.id,
        'lat': lat,
        'lng': lng,
      });
      setState(() {
        _lastLat = lat;
        _lastLng = lng;
        _activeSosId = res['incidentId']?.toString();
        _sharingStatus = 'active';
      });
      return 'SOS Active! Push: ${res['pushSentCount']} · Cloud SMS: ${res['cloudSmsSentCount']}';
    } catch (e) {
      return 'SOS API error (use 112 / Assisted SMS): $e';
    }
  }

  Future<String> _resolveSos() async {
    if (_activeSosId == null) return 'No active SOS.';
    try {
      await _api.postIdempotent('/v1/sos/$_activeSosId/safe-now', {});
      setState(() => _activeSosId = null);
      return 'Marked safe — SOS resolved.';
    } catch (e) {
      return 'Resolve error: $e';
    }
  }

  Future<String> _createFamily(String name) async {
    try {
      final fam = await _api.postIdempotent('/v1/families', {'name': name, 'region': 'IN'});
      await _syncDashboardData();
      return 'Created "$name" (Code: ${fam['invite_code']})';
    } catch (e) {
      return 'Create failed: $e';
    }
  }

  Future<String> _joinFamily(String code) async {
    try {
      await _api.postIdempotent('/v1/families/join', {'inviteCode': code});
      await _syncDashboardData();
      return 'Join request submitted for owner approval.';
    } catch (e) {
      return 'Join failed: $e';
    }
  }

  Future<String> _createGuestPass(String guestUserId) async {
    if (_activeFamily == null) return 'No active family.';
    try {
      await _api.postIdempotent('/v1/families/${_activeFamily!.id}/guest-pass', {'guestUserId': guestUserId});
      return '24h Guest Pass issued.';
    } catch (e) {
      return 'Guest pass failed: $e';
    }
  }

  Future<String> _leaveFamily() async {
    if (_activeFamily == null) return 'No active family.';
    try {
      await _api.postIdempotent('/v1/families/${_activeFamily!.id}/leave', {});
      await _syncDashboardData();
      return 'Left family circle.';
    } catch (e) {
      return 'Leave failed: $e';
    }
  }

  Future<String> _createAlarm(String message, bool isLoud) async {
    try {
      await _api.postIdempotent('/v1/alarms', {
        'familyId': _activeFamily?.id,
        'type': _activeFamily != null ? 'shared' : 'own',
        'message': message,
        'triggerAt': DateTime.now().add(const Duration(minutes: 30)).toUtc().toIso8601String(),
        'isLoud': isLoud,
      });
      await _syncDashboardData();
      return 'Alarm created & synced!';
    } catch (e) {
      return 'Alarm error: $e';
    }
  }

  Future<String> _respondAlarm(String alarmId, String status) async {
    try {
      await _api.patch('/v1/alarms/$alarmId/respond', {'status': status});
      return 'Alarm marked $status.';
    } catch (e) {
      return 'Response error: $e';
    }
  }

  Future<String> _approveMember(String membershipId) async {
    if (_activeFamily == null) return 'No active family.';
    try {
      await _api.postIdempotent('/v1/families/${_activeFamily!.id}/members/$membershipId/approve', {});
      await _syncDashboardData();
      return 'Member approved and added to your circle!';
    } catch (e) {
      return 'Approve failed: $e';
    }
  }

  Future<String> _declineMember(String targetUserId) async {
    if (_activeFamily == null) return 'No active family.';
    try {
      await _api.delete('/v1/families/${_activeFamily!.id}/members/$targetUserId');
      await _syncDashboardData();
      return 'Join request declined.';
    } catch (e) {
      return 'Decline failed: $e';
    }
  }

  Future<String> _createMedicine(String label, String scheduleCron, String? dosageNote, bool caregiverConsent) async {
    try {
      await _api.postIdempotent('/v1/medicine-reminders', {
        'familyId': _activeFamily?.id,
        'label': label,
        'scheduleCron': scheduleCron,
        if (dosageNote != null) 'dosageNote': dosageNote,
        'notifyCaregiversOnMiss': caregiverConsent,
      });
      return 'Medicine reminder saved ($scheduleCron).';
    } catch (e) {
      return 'Medicine error: $e';
    }
  }

  Future<String> _startTrip(String destLabel) async {
    if (_activeFamily == null) return 'Select a family first.';
    try {
      final trip = await _api.postIdempotent('/v1/trips/start', {
        'familyId': _activeFamily!.id,
        'destLat': 26.8500,
        'destLng': 80.9500,
        'destinationLabel': destLabel,
        'etaAt': DateTime.now().add(const Duration(minutes: 25)).toUtc().toIso8601String(),
      });
      return 'Walk With Me started (Trip ID: ${trip['id'].toString().substring(0, 8)}…)';
    } catch (e) {
      return 'Trip error: $e';
    }
  }

  Future<String> _exportData() async {
    try {
      await _api.get('/v1/user/export');
      return 'GDPR data export retrieved successfully.';
    } catch (e) {
      return 'Export error: $e';
    }
  }

  Future<String> _deleteAccount() async {
    try {
      await _api.delete('/v1/user/account');
      await _handleLogout();
      return 'Account scheduled for deletion (30-day recovery window).';
    } catch (e) {
      return 'Delete error: $e';
    }
  }

  Future<void> _handleLogout() async {
    try {
      await _api.postIdempotent('/v1/auth/logout', {});
    } catch (_) {}
    await AuthService.instance.signOut();
    await _api.wipeLocalSession();
    if (!mounted) return;
    setState(() {
      _loggedIn = false;
      _onboarded = false;
      _seniorMode = false;
      _tabIndex = 0;
      _families = [];
      _activeFamily = null;
      _alarms = [];
      _transparencyLogs = [];
      _activeSosId = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings(_lang);

    Widget home;
    if (!_loggedIn) {
      home = LoginScreen(
        strings: s,
        onToggleLanguage: _toggleLang,
        onSignIn: _handleSignIn,
      );
    } else if (!_onboarded) {
      home = PermissionOnboardingScreen(
        strings: s,
        onComplete: () => setState(() => _onboarded = true),
      );
    } else if (_seniorMode) {
      home = SeniorHomeScreen(
        strings: s,
        emergencyPhone: _emergencyPhone,
        onTriggerSos: () async => _triggerSos(),
        onMarkSafe: () async {
          await _resolveSos();
          if (mounted) setState(() => _seniorMode = false);
        },
      );
    } else {
      home = Builder(
        builder: (ctx) {
          void openReadiness() {
            Navigator.of(ctx).push(
              MaterialPageRoute(
                builder: (_) => ReadinessScreen(
                  score: _readinessScore,
                  missingItems: _readinessMissing,
                ),
              ),
            );
          }

          void openFamilies() {
            Navigator.of(ctx).push(
              MaterialPageRoute(
                builder: (_) => FamilyScreen(
                  activeFamily: _activeFamily,
                  members: _members,
                  onCreateFamily: _createFamily,
                  onJoinFamily: _joinFamily,
                  onApproveMember: _approveMember,
                  onDeclineMember: _declineMember,
                  onCreateGuestPass: _createGuestPass,
                  onLeaveFamily: _leaveFamily,
                ),
              ),
            );
          }

          final pages = [
            HomeDashboardScreen(
              strings: s,
              userId: _userId,
              userName: _userName,
              families: _families,
              activeFamily: _activeFamily,
              members: _members,
              safeZones: _safeZones,
              sharingStatus: _sharingStatus,
              pauseReason: _pauseReason,
              readinessScore: _readinessScore,
              readinessMissing: _readinessMissing,
              lastLat: _lastLat,
              lastLng: _lastLng,
              onSelectFamily: (f) async {
                setState(() => _activeFamily = f);
                await _syncDashboardData();
              },
              onUpdateStatus: _updateStatus,
              onPingMember: _pingMember,
              onRingMember: _ringMember,
              onCreateSafeZone: _createSafeZone,
              onOpenFamilies: openFamilies,
              onOpenReadiness: openReadiness,
            ),
            AlarmsScreen(
              strings: s,
              alarms: _alarms,
              onCreateAlarm: _createAlarm,
              onRespondAlarm: _respondAlarm,
              onCreateMedicine: _createMedicine,
            ),
            SosAndSafetyScreen(
              strings: s,
              activeIncidentId: _activeSosId,
              emergencyPhone: _emergencyPhone,
              onTriggerSos: _triggerSos,
              onResolveSos: _resolveSos,
              onStartTrip: _startTrip,
            ),
            ProfileTransparencyScreen(
              strings: s,
              userName: _userName,
              planLabel: _activeFamily?.planTier.toUpperCase() ?? 'FREE',
              familyInviteCode: _activeFamily?.inviteCode,
              transparencyLogs: _transparencyLogs,
              seniorMode: _seniorMode,
              onToggleSeniorMode: (v) => setState(() => _seniorMode = v),
              onToggleLanguage: _toggleLang,
              onOpenReadiness: openReadiness,
              onExportData: _exportData,
              onDeleteAccount: _deleteAccount,
              onLogout: _handleLogout,
            ),
          ];

          return Scaffold(
            appBar: AppBar(
              title: Text(s.appTitle, style: const TextStyle(fontWeight: FontWeight.bold)),
              backgroundColor: const Color(0xFF0F766E),
              foregroundColor: Colors.white,
              actions: [
                IconButton(
                  tooltip: 'Sync Live Data',
                  onPressed: _syncDashboardData,
                  icon: const Icon(Icons.refresh),
                ),
                TextButton(
                  onPressed: _toggleLang,
                  child: Text(_lang == 'en' ? 'हिन्दी' : 'EN', style: const TextStyle(color: Colors.white)),
                ),
              ],
            ),
            body: pages[_tabIndex],
            bottomNavigationBar: NavigationBar(
              selectedIndex: _tabIndex,
              onDestinationSelected: (i) => setState(() => _tabIndex = i),
              destinations: const [
                NavigationDestination(icon: Icon(Icons.home_rounded), label: 'Home'),
                NavigationDestination(icon: Icon(Icons.alarm_rounded), label: 'Alarms'),
                NavigationDestination(icon: Icon(Icons.sos_rounded), label: 'SOS'),
                NavigationDestination(icon: Icon(Icons.person_rounded), label: 'Profile'),
              ],
            ),
          );
        },
      );
    }

    return MaterialApp(
      scaffoldMessengerKey: _messengerKey,
      title: s.appTitle,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: const Color(0xFF0F766E),
        useMaterial3: true,
      ),
      home: home,
    );
  }
}
