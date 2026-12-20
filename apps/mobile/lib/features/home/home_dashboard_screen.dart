import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';
import '../status/pause_status_sheet.dart';
import 'home_map_widget.dart';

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

class MemberRosterItem {
  const MemberRosterItem({
    this.membershipId = '',
    required this.userId,
    required this.name,
    required this.role,
    this.membershipStatus = 'active',
    required this.sharingStatus,
    this.pauseReason,
    this.batteryPct,
    this.lat,
    this.lng,
  });

  final String membershipId;
  final String userId;
  final String name;
  final String role;
  final String membershipStatus;
  final String sharingStatus;
  final String? pauseReason;
  final int? batteryPct;
  final double? lat;
  final double? lng;
}

class HomeDashboardScreen extends StatelessWidget {
  const HomeDashboardScreen({
    super.key,
    required this.strings,
    required this.userId,
    required this.userName,
    required this.families,
    required this.activeFamily,
    required this.members,
    required this.safeZones,
    required this.sharingStatus,
    this.pauseReason,
    required this.readinessScore,
    required this.readinessMissing,
    this.lastLat = 26.8467,
    this.lastLng = 80.9462,
    required this.onSelectFamily,
    required this.onUpdateStatus,
    required this.onPingMember,
    required this.onRingMember,
    required this.onCreateSafeZone,
    required this.onOpenFamilies,
    required this.onOpenReadiness,
  });

  final AppStrings strings;
  final String userId;
  final String userName;
  final List<FamilySummary> families;
  final FamilySummary? activeFamily;
  final List<MemberRosterItem> members;
  final List<SafeZoneCircle> safeZones;
  final String sharingStatus;
  final String? pauseReason;
  final int readinessScore;
  final List<String> readinessMissing;
  final double lastLat;
  final double lastLng;
  final ValueChanged<FamilySummary> onSelectFamily;
  final Future<void> Function(Map<String, dynamic> statusPayload) onUpdateStatus;
  final Future<String> Function(String targetUserId) onPingMember;
  final Future<String> Function(String targetUserId) onRingMember;
  final Future<String> Function(String name, int radiusMeters) onCreateSafeZone;
  final VoidCallback onOpenFamilies;
  final VoidCallback onOpenReadiness;

  Future<void> _openStatusSheet(BuildContext context) async {
    final result = await showModalBottomSheet<Map<String, dynamic>>(
      context: context,
      isScrollControlled: true,
      builder: (_) => PauseStatusSheet(strings: strings, currentStatus: sharingStatus),
    );
    if (result != null) await onUpdateStatus(result);
  }

  Future<void> _openAddZoneDialog(BuildContext context) async {
    final nameCtrl = TextEditingController(text: 'Home');
    final radiusCtrl = TextEditingController(text: '150');
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Safe Zone Here'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Zone Name (Home, School)')),
            TextField(
              controller: radiusCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Radius (meters, 50-5000)'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );
    if (confirmed == true && nameCtrl.text.trim().isNotEmpty) {
      final msg = await onCreateSafeZone(nameCtrl.text.trim(), int.tryParse(radiusCtrl.text) ?? 150);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = strings;
    final isPaused = sharingStatus == 'paused';

    // Build real pins for all visible family members (paused members never leak coords)
    final pins = <FamilyMapPin>[];
    for (final m in members) {
      if (m.lat != null && m.lng != null) {
        pins.add(FamilyMapPin(
          id: m.userId,
          label: m.userId == userId ? '${m.name} (You)' : m.name,
          lat: m.lat!,
          lng: m.lng!,
          isPaused: m.sharingStatus == 'paused',
        ));
      }
    }
    if (pins.isEmpty) {
      pins.add(FamilyMapPin(id: 'self', label: '$userName (You)', lat: lastLat, lng: lastLng, isPaused: isPaused));
    }

    final displayZones = safeZones.isNotEmpty
        ? safeZones
        : [SafeZoneCircle(id: 'default', name: 'Home', lat: lastLat, lng: lastLng, radiusMeters: 150)];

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
                      .map((f) => DropdownMenuItem(value: f.id, child: Text('${f.name} · ${f.planTier.toUpperCase()}')))
                      .toList(),
                  onChanged: (id) {
                    if (id == null) return;
                    onSelectFamily(families.firstWhere((f) => f.id == id));
                  },
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filledTonal(tooltip: 'Manage Families', onPressed: onOpenFamilies, icon: const Icon(Icons.group_add)),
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
            leading: Icon(Icons.verified_user, color: readinessScore == 5 ? const Color(0xFF0F766E) : const Color(0xFFB45309)),
            title: Text('Safety Readiness: $readinessScore / 5', style: const TextStyle(fontWeight: FontWeight.w600)),
            subtitle: Text(readinessMissing.isEmpty ? 'All permissions ready for pings & SOS' : 'Fix: ${readinessMissing.join(', ')}'),
            trailing: const Icon(Icons.chevron_right),
            onTap: onOpenReadiness,
          ),
        ),
        const SizedBox(height: 10),
        Card(
          color: isPaused ? const Color(0xFFFEF3C7) : const Color(0xFFF0FDFA),
          child: ListTile(
            leading: Icon(isPaused ? Icons.pause_circle_filled : Icons.check_circle, color: isPaused ? const Color(0xFFB45309) : const Color(0xFF0F766E)),
            title: Text(isPaused ? 'Sharing Paused (${pauseReason ?? 'Reason set'})' : 'Sharing Active (On-Demand Ping Only)', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
            subtitle: const Text('Zero background spying · Auto-resumes when timer ends'),
            trailing: TextButton(onPressed: () => _openStatusSheet(context), child: const Text('Change')),
          ),
        ),
        const SizedBox(height: 12),
        HomeMapWidget(title: activeFamily?.name ?? 'HomePulse Map', pins: pins, safeZones: displayZones),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('Family Members (${members.isEmpty ? 1 : members.length}) · Safe Zones (${safeZones.length})', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
            TextButton.icon(onPressed: () => _openAddZoneDialog(context), icon: const Icon(Icons.add_location_alt, size: 16), label: const Text('Add Zone')),
          ],
        ),
        if (members.isEmpty)
          Card(
            child: ListTile(
              leading: CircleAvatar(child: Text(userName.isNotEmpty ? userName[0].toUpperCase() : 'H')),
              title: Text('$userName (You)'),
              subtitle: Text('Status: $sharingStatus'),
              trailing: ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF0F766E), foregroundColor: Colors.white),
                onPressed: () async {
                  final msg = await onPingMember(userId);
                  if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
                },
                child: Text(s.pingLocation, style: const TextStyle(fontSize: 11)),
              ),
            ),
          )
        else
          ...members.map((m) {
            final memPaused = m.sharingStatus == 'paused';
            final isSelf = m.userId == userId;
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: memPaused ? Colors.amber.shade100 : Colors.teal.shade100,
                  child: Text(m.name.isNotEmpty ? m.name[0].toUpperCase() : '?'),
                ),
                title: Text(isSelf ? '${m.name} (You)' : m.name, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                subtitle: Text(
                  '${m.role.toUpperCase()} · ${memPaused ? 'Paused (${m.pauseReason ?? 'personal'})' : m.sharingStatus}'
                  '${m.batteryPct != null ? ' · ${m.batteryPct}%' : ''}',
                  style: const TextStyle(fontSize: 12),
                ),
                trailing: Wrap(
                  spacing: 4,
                  children: [
                    if (!isSelf)
                      IconButton(
                        tooltip: 'Ring Phone',
                        onPressed: () async {
                          final msg = await onRingMember(m.userId);
                          if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
                        },
                        icon: const Icon(Icons.notifications_active, size: 19, color: Color(0xFF0F766E)),
                      ),
                    ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: memPaused ? Colors.grey.shade300 : const Color(0xFF0F766E),
                        foregroundColor: memPaused ? Colors.black87 : Colors.white,
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      ),
                      onPressed: () async {
                        final msg = await onPingMember(m.userId);
                        if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
                      },
                      child: Text(s.pingLocation, style: const TextStyle(fontSize: 11)),
                    ),
                  ],
                ),
              ),
            );
          }),
      ],
    );
  }
}
