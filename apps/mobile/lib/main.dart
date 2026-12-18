import 'package:flutter/material.dart';
import 'core/l10n/strings.dart';
import 'features/auth/login_screen.dart';
import 'features/onboarding/permission_onboarding_screen.dart';
import 'features/home/home_dashboard_screen.dart';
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
  String _lang = 'en';
  bool _loggedIn = false;
  bool _onboarded = false;
  bool _seniorMode = false;
  int _tabIndex = 0;

  void _toggleLang() => setState(() => _lang = _lang == 'en' ? 'hi' : 'en');

  @override
  Widget build(BuildContext context) {
    final s = AppStrings(_lang);

    Widget home;
    if (!_loggedIn) {
      home = LoginScreen(
        strings: s,
        onToggleLanguage: _toggleLang,
        onSignIn: (_, __) => setState(() => _loggedIn = true),
      );
    } else if (!_onboarded) {
      home = PermissionOnboardingScreen(
        strings: s,
        onComplete: () => setState(() => _onboarded = true),
      );
    } else if (_seniorMode) {
      home = SeniorHomeScreen(
        strings: s,
        onTriggerSos: () async {},
        onMarkSafe: () async => setState(() => _seniorMode = false),
      );
    } else {
      home = Builder(
        builder: (ctx) {
          void openReadiness() {
            Navigator.of(ctx).push(
              MaterialPageRoute(
                builder: (_) => const ReadinessScreen(
                  score: 4,
                  missingItems: ['battery_optimization'],
                ),
              ),
            );
          }

          void openFamilies() {
            Navigator.of(ctx).push(MaterialPageRoute(builder: (_) => const FamilyScreen()));
          }

          final pages = [
            HomeDashboardScreen(strings: s, onOpenFamilies: openFamilies, onOpenReadiness: openReadiness),
            AlarmsScreen(strings: s),
            SosAndSafetyScreen(strings: s),
            ProfileTransparencyScreen(
              strings: s,
              seniorMode: _seniorMode,
              onToggleSeniorMode: (v) => setState(() => _seniorMode = v),
              onToggleLanguage: _toggleLang,
              onOpenReadiness: openReadiness,
              onLogout: () => setState(() {
                _loggedIn = false;
                _onboarded = false;
                _tabIndex = 0;
              }),
            ),
          ];

          return Scaffold(
            appBar: AppBar(
              title: Text(s.appTitle, style: const TextStyle(fontWeight: FontWeight.bold)),
              backgroundColor: const Color(0xFF0F766E),
              foregroundColor: Colors.white,
              actions: [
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
