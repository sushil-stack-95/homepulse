import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../core/l10n/strings.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.strings,
    required this.onToggleLanguage,
    required this.onSignIn,
  });

  final AppStrings strings;
  final VoidCallback onToggleLanguage;
  final void Function(String provider, bool isAdult) onSignIn;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  bool _ageConfirmed = true;

  @override
  Widget build(BuildContext context) {
    final s = widget.strings;
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: widget.onToggleLanguage,
                  child: Text(s.isHi ? 'English' : 'हिन्दी'),
                ),
              ),
              const Spacer(),
              Container(
                width: 72,
                height: 72,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: const Color(0xFF0F766E),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: const Icon(Icons.favorite_rounded, color: Colors.white, size: 38),
              ),
              const SizedBox(height: 20),
              Text(
                s.appTitle,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 32, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              Text(
                s.tagline,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 16, color: Color(0xFF475569)),
              ),
              const SizedBox(height: 12),
              Wrap(
                alignment: WrapAlignment.center,
                spacing: 8,
                children: const [
                  Chip(label: Text('100% Ad-Free')),
                  Chip(label: Text('Zero Data Selling')),
                  Chip(label: Text('Battery Friendly')),
                ],
              ),
              const Spacer(),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                value: _ageConfirmed,
                onChanged: (v) => setState(() => _ageConfirmed = v ?? false),
                title: const Text(
                  'I confirm I am 18+ (parent-managed child profiles coming in Phase 2)',
                  style: TextStyle(fontSize: 12),
                ),
              ),
              const SizedBox(height: 8),
              SizedBox(
                height: 52,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF0F766E),
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                  onPressed: _ageConfirmed ? () => widget.onSignIn('google', true) : null,
                  icon: const Icon(Icons.login),
                  label: const Text('Continue with Google', style: TextStyle(fontSize: 16)),
                ),
              ),
              if (!kIsWeb && defaultTargetPlatform == TargetPlatform.iOS) ...[
                const SizedBox(height: 10),
                SizedBox(
                  height: 52,
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                    onPressed: _ageConfirmed ? () => widget.onSignIn('apple', true) : null,
                    icon: const Icon(Icons.apple),
                    label: const Text('Continue with Apple', style: TextStyle(fontSize: 16)),
                  ),
                ),
              ],
              const SizedBox(height: 14),
              Text(
                s.emergencyDisclaimer,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
