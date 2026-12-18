import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';

class AlarmsScreen extends StatefulWidget {
  const AlarmsScreen({
    super.key,
    required this.strings,
    required this.alarms,
    required this.onCreateAlarm,
    required this.onRespondAlarm,
    required this.onCreateMedicine,
  });

  final AppStrings strings;
  final List<Map<String, dynamic>> alarms;
  final Future<String> Function(String message, bool isLoud) onCreateAlarm;
  final Future<String> Function(String alarmId, String status) onRespondAlarm;
  final Future<String> Function(String label, bool caregiverConsent) onCreateMedicine;

  @override
  State<AlarmsScreen> createState() => _AlarmsScreenState();
}

class _AlarmsScreenState extends State<AlarmsScreen> {
  String _selectedPreset = 'Heading home';
  bool _isLoud = true;
  bool _medicineCaregiverConsent = false;
  final TextEditingController _medCtrl = TextEditingController();

  static const _presets = [
    'Heading home',
    'Reach this place (Pin)',
    'Call family',
    'Meal time',
    'Medicine time',
  ];

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  void dispose() {
    _medCtrl.dispose();
    super.dispose();
  }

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
          onPressed: () async => _toast(await widget.onCreateAlarm(_selectedPreset, _isLoud)),
          icon: const Icon(Icons.alarm_add),
          label: const Text('Send Shared Family Alarm (Live API)'),
        ),
        const SizedBox(height: 18),
        Text('Alarms (${widget.alarms.length})', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),
        if (widget.alarms.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text('No alarms yet — create one above.', style: TextStyle(color: Color(0xFF64748B))),
            ),
          )
        else
          ...widget.alarms.map((a) {
            final id = a['id']?.toString() ?? '';
            return Card(
              child: ListTile(
                leading: Icon(a['type'] == 'shared' ? Icons.groups : Icons.alarm, color: const Color(0xFF0F766E)),
                title: Text(a['message']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text('${a['type']} · ${a['trigger_at']?.toString().substring(0, 16) ?? ''}'),
                trailing: Wrap(
                  spacing: 2,
                  children: [
                    TextButton(
                      onPressed: () async => _toast(await widget.onRespondAlarm(id, 'done')),
                      child: const Text('Done'),
                    ),
                    TextButton(
                      onPressed: () async => _toast(await widget.onRespondAlarm(id, 'snoozed')),
                      child: const Text('Snooze'),
                    ),
                  ],
                ),
              ),
            );
          }),
        const Divider(height: 32),
        const Text('Medicine Reminders (Health Data)', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),
        TextField(
          controller: _medCtrl,
          decoration: const InputDecoration(
            hintText: 'e.g., Morning BP Tablet',
            border: OutlineInputBorder(),
            isDense: true,
          ),
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Notify caregiver if dose missed (Pro)'),
          subtitle: const Text('Requires explicit consent (GDPR Art. 9 health data)'),
          value: _medicineCaregiverConsent,
          onChanged: (v) => setState(() => _medicineCaregiverConsent = v),
        ),
        OutlinedButton.icon(
          onPressed: () async {
            if (_medCtrl.text.trim().isEmpty) return;
            final res = await widget.onCreateMedicine(_medCtrl.text.trim(), _medicineCaregiverConsent);
            _medCtrl.clear();
            _toast(res);
          },
          icon: const Icon(Icons.medication),
          label: const Text('Save Medicine Reminder'),
        ),
        const SizedBox(height: 6),
        Text(widget.strings.medicalDisclaimer, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
      ],
    );
  }
}
