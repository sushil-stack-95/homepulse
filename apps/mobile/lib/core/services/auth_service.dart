import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';

class GoogleAuthResult {
  const GoogleAuthResult({
    required this.email,
    required this.name,
    this.idToken,
  });

  final String email;
  final String name;
  final String? idToken;
}

class AuthService {
  AuthService._();
  static final AuthService instance = AuthService._();

  final GoogleSignIn _googleSignIn = GoogleSignIn(scopes: const ['email', 'profile']);
  String? lastError;

  /// Triggers native Google Sign-In on Android/iOS (requires SHA-1 + google-services.json oauth_client).
  /// Returns null if user cancels or if native OAuth isn't configured yet.
  Future<GoogleAuthResult?> signInWithGoogle() async {
    lastError = null;
    if (kIsWeb) {
      lastError = 'Google Sign-In is not available on web preview.';
      return null;
    }
    try {
      final account = await _googleSignIn.signIn();
      if (account == null) return null;
      final auth = await account.authentication;
      return GoogleAuthResult(
        email: account.email,
        name: account.displayName ?? account.email.split('@').first,
        idToken: auth.idToken,
      );
    } catch (e) {
      debugPrint('[AuthService] Native Google Sign-In unavailable/failed: $e');
      lastError = e.toString();
      return null;
    }
  }

  Future<void> signOut() async {
    if (kIsWeb) return;
    try {
      await _googleSignIn.signOut();
    } catch (_) {}
  }
}
