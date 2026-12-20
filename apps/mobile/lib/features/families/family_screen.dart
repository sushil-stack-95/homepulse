import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import '../home/home_dashboard_screen.dart';

class FamilyScreen extends StatefulWidget {
  const FamilyScreen({
    super.key,
    required this.activeFamily,
    this.members = const [],
    required this.onCreateFamily,
    required this.onJoinFamily,
    this.onApproveMember,
    this.onDeclineMember,
    required this.onCreateGuestPass,
    required this.onLeaveFamily,
  });

  final FamilySummary? activeFamily;
  final List<MemberRosterItem> members;
  final Future<String> Function(String name) onCreateFamily;
  final Future<String> Function(String inviteCode) onJoinFamily;
  final Future<String> Function(String membershipId)? onApproveMember;
  final Future<String> Function(String userId)? onDeclineMember;
  final Future<String> Function(String guestUserId) onCreateGuestPass;
  final Future<String> Function() onLeaveFamily;

  @override
  State<FamilyScreen> createState() => _FamilyScreenState();
}

class _FamilyScreenState extends State<FamilyScreen> {
  final TextEditingController _nameCtrl = TextEditingController();
  final TextEditingController _inviteCtrl = TextEditingController();
  final TextEditingController _guestCtrl = TextEditingController();

  void _toast(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _shareFamilyInvite() async {
    final code = widget.activeFamily?.inviteCode ?? 'HMP-XXXXXXXX';
    final text = Uri.encodeComponent(
      'Join our private HomePulse family circle (no ads, mutual check-ins)!\nDownload app: https://homepulse.vibears.in\nInvite code: $code',
    );
    final uri = Uri.parse('https://wa.me/?text=$text');
    if (await canLaunchUrl(uri)) await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  Future<void> _shareAppOnly() async {
    const shareMsg =
        'HomePulse — Private, ad-free family safety, shared alarms, safe zones & one-tap SOS. Download Android APK: https://homepulse.vibears.in';
    final uri = Uri.parse('https://wa.me/?text=${Uri.encodeComponent(shareMsg)}');
    if (await canLaunchUrl(uri)) await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  Future<void> _copyAppLinkOnly() async {
    const shareMsg =
        'HomePulse — Private, ad-free family safety, shared alarms, safe zones & one-tap SOS. Download Android APK: https://homepulse.vibears.in';
    await Clipboard.setData(const ClipboardData(text: shareMsg));
    _toast('App download link copied (no invite code)!');
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _inviteCtrl.dispose();
    _guestCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final code = widget.activeFamily?.inviteCode ?? '—';
    final isOwner = widget.activeFamily?.role == 'owner';
    final pendingMembers = widget.members.where((m) => m.membershipStatus == 'pending_approval').toList();

    return Scaffold(
      appBar: AppBar(title: const Text('Families & Invites')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (isOwner && pendingMembers.isNotEmpty) ...[
            Card(
              color: const Color(0xFFFFFBEB),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Pending Join Requests (${pendingMembers.length})',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15, color: Color(0xFF92400E)),
                    ),
                    const SizedBox(height: 8),
                    ...pendingMembers.map(
                      (m) => ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        leading: CircleAvatar(child: Text(m.name.isNotEmpty ? m.name[0].toUpperCase() : '?')),
                        title: Text(m.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                        subtitle: const Text('Waiting for owner approval'),
                        trailing: Wrap(
                          spacing: 6,
                          children: [
                            if (widget.onApproveMember != null && m.membershipId.isNotEmpty)
                              ElevatedButton(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: const Color(0xFF0F766E),
                                  foregroundColor: Colors.white,
                                  padding: const EdgeInsets.symmetric(horizontal: 10),
                                ),
                                onPressed: () async => _toast(await widget.onApproveMember!(m.membershipId)),
                                child: const Text('Approve', style: TextStyle(fontSize: 12)),
                              ),
                            if (widget.onDeclineMember != null)
                              TextButton(
                                onPressed: () async => _toast(await widget.onDeclineMember!(m.userId)),
                                child: const Text('Decline', style: TextStyle(fontSize: 12, color: Color(0xFFDC2626))),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          Card(
            color: const Color(0xFFF0FDFA),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Share & Invite', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                  const SizedBox(height: 6),
                  Text('Active code (24h expiry, owner approval): $code'),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF15803D), foregroundColor: Colors.white),
                    onPressed: _shareFamilyInvite,
                    icon: const Icon(Icons.group_add),
                    label: const Text('Share Family Invite (With Code)'),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _shareAppOnly,
                          icon: const Icon(Icons.share, size: 18),
                          label: const Text('Share App Only'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton.icon(
                        onPressed: _copyAppLinkOnly,
                        icon: const Icon(Icons.copy, size: 18),
                        label: const Text('Copy Link'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Create New Family Circle', style: TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _nameCtrl,
                    decoration: const InputDecoration(hintText: 'e.g., Sharma Family', border: OutlineInputBorder(), isDense: true),
                  ),
                  const SizedBox(height: 8),
                  ElevatedButton(
                    onPressed: () async {
                      if (_nameCtrl.text.trim().isEmpty) return;
                      final res = await widget.onCreateFamily(_nameCtrl.text.trim());
                      _nameCtrl.clear();
                      _toast(res);
                    },
                    child: const Text('Create Circle (Live API)'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Join Another Circle', style: TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _inviteCtrl,
                    decoration: const InputDecoration(hintText: 'HMP-XXXXXXXX', border: OutlineInputBorder(), isDense: true),
                  ),
                  const SizedBox(height: 8),
                  ElevatedButton(
                    onPressed: () async {
                      if (_inviteCtrl.text.trim().isEmpty) return;
                      final res = await widget.onJoinFamily(_inviteCtrl.text.trim());
                      _inviteCtrl.clear();
                      _toast(res);
                    },
                    child: const Text('Send Join Request'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Issue 24h Guest Pass', style: TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _guestCtrl,
                    decoration: const InputDecoration(hintText: 'Guest User UUID', border: OutlineInputBorder(), isDense: true),
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton(
                    onPressed: () async {
                      if (_guestCtrl.text.trim().isEmpty) return;
                      final res = await widget.onCreateGuestPass(_guestCtrl.text.trim());
                      _guestCtrl.clear();
                      _toast(res);
                    },
                    child: const Text('Grant 24h Guest Pass'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(foregroundColor: const Color(0xFFDC2626)),
            onPressed: () async => _toast(await widget.onLeaveFamily()),
            icon: const Icon(Icons.logout),
            label: const Text('Leave Current Circle'),
          ),
        ],
      ),
    );
  }
}
