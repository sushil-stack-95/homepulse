import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';

class PauseStatusSheet extends StatefulWidget {
  const PauseStatusSheet({
    super.key,
    required this.strings,
    required this.currentStatus,
  });

  final AppStrings strings;
  final String currentStatus;

  @override
  State<PauseStatusSheet> createState() => _PauseStatusSheetState();
}

class _PauseStatusSheetState extends State<PauseStatusSheet> {
  late bool _paused = widget.currentStatus == 'paused';
  int _pauseMinutes = 60;
  String _reason = 'Meeting / Exam';
  final TextEditingController _noteCtrl = TextEditingController();

  static const _reasons = [
    'Saving battery',
    'Resting / Sleeping',
    'Meeting / Exam',
    'Need personal time',
  ];

  @override
  void dispose() {
    _noteCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 20,
        bottom: MediaQuery.of(context).viewInsets.bottom + 24,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(widget.strings.pauseTitle, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 12),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(_paused ? 'Paused (hidden until resumed)' : 'Active (mutual check-in enabled)'),
            value: _paused,
            onChanged: (v) => setState(() => _paused = v),
          ),
          if (_paused) ...[
            const Text('Auto-Resume Timer', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              children: [
                ChoiceChip(label: const Text('1 hr'), selected: _pauseMinutes == 60, onSelected: (_) => setState(() => _pauseMinutes = 60)),
                ChoiceChip(label: const Text('3 hrs'), selected: _pauseMinutes == 180, onSelected: (_) => setState(() => _pauseMinutes = 180)),
                ChoiceChip(label: const Text('Until Tomorrow'), selected: _pauseMinutes == 720, onSelected: (_) => setState(() => _pauseMinutes = 720)),
              ],
            ),
            const SizedBox(height: 12),
            const Text('Quick Reason Chip (Optional)', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              children: _reasons
                  .map((r) => ChoiceChip(
                        label: Text(r),
                        selected: _reason == r,
                        onSelected: (_) => setState(() => _reason = r),
                      ))
                  .toList(),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _noteCtrl,
              maxLength: 60,
              decoration: const InputDecoration(
                labelText: 'Short note (optional)',
                border: OutlineInputBorder(),
                isDense: true,
              ),
            ),
          ],
          const SizedBox(height: 12),
          SizedBox(
            height: 48,
            child: ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF0F766E), foregroundColor: Colors.white),
              onPressed: () => Navigator.of(context).pop({
                'sharingStatus': _paused ? 'paused' : 'active',
                'pauseMinutes': _paused ? _pauseMinutes : null,
                'pauseReason': _paused ? _reason : null,
                'pauseNote': _paused ? _noteCtrl.text.trim() : null,
              }),
              child: const Text('Save Status'),
            ),
          ),
        ],
      ),
    );
  }
}
