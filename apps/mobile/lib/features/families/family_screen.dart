import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

class FamilyScreen extends StatefulWidget {
  const FamilyScreen({super.key});

  @override
  State<FamilyScreen> createState() => _FamilyScreenState();
}

class _FamilyScreenState extends State<FamilyScreen> {
  final TextEditingController _inviteCtrl = TextEditingController();
  final String _inviteCode = 'HMP-INSHARMA';

  Future<void> _shareViaWhatsApp() async {
    final text = Uri.encodeComponent(
      'Join our private HomePulse family circle (no ads, mutual check-ins)! Invite code: $_inviteCode',
    );
    final uri = Uri.parse('https://wa.me/?text=$text');
    if (await canLaunchUrl(uri)) await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  void dispose() {
    _inviteCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Families & Invites')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            color: const Color(0xFFF0FDFA),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text('Invite Parents in 1 Tap', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                  const SizedBox(height: 6),
                  Text('8-char secure code (24h expiry, owner approval required): $_inviteCode'),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF15803D), foregroundColor: Colors.white),
                    onPressed: _shareViaWhatsApp,
                    icon: const Icon(Icons.share),
                    label: const Text('Share WhatsApp Family Invite'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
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
                    decoration: const InputDecoration(
                      hintText: 'HMP-XXXXXXXX',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 8),
                  ElevatedButton(
                    onPressed: () {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Join request sent — waiting for family owner approval.')),
                      );
                    },
                    child: const Text('Send Join Request'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          Card(
            child: ListTile(
              leading: const Icon(Icons.badge_outlined, color: Color(0xFF0F766E)),
              title: const Text('Issue 24h Guest Pass'),
              subtitle: const Text('Read-only temporary access (auto-expires after 24 hours)'),
              trailing: TextButton(
                onPressed: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('24h Guest Pass endpoint: POST /v1/families/:id/guest-pass')),
                  );
                },
                child: const Text('Create'),
              ),
            ),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(foregroundColor: const Color(0xFFDC2626)),
            onPressed: () {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Adults can leave any circle freely without admin approval.')),
              );
            },
            icon: const Icon(Icons.logout),
            label: const Text('Leave Current Circle'),
          ),
        ],
      ),
    );
  }
}
