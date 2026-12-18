import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';

class ProfileTransparencyScreen extends StatefulWidget {
  const ProfileTransparencyScreen({
    super.key,
    required this.strings,
    required this.userName,
    required this.planLabel,
    required this.transparencyLogs,
    required this.seniorMode,
    required this.onToggleSeniorMode,
    required this.onToggleLanguage,
    required this.onOpenReadiness,
    required this.onExportData,
    required this.onDeleteAccount,
    required this.onLogout,
  });

  final AppStrings strings;
  final String userName;
  final String planLabel;
  final List<Map<String, dynamic>> transparencyLogs;
  final bool seniorMode;
  final ValueChanged<bool> onToggleSeniorMode;
  final VoidCallback onToggleLanguage;
  final VoidCallback onOpenReadiness;
  final Future<String> Function() onExportData;
  final Future<String> Function() onDeleteAccount;
  final Future<void> Function() onLogout;

  @override
  State<ProfileTransparencyScreen> createState() => _ProfileTransparencyScreenState();
}

class _ProfileTransparencyScreenState extends State<ProfileTransparencyScreen> {
  bool _allowLoudAlarms = true;

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: const Color(0xFFF0FDFA),
          child: ListTile(
            leading: const CircleAvatar(backgroundColor: Color(0xFF0F766E), child: Icon(Icons.person, color: Colors.white)),
            title: Text(widget.userName, style: const TextStyle(fontWeight: FontWeight.bold)),
            subtitle: Text('Plan: ${widget.planLabel} · Ad-Free'),
          ),
        ),
        const SizedBox(height: 12),
        SwitchListTile(
          title: const Text('Senior Simple Mode'),
          subtitle: const Text('Switch to 3-button high-contrast safety screen'),
          value: widget.seniorMode,
          onChanged: widget.onToggleSeniorMode,
        ),
        SwitchListTile(
          title: const Text('Allow Loud Alarms from Family'),
          subtitle: const Text('Anti-spam override for shared alarms'),
          value: _allowLoudAlarms,
          onChanged: (v) => setState(() => _allowLoudAlarms = v),
        ),
        ListTile(
          leading: const Icon(Icons.translate),
          title: const Text('App Language'),
          trailing: Text(s.isHi ? 'हिन्दी' : 'English'),
          onTap: widget.onToggleLanguage,
        ),
        ListTile(
          leading: const Icon(Icons.verified_user_outlined),
          title: const Text('Safety Readiness Check'),
          trailing: const Icon(Icons.chevron_right),
          onTap: widget.onOpenReadiness,
        ),
        const Divider(height: 24),
        Text(s.whoViewedMe, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
        const SizedBox(height: 6),
        Card(
          child: widget.transparencyLogs.isEmpty
              ? const Padding(
                  padding: EdgeInsets.all(16),
                  child: Text('No location views logged yet.', style: TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                )
              : Column(
                  children: widget.transparencyLogs.take(10).map((log) {
                    return ListTile(
                      dense: true,
                      leading: const Icon(Icons.visibility, size: 18, color: Color(0xFF0F766E)),
                      title: Text('${log['viewer_name'] ?? 'Family Member'} · ${log['action']}'),
                      subtitle: Text(log['created_at']?.toString().substring(0, 16) ?? ''),
                    );
                  }).toList(),
                ),
        ),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: () async => _toast(await widget.onExportData()),
          icon: const Icon(Icons.download),
          label: const Text('Export My Data (GDPR Art. 20)'),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          style: OutlinedButton.styleFrom(foregroundColor: const Color(0xFFDC2626)),
          onPressed: () async => _toast(await widget.onDeleteAccount()),
          icon: const Icon(Icons.delete_forever),
          label: const Text('Delete My Account (30d Grace)'),
        ),
        TextButton.icon(
          onPressed: widget.onLogout,
          icon: const Icon(Icons.logout),
          label: const Text('Sign Out (Wipe Local Cache)'),
        ),
      ],
    );
  }
}
