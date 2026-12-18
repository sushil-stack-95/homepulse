import 'dart:async';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/l10n/strings.dart';

class SosAndSafetyScreen extends StatefulWidget {
  const SosAndSafetyScreen({
    super.key,
    required this.strings,
    this.activeIncidentId,
    required this.onTriggerSos,
    required this.onResolveSos,
    required this.onStartTrip,
  });

  final AppStrings strings;
  final String? activeIncidentId;
  final Future<String> Function() onTriggerSos;
  final Future<String> Function() onResolveSos;
  final Future<String> Function(String destinationLabel) onStartTrip;

  @override
  State<SosAndSafetyScreen> createState() => _SosAndSafetyScreenState();
}

class _SosAndSafetyScreenState extends State<SosAndSafetyScreen> {
  Timer? _countdownTimer;
  int _countdown = 0;

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  void _startCountdown() {
    if (widget.activeIncidentId != null || _countdown > 0) return;
    setState(() => _countdown = 3);
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (t) async {
      if (_countdown <= 1) {
        t.cancel();
        setState(() => _countdown = 0);
        _toast(await widget.onTriggerSos());
      } else {
        setState(() => _countdown--);
      }
    });
  }

  void _cancelCountdown() {
    _countdownTimer?.cancel();
    setState(() => _countdown = 0);
  }

  Future<void> _openDialer(String number) async {
    final uri = Uri(scheme: 'tel', path: number);
    if (await canLaunchUrl(uri)) await launchUrl(uri);
  }

  Future<void> _assistedSms() async {
    final uri = Uri(
      scheme: 'sms',
      queryParameters: {'body': 'HomePulse SOS: I need urgent help. Please call me right away.'},
    );
    if (await canLaunchUrl(uri)) await launchUrl(uri);
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final sosActive = widget.activeIncidentId != null;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: sosActive ? const Color(0xFF991B1B) : const Color(0xFFDC2626),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              children: [
                const Icon(Icons.sos, color: Colors.white, size: 56),
                const SizedBox(height: 8),
                Text(
                  sosActive
                      ? 'SOS ALERT ACTIVE'
                      : _countdown > 0
                          ? 'Sending SOS in $_countdown...'
                          : 'Emergency SOS',
                  style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 6),
                Text(
                  sosActive
                      ? 'Incident: ${widget.activeIncidentId!.substring(0, 8)}…'
                      : 'Overrides paused sharing & alerts your circle (Idempotent API).',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white70, fontSize: 12),
                ),
                const SizedBox(height: 16),
                if (sosActive)
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: Colors.white, foregroundColor: Colors.green.shade800),
                    onPressed: () async => _toast(await widget.onResolveSos()),
                    child: const Text("I'm Safe — Resolve SOS"),
                  )
                else if (_countdown > 0)
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: Colors.white, foregroundColor: Colors.black),
                    onPressed: _cancelCountdown,
                    child: const Text('Cancel'),
                  )
                else
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: Colors.white, foregroundColor: const Color(0xFFDC2626)),
                    onPressed: _startCountdown,
                    child: const Text('Start 3-Sec Countdown'),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(onPressed: () => _openDialer('112'), icon: const Icon(Icons.call), label: const Text('Call 112')),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: OutlinedButton.icon(onPressed: _assistedSms, icon: const Icon(Icons.sms), label: const Text('Assisted SMS')),
            ),
          ],
        ),
        const SizedBox(height: 16),
        Card(
          child: ListTile(
            leading: const Icon(Icons.directions_walk, color: Color(0xFF0F766E)),
            title: const Text('Walk With Me (Live Trip — Pro)'),
            subtitle: const Text('Starts live trip session with ETA overdue alert'),
            trailing: ElevatedButton(
              onPressed: () async => _toast(await widget.onStartTrip('Home')),
              child: const Text('Start'),
            ),
          ),
        ),
        const SizedBox(height: 12),
        const Card(
          child: Padding(
            padding: EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Offline Emergency Medical Card', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                SizedBox(height: 8),
                Text('Blood Group: O+  ·  Allergies: None listed', style: TextStyle(fontSize: 13)),
                Text('Doctor / Emergency Contact: Saved locally (offline access)', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),
        Text(widget.strings.emergencyDisclaimer, textAlign: TextAlign.center, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
      ],
    );
  }
}
