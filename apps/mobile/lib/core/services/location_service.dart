import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';

class LocationFix {
  const LocationFix({
    required this.lat,
    required this.lng,
    required this.accuracyM,
  });

  final double lat;
  final double lng;
  final double accuracyM;
}

class LocationService {
  LocationService._();
  static final LocationService instance = LocationService._();

  /// Maps OS permission into backend enum: 'always' | 'when_in_use' | 'denied' | 'unknown'.
  Future<String> getBackendPermissionStatus() async {
    try {
      final perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.always) return 'always';
      if (perm == LocationPermission.whileInUse) return 'when_in_use';
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        return 'denied';
      }
      return 'unknown';
    } catch (_) {
      return 'unknown';
    }
  }

  Future<bool> ensureForegroundPermission() async {
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) return false;

      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      return perm == LocationPermission.always || perm == LocationPermission.whileInUse;
    } catch (e) {
      debugPrint('[LocationService] Permission check failed: $e');
      return false;
    }
  }

  /// One-shot battery-friendly GPS fetch (used on demand ping, SOS, and Walk With Me).
  Future<LocationFix?> getCurrentFix() async {
    try {
      final ok = await ensureForegroundPermission();
      if (!ok) return null;

      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 10),
        ),
      );
      return LocationFix(
        lat: pos.latitude,
        lng: pos.longitude,
        accuracyM: pos.accuracy,
      );
    } catch (e) {
      debugPrint('[LocationService] getCurrentFix fallback: $e');
      return null;
    }
  }
}
