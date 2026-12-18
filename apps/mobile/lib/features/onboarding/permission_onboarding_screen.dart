import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';

/// Progressive permission onboarding + Google Play Prominent Disclosure + OEM battery guide.
class PermissionOnboardingScreen extends StatefulWidget {
  const PermissionOnboardingScreen({
    super.key,
    required this.strings,
    required this.onComplete,
  });

  final AppStrings strings;
  final VoidCallback onComplete;

  @override
  State<PermissionOnboardingScreen> createState() => _PermissionOnboardingScreenState();
}

class _PermissionOnboardingScreenState extends State<PermissionOnboardingScreen> {
  int _step = 0;

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    final steps = [
      (
        icon: Icons.location_on_rounded,
        title: 'Background Location Disclosure',
        body: s.prominentLocationDisclosure,
        cta: 'I Understand & Allow',
      ),
      (
        icon: Icons.notifications_active_rounded,
        title: 'Alerts & Shared Alarms',
        body:
            'Allow notifications and Exact Alarms (SCHEDULE_EXACT_ALARM) so Emergency SOS and Shared Family Alarms ring on time.',
        cta: 'Allow Alerts',
      ),
      (
        icon: Icons.battery_saver_rounded,
        title: 'Keep Alerts Alive (Android OEM Tip)',
        body:
            'On Xiaomi, Oppo, Realme, Vivo & Samsung phones, set Battery to "No restrictions" and enable Autostart so safety pings are never killed.',
        cta: 'Finish Setup',
      ),
    ];

    final current = steps[_step];
    return Scaffold(
      appBar: AppBar(title: Text('Setup (${_step + 1}/${steps.length})')),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            LinearProgressIndicator(value: (_step + 1) / steps.length),
            const Spacer(),
            Icon(current.icon, size: 72, color: const Color(0xFF0F766E)),
            const SizedBox(height: 20),
            Text(
              current.title,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 12),
            Card(
              color: const Color(0xFFF0FDFA),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Text(current.body, style: const TextStyle(fontSize: 14, height: 1.5)),
              ),
            ),
            const Spacer(),
            SizedBox(
              height: 52,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF0F766E),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                onPressed: () {
                  if (_step < steps.length - 1) {
                    setState(() => _step++);
                  } else {
                    widget.onComplete();
                  }
                },
                child: Text(current.cta, style: const TextStyle(fontSize: 16)),
              ),
            ),
            TextButton(
              onPressed: widget.onComplete,
              child: const Text('Skip for now (reduced reliability)'),
            ),
          ],
        ),
      ),
    );
  }
}
