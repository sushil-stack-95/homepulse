import 'package:flutter/material.dart';

class ReadinessScreen extends StatelessWidget {
  const ReadinessScreen({
    super.key,
    required this.score,
    required this.missingItems,
  });

  final int score;
  final List<String> missingItems;

  static const _labels = <String, String>{
    'location_always': 'Background Location ("Always Allow")',
    'notifications': 'Notifications Permission',
    'battery_optimization': 'Disable Battery Optimization (OEM Fix)',
    'exact_alarm': 'Exact Alarm Permission (Shared Alarms)',
    'stale_heartbeat': 'Recent App Heartbeat (< 24h)',
  };

  @override
  Widget build(BuildContext context) {
    final ready = score == 5;
    return Scaffold(
      appBar: AppBar(title: const Text('Safety Readiness Check')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              color: ready ? Colors.teal.shade50 : Colors.amber.shade50,
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  children: [
                    Text('$score / 5 Ready', style: const TextStyle(fontSize: 32, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 6),
                    Text(
                      ready
                          ? 'Your phone is ready for SOS, pings & shared alarms.'
                          : 'Fix the items below so alerts arrive reliably.',
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            ..._labels.entries.map((entry) {
              final ok = !missingItems.contains(entry.key);
              return ListTile(
                leading: Icon(
                  ok ? Icons.check_circle : Icons.warning_amber_rounded,
                  color: ok ? Colors.teal : Colors.amber.shade800,
                ),
                title: Text(entry.value),
                trailing: Text(ok ? 'OK' : 'Fix', style: TextStyle(color: ok ? Colors.teal : Colors.red)),
              );
            }),
          ],
        ),
      ),
    );
  }
}
