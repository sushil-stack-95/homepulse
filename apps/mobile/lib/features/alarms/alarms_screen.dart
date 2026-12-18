import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';

class AlarmsScreen extends StatefulWidget {
  const AlarmsScreen({super.key, required this.strings});

  final AppStrings strings;

  @override
  State<AlarmsScreen> createState() => _AlarmsScreenState();
}

class _AlarmsScreenState extends State<AlarmsScreen> {
  String _selectedPreset = 'Heading home';
  bool _isLoud = true;
  bool _medicineCaregiverConsent = false;
  final List<String> _presets = const [
    'Heading home',
    'Reach this place (Pin)',
    'Call family',
    'Meal time',
    'Medicine time',
  ];

  final List<Map<String, String>> _alarms = [
    {'title': 'Ghar ke liye nikalna hai', 'type': 'Shared', 'time': '6:30 PM', 'status': 'pending'},
    {'title': 'Evening BP Medicine', 'type': 'Own (Local)', 'time': '8:00 PM', 'status': 'pending'},
  ];

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Quick Shared Alarm', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: _presets
              .map((p) => ChoiceChip(
                    label: Text(p),
                    selected: _selectedPreset == p,
                    onSelected: (_) => setState(() => _selectedPreset = p),
                  ))
              .toList(),
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Loud alarm (respects member mute toggle)'),
          value: _isLoud,
          onChanged: (v) => setState(() => _isLoud = v),
        ),
        ElevatedButton.icon(
          style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF0F766E), foregroundColor: Colors.white),
          onPressed: () {
            setState(() => _alarms.insert(0, {'title': _selectedPreset, 'type': 'Shared', 'time': 'In 30m', 'status': 'pending'}));
          },
          icon: const Icon(Icons.alarm_add),
          label: const Text('Send Shared Family Alarm'),
        ),
        const SizedBox(height: 18),
        const Text('Upcoming Alarms', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),
        ..._alarms.asMap().entries.map((entry) {
          final idx = entry.key;
          final a = entry.value;
          return Card(
            child: ListTile(
              leading: Icon(a['type'] == 'Shared' ? Icons.groups : Icons.alarm, color: const Color(0xFF0F766E)),
              title: Text(a['title'] ?? '', style: const TextStyle(fontWeight: FontWeight.w600)),
              subtitle: Text('${a['type']} · ${a['time']} · ${a['status']}'),
              trailing: Wrap(
                spacing: 4,
                children: [
                  TextButton(
                    onPressed: () => setState(() => _alarms[idx]['status'] = 'done'),
                    child: const Text('Done'),
                  ),
                  TextButton(
                    onPressed: () => setState(() => _alarms[idx]['status'] = 'snoozed 10m'),
                    child: const Text('Snooze'),
                  ),
                ],
              ),
            ),
          );
        }),
        const Divider(height: 32),
        const Text('Medicine Reminders (Health Data)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Notify caregiver if dose missed (Pro)'),
          subtitle: const Text('Requires explicit consent (GDPR Art. 9 health data)'),
          value: _medicineCaregiverConsent,
          onChanged: (v) => setState(() => _medicineCaregiverConsent = v),
        ),
        Text(widget.strings.medicalDisclaimer, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
      ],
    );
  }
}
