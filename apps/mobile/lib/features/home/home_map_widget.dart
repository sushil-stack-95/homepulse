import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

class FamilyMapPin {
  const FamilyMapPin({
    required this.id,
    required this.label,
    required this.lat,
    required this.lng,
    this.isPaused = false,
  });

  final String id;
  final String label;
  final double lat;
  final double lng;
  final bool isPaused;
}

class SafeZoneCircle {
  const SafeZoneCircle({
    required this.id,
    required this.name,
    required this.lat,
    required this.lng,
    required this.radiusMeters,
  });

  final String id;
  final String name;
  final double lat;
  final double lng;
  final double radiusMeters;
}

/// Real Google Maps SDK widget on Android/iOS with safe fallback on Web/Widget tests
/// when GOOGLE_MAPS_API_KEY isn't configured yet.
class HomeMapWidget extends StatelessWidget {
  const HomeMapWidget({
    super.key,
    required this.title,
    this.pins = const [],
    this.safeZones = const [],
  });

  final String title;
  final List<FamilyMapPin> pins;
  final List<SafeZoneCircle> safeZones;

  static const bool mapsEnabled = bool.fromEnvironment('ENABLE_GOOGLE_MAPS', defaultValue: false);

  @override
  Widget build(BuildContext context) {
    final canRenderNativeMap = !kIsWeb && mapsEnabled;
    if (!canRenderNativeMap) {
      return Container(
        height: 170,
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
            Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
            Text(
              'Google Maps SDK wired · ${pins.length} pin(s), ${safeZones.length} safe zone(s)',
              style: const TextStyle(fontSize: 11, color: Color(0xFF475569)),
            ),
            const Text(
              'Set GOOGLE_MAPS_API_KEY + --dart-define=ENABLE_GOOGLE_MAPS=true on device',
              style: TextStyle(fontSize: 10, color: Color(0xFF64748B)),
            ),
          ],
        ),
      );
    }

    final initialCenter = pins.isNotEmpty
        ? LatLng(pins.first.lat, pins.first.lng)
        : const LatLng(26.8467, 80.9462);

    final markers = pins
        .map(
          (p) => Marker(
            markerId: MarkerId(p.id),
            position: LatLng(p.lat, p.lng),
            infoWindow: InfoWindow(title: p.label, snippet: p.isPaused ? 'Paused' : 'Active'),
            icon: BitmapDescriptor.defaultMarkerWithHue(
              p.isPaused ? BitmapDescriptor.hueOrange : BitmapDescriptor.hueAzure,
            ),
          ),
        )
        .toSet();

    final circles = safeZones
        .map(
          (z) => Circle(
            circleId: CircleId(z.id),
            center: LatLng(z.lat, z.lng),
            radius: z.radiusMeters,
            fillColor: const Color(0x330F766E),
            strokeColor: const Color(0xFF0F766E),
            strokeWidth: 2,
          ),
        )
        .toSet();

    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: SizedBox(
        height: 200,
        child: GoogleMap(
          initialCameraPosition: CameraPosition(target: initialCenter, zoom: 14),
          markers: markers,
          circles: circles,
          myLocationButtonEnabled: true,
          zoomControlsEnabled: false,
        ),
      ),
    );
  }
}
