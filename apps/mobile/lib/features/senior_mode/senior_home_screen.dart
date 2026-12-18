import 'dart:async';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/l10n/strings.dart';

/// High-contrast, >=56dp touch target Senior Simple Mode (3 primary actions).
class SeniorHomeScreen extends StatefulWidget {
  const SeniorHomeScreen({
    super.key,
    required this.strings,
    required this.onTriggerSos,
    required this.onMarkSafe,
    this.emergencyPhone = '112',
  });

  final AppStrings strings;
  final Future<void> Function() onTriggerSos;
  final Future<void> Function() onMarkSafe;
  final String emergencyPhone;

  @override
  State<SeniorHomeScreen> createState() => _SeniorHomeScreenState();
}

class _SeniorHomeScreenState extends State<SeniorHomeScreen> {
  Timer? _holdTimer;
  bool _holding = false;

  void _startHold() {
    setState(() => _holding = true);
    _holdTimer = Timer(const Duration(seconds: 2), () async {
      setState(() => _holding = false);
      await widget.onTriggerSos();
    });
  }

  void _cancelHold() {
    _holdTimer?.cancel();
    setState(() => _holding = false);
  }

  Future<void> _callEmergency() async {
    final uri = Uri(scheme: 'tel', path: widget.emergencyPhone);
    if (await canLaunchUrl(uri)) await launchUrl(uri);
  }

  /// Assisted SMS fallback (Play Store / iOS policy compliant — opens pre-filled SMS app).
  Future<void> _openAssistedSms(String message) async {
    final uri = Uri(scheme: 'sms', queryParameters: {'body': message});
    if (await canLaunchUrl(uri)) await launchUrl(uri);
  }

  @override
  void dispose() {
    _holdTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        title: Text(s.appTitle, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold)),
        backgroundColor: const Color(0xFF0F766E),
        foregroundColor: Colors.white,
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              height: 84,
              child: ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF0F766E),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                ),
                onPressed: _callEmergency,
                icon: const Icon(Icons.call, size: 32),
                label: Text(s.callFamily, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              height: 84,
              child: ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF15803D),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                ),
                onPressed: widget.onMarkSafe,
                icon: const Icon(Icons.check_circle, size: 32),
                label: Text(s.imSafe, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
              ),
            ),
            const SizedBox(height: 28),
            Expanded(
              child: GestureDetector(
                onTapDown: (_) => _startHold(),
                onTapUp: (_) => _cancelHold(),
                onTapCancel: _cancelHold,
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  decoration: BoxDecoration(
                    color: _holding ? const Color(0xFF991B1B) : const Color(0xFFDC2626),
                    borderRadius: BorderRadius.circular(28),
                    boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 12, offset: Offset(0, 6))],
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.sos, size: 72, color: Colors.white),
                      const SizedBox(height: 12),
                      Text(
                        s.sosHold,
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: Colors.white),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            TextButton.icon(
              onPressed: () => _openAssistedSms('HomePulse SOS: Please call me, I need help.'),
              icon: const Icon(Icons.sms),
              label: const Text('Offline Assisted SMS Fallback'),
            ),
            Text(
              s.emergencyDisclaimer,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 12, color: Color(0xFF475569)),
            ),
          ],
        ),
      ),
    );
  }
}
