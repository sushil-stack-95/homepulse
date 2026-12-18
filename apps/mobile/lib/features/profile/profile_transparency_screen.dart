import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';

class ProfileTransparencyScreen extends StatefulWidget {
  const ProfileTransparencyScreen({
    super.key,
    required this.strings,
    required this.seniorMode,
    required this.onToggleSeniorMode,
    required this.onToggleLanguage,
    required this.onOpenReadiness,
    required this.onLogout,
  });

  final AppStrings strings;
  final bool seniorMode;
  final ValueChanged<bool> onToggleSeniorMode;
  final VoidCallback onToggleLanguage;
  final VoidCallback onOpenReadiness;
  final VoidCallback onLogout;

  @override
  State<ProfileTransparencyScreen> createState() => _ProfileTransparencyScreenState();
}

class _ProfileTransparencyScreenState extends State<ProfileTransparencyScreen> {
  bool _allowLoudAlarms = true;

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: const Color(0xFFF0FDFA),
          child: const ListTile(
            leading: CircleAvatar(backgroundColor: Color(0xFF0F766E), child: Icon(Icons.person, color: Colors.white)),
            title: Text('Aarav Sharma', style: TextStyle(fontWeight: FontWeight.bold)),
            subtitle: Text('Plan: Pro (Ad-Free) · Multi-circle enabled'),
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
        const Card(
          child: Column(
            children: [
              ListTile(
                dense: true,
                leading: Icon(Icons.visibility, size: 18, color: Color(0xFF0F766E)),
                title: Text('Meera Sharma requested location ping'),
                subtitle: Text('Today · 9:15 AM (immutable transparency log)'),
              ),
              ListTile(
                dense: true,
                leading: Icon(Icons.history, size: 18, color: Color(0xFF0F766E)),
                title: Text('Aarav viewed 7-day history'),
                subtitle: Text('Yesterday · 8:40 PM'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton.icon(
          onPressed: () {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Calls GET /v1/user/export (GDPR Art. 20 JSON export).')),
            );
          },
          icon: const Icon(Icons.download),
          label: const Text('Export My Data (GDPR)'),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          style: OutlinedButton.styleFrom(foregroundColor: const Color(0xFFDC2626)),
          onPressed: () {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Calls DELETE /v1/user/account (30-day recovery window).')),
            );
          },
          icon: const Icon(Icons.delete_forever),
          label: const Text('Delete My Account & All Data'),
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
