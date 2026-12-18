import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';
import '../status/pause_status_sheet.dart';

class FamilySummary {
  const FamilySummary({
    required this.id,
    required this.name,
    required this.planTier,
    required this.inviteCode,
    required this.role,
  });

  final String id;
  final String name;
  final String planTier;
  final String inviteCode;
  final String role;
}

class HomeDashboardScreen extends StatelessWidget {
  const HomeDashboardScreen({
    super.key,
    required this.strings,
    required this.userName,
    required this.families,
    required this.activeFamily,
    required this.sharingStatus,
    this.pauseReason,
    required this.readinessScore,
    required this.readinessMissing,
    required this.onSelectFamily,
    required this.onUpdateStatus,
    required this.onPingSelf,
    required this.onOpenFamilies,
    required this.onOpenReadiness,
  });

  final AppStrings strings;
  final String userName;
  final List<FamilySummary> families;
  final FamilySummary? activeFamily;
  final String sharingStatus;
  final String? pauseReason;
  final int readinessScore;
  final List<String> readinessMissing;
  final ValueChanged<FamilySummary> onSelectFamily;
  final Future<void> Function(Map<String, dynamic> statusPayload) onUpdateStatus;
  final Future<String> Function() onPingSelf;
  final VoidCallback onOpenFamilies;
  final VoidCallback onOpenReadiness;

  Future<void> _openStatusSheet(BuildContext context) async {
    final result = await showModalBottomSheet<Map<String, dynamic>>(
      context: context,
      isScrollControlled: true,
      builder: (_) => PauseStatusSheet(strings: strings, currentStatus: sharingStatus),
    );
    if (result != null) {
      await onUpdateStatus(result);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = strings;
    final isPaused = sharingStatus == 'paused';

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (families.isNotEmpty && activeFamily != null)
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: activeFamily!.id,
                  decoration: const InputDecoration(
                    labelText: 'Active Family Circle',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                  items: families
                      .map((f) => DropdownMenuItem(
                            value: f.id,
                            child: Text('${f.name} · ${f.planTier.toUpperCase()}'),
                          ))
                      .toList(),
                  onChanged: (id) {
                    if (id == null) return;
                    final match = families.firstWhere((f) => f.id == id);
                    onSelectFamily(match);
                  },
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filledTonal(
                tooltip: 'Manage Families',
                onPressed: onOpenFamilies,
                icon: const Icon(Icons.group_add),
              ),
            ],
          )
        else
          Card(
            child: ListTile(
              leading: const Icon(Icons.group_add, color: Color(0xFF0F766E)),
              title: const Text('No Family Circle Yet'),
              subtitle: const Text('Create or join a circle with an 8-char invite code'),
              trailing: TextButton(onPressed: onOpenFamilies, child: const Text('Open')),
            ),
          ),
        const SizedBox(height: 12),
        Card(
          color: readinessScore == 5 ? const Color(0xFFF0FDFA) : const Color(0xFFFFFBEB),
          child: ListTile(
            leading: Icon(
              Icons.verified_user,
              color: readinessScore == 5 ? const Color(0xFF0F766E) : const Color(0xFFB45309),
            ),
            title: Text('Safety Readiness: $readinessScore / 5', style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(
              readinessMissing.isEmpty
                  ? 'All permissions ready for pings & SOS'
                  : 'Tap to review: ${readinessMissing.join(', ')}',
            ),
            trailing: const Icon(Icons.chevron_right),
            onTap: onOpenReadiness,
          ),
        ),
        const SizedBox(height: 10),
        Card(
          color: isPaused ? const Color(0xFFFEF3C7) : const Color(0xFFF0FDFA),
          child: ListTile(
            leading: Icon(
              isPaused ? Icons.pause_circle_filled : Icons.check_circle,
              color: isPaused ? const Color(0xFFB45309) : const Color(0xFF0F766E),
            ),
            title: Text(
              isPaused
                  ? 'Sharing Paused (${pauseReason ?? 'Reason set'})'
                  : 'Sharing Active (On-Demand Ping Only)',
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
            ),
            subtitle: const Text('Zero background spying · Auto-resumes when timer ends'),
            trailing: TextButton(onPressed: () => _openStatusSheet(context), child: const Text('Change')),
          ),
        ),
        const SizedBox(height: 12),
        Container(
          height: 160,
          decoration: BoxDecoration(
            color: const Color(0xFFE2E8F0),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFCBD5E1)),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.map_rounded, size: 42, color: Color(0xFF0F766E)),
              const SizedBox(height: 8),
              Text(activeFamily?.name ?? 'Google Maps Pin View', style: const TextStyle(fontWeight: FontWeight.bold)),
              const Text('Live API Connected · Swap with GoogleMap widget on device', style: TextStyle(fontSize: 11, color: Color(0xFF475569))),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Card(
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: isPaused ? Colors.amber.shade100 : Colors.teal.shade100,
              child: Text(userName.isNotEmpty ? userName[0].toUpperCase() : 'H'),
            ),
            title: Text('$userName (You)', style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text('Status: $sharingStatus · Circle: ${activeFamily?.role ?? 'none'}'),
            trailing: ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF0F766E),
                foregroundColor: Colors.white,
              ),
              onPressed: () async {
                final msg = await onPingSelf();
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
                }
              },
              child: Text(s.pingLocation, style: const TextStyle(fontSize: 11)),
            ),
          ),
        ),
      ],
    );
  }
}
