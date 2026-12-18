import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';
import '../status/pause_status_sheet.dart';

class FamilyMemberCardModel {
  const FamilyMemberCardModel({
    required this.name,
    required this.role,
    required this.sharingStatus,
    required this.batteryPct,
    required this.lastUpdatedLabel,
    this.pauseReason,
  });

  final String name;
  final String role;
  final String sharingStatus; // active | paused | offline
  final int batteryPct;
  final String lastUpdatedLabel;
  final String? pauseReason;
}

class HomeDashboardScreen extends StatefulWidget {
  const HomeDashboardScreen({
    super.key,
    required this.strings,
    required this.onOpenFamilies,
    required this.onOpenReadiness,
  });

  final AppStrings strings;
  final VoidCallback onOpenFamilies;
  final VoidCallback onOpenReadiness;

  @override
  State<HomeDashboardScreen> createState() => _HomeDashboardScreenState();
}

class _HomeDashboardScreenState extends State<HomeDashboardScreen> {
  String _selectedCircle = 'Sharma Family (IN)';
  String _myStatus = 'active';
  String? _myPauseReason;

  final List<FamilyMemberCardModel> _members = const [
    FamilyMemberCardModel(
      name: 'Meera Sharma',
      role: 'Senior',
      sharingStatus: 'active',
      batteryPct: 64,
      lastUpdatedLabel: 'Updated 2m ago',
    ),
    FamilyMemberCardModel(
      name: 'Aarav Sharma',
      role: 'Owner',
      sharingStatus: 'paused',
      batteryPct: 82,
      lastUpdatedLabel: 'Paused · Meeting',
      pauseReason: 'Meeting / Exam',
    ),
  ];

  Future<void> _openStatusSheet() async {
    final result = await showModalBottomSheet<Map<String, dynamic>>(
      context: context,
      isScrollControlled: true,
      builder: (_) => PauseStatusSheet(
        strings: widget.strings,
        currentStatus: _myStatus,
      ),
    );
    if (result != null) {
      setState(() {
        _myStatus = result['sharingStatus'] as String;
        _myPauseReason = result['pauseReason'] as String?;
      });
    }
  }

  void _pingMember(FamilyMemberCardModel m) {
    final msg = m.sharingStatus == 'paused'
        ? '${m.name} paused sharing (${m.pauseReason ?? 'Personal time'}).'
        : 'On-demand location ping sent to ${m.name} (30s cooldown).';
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Multi-circle switcher
        Row(
          children: [
            Expanded(
              child: DropdownButtonFormField<String>(
                initialValue: _selectedCircle,
                decoration: const InputDecoration(
                  labelText: 'Active Family Circle',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
                items: const [
                  DropdownMenuItem(value: 'Sharma Family (IN)', child: Text('Sharma Family (IN) · Pro')),
                  DropdownMenuItem(value: 'Parents Check-in', child: Text('Parents Check-in · Free')),
                ],
                onChanged: (v) => setState(() => _selectedCircle = v ?? _selectedCircle),
              ),
            ),
            const SizedBox(width: 8),
            IconButton.filledTonal(
              tooltip: 'Manage Families',
              onPressed: widget.onOpenFamilies,
              icon: const Icon(Icons.group_add),
            ),
          ],
        ),
        const SizedBox(height: 12),

        // Readiness alert pill
        Card(
          color: const Color(0xFFFFFBEB),
          child: ListTile(
            leading: const Icon(Icons.verified_user, color: Color(0xFFB45309)),
            title: const Text('Safety Readiness: 4 / 5', style: TextStyle(fontWeight: FontWeight.w600)),
            subtitle: const Text('Tap to fix Battery Optimization on Android'),
            trailing: const Icon(Icons.chevron_right),
            onTap: widget.onOpenReadiness,
          ),
        ),
        const SizedBox(height: 10),

        // Self status & pause reason card
        Card(
          color: _myStatus == 'paused' ? const Color(0xFFFEF3C7) : const Color(0xFFF0FDFA),
          child: ListTile(
            leading: Icon(
              _myStatus == 'paused' ? Icons.pause_circle_filled : Icons.check_circle,
              color: _myStatus == 'paused' ? const Color(0xFFB45309) : const Color(0xFF0F766E),
            ),
            title: Text(
              _myStatus == 'paused'
                  ? 'Sharing Paused (${_myPauseReason ?? 'Reason set'})'
                  : 'Sharing Active (On-Demand Ping Only)',
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
            ),
            subtitle: const Text('Zero background spying · Auto-resumes when timer ends'),
            trailing: TextButton(onPressed: _openStatusSheet, child: const Text('Change')),
          ),
        ),
        const SizedBox(height: 12),

        // Map placeholder (swap with GoogleMap widget once API key & SDK ready)
        Container(
          height: 170,
          decoration: BoxDecoration(
            color: const Color(0xFFE2E8F0),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFCBD5E1)),
          ),
          child: const Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.map_rounded, size: 42, color: Color(0xFF0F766E)),
              SizedBox(height: 8),
              Text('Google Maps SDK Pin View', style: TextStyle(fontWeight: FontWeight.bold)),
              Text('1 Free Safe Zone · Cached Geocoding', style: TextStyle(fontSize: 12, color: Color(0xFF475569))),
            ],
          ),
        ),
        const SizedBox(height: 16),

        const Text('Family Members', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),

        ..._members.map((m) {
          final isPaused = m.sharingStatus == 'paused';
          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: isPaused ? Colors.amber.shade100 : Colors.teal.shade100,
                child: Text(m.name[0], style: const TextStyle(fontWeight: FontWeight.bold)),
              ),
              title: Row(
                children: [
                  Text(m.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                  const SizedBox(width: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(6)),
                    child: Text(m.role, style: const TextStyle(fontSize: 10)),
                  ),
                ],
              ),
              subtitle: Text('${m.lastUpdatedLabel} · Battery ${m.batteryPct}%'),
              trailing: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: isPaused ? Colors.grey.shade300 : const Color(0xFF0F766E),
                  foregroundColor: isPaused ? Colors.black87 : Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                ),
                onPressed: () => _pingMember(m),
                child: Text(s.pingLocation, style: const TextStyle(fontSize: 11)),
              ),
            ),
          );
        }),
      ],
    );
  }
}
