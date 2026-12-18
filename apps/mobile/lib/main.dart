import 'package:flutter/material.dart';
import 'core/l10n/strings.dart';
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
  bool _seniorMode = false;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings(_lang);
    return MaterialApp(
      title: s.appTitle,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: const Color(0xFF0F766E),
        useMaterial3: true,
      ),
      home: _seniorMode
          ? SeniorHomeScreen(
              strings: s,
              onTriggerSos: () async {},
              onMarkSafe: () async {},
            )
          : Scaffold(
              appBar: AppBar(
                title: Text(s.appTitle),
                actions: [
                  TextButton(
                    onPressed: () => setState(() => _lang = _lang == 'en' ? 'hi' : 'en'),
                    child: Text(_lang == 'en' ? 'हिन्दी' : 'EN'),
                  ),
                ],
              ),
              body: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(s.tagline, style: Theme.of(context).textTheme.headlineSmall),
                    const SizedBox(height: 16),
                    SwitchListTile(
                      title: const Text('Senior Simple Mode'),
                      subtitle: const Text('Large 3-button high-contrast safety home'),
                      value: _seniorMode,
                      onChanged: (v) => setState(() => _seniorMode = v),
                    ),
                    const SizedBox(height: 12),
                    Builder(
                      builder: (ctx) => ElevatedButton.icon(
                        onPressed: () => Navigator.of(ctx).push(
                          MaterialPageRoute(
                            builder: (_) => const ReadinessScreen(
                              score: 4,
                              missingItems: ['battery_optimization'],
                            ),
                          ),
                        ),
                        icon: const Icon(Icons.verified_user),
                        label: const Text('Open Safety Readiness Check'),
                      ),
                    ),
                  ],
                ),
              ),
            ),
    );
  }
}
