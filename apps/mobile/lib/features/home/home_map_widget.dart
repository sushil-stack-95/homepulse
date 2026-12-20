import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart' as gmaps;
import 'package:latlong2/latlong.dart' as osm;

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

/// Dual-engine map widget:
/// - Default (FREE, ₹0, no API key / no card): OpenStreetMap via `flutter_map` (Android, iOS & Web)
/// - Optional Google Maps SDK: pass `--dart-define=ENABLE_GOOGLE_MAPS=true` with GOOGLE_MAPS_API_KEY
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

  static const bool useGoogleMaps = bool.fromEnvironment('ENABLE_GOOGLE_MAPS', defaultValue: false);
  // Production tip: pass a commercial tile host (MapTiler/Stadia/Geoapify) via --dart-define=MAP_TILE_URL=...
  static const String tileUrlTemplate = String.fromEnvironment(
    'MAP_TILE_URL',
    defaultValue: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  );

  @override
  Widget build(BuildContext context) {
    final centerLat = pins.isNotEmpty ? pins.first.lat : 26.8467;
    final centerLng = pins.isNotEmpty ? pins.first.lng : 80.9462;

    if (!kIsWeb && useGoogleMaps) {
      final markers = pins
          .map(
            (p) => gmaps.Marker(
              markerId: gmaps.MarkerId(p.id),
              position: gmaps.LatLng(p.lat, p.lng),
              infoWindow: gmaps.InfoWindow(title: p.label, snippet: p.isPaused ? 'Paused' : 'Active'),
              icon: gmaps.BitmapDescriptor.defaultMarkerWithHue(
                p.isPaused ? gmaps.BitmapDescriptor.hueOrange : gmaps.BitmapDescriptor.hueAzure,
              ),
            ),
          )
          .toSet();

      final circles = safeZones
          .map(
            (z) => gmaps.Circle(
              circleId: gmaps.CircleId(z.id),
              center: gmaps.LatLng(z.lat, z.lng),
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
          height: 220,
          child: gmaps.GoogleMap(
            initialCameraPosition: gmaps.CameraPosition(target: gmaps.LatLng(centerLat, centerLng), zoom: 14),
            markers: markers,
            circles: circles,
            myLocationButtonEnabled: true,
            zoomControlsEnabled: false,
          ),
        ),
      );
    }

    // Default: Free OpenStreetMap interactive map (zero card / zero billing)
    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: SizedBox(
        height: 220,
        child: Stack(
          children: [
            FlutterMap(
              options: MapOptions(
                initialCenter: osm.LatLng(centerLat, centerLng),
                initialZoom: 14.5,
              ),
              children: [
                TileLayer(
                  urlTemplate: tileUrlTemplate,
                  userAgentPackageName: 'com.homepulse.family',
                ),
                CircleLayer(
                  circles: safeZones
                      .map(
                        (z) => CircleMarker(
                          point: osm.LatLng(z.lat, z.lng),
                          radius: z.radiusMeters,
                          useRadiusInMeter: true,
                          color: const Color(0x330F766E),
                          borderColor: const Color(0xFF0F766E),
                          borderStrokeWidth: 2,
                        ),
                      )
                      .toList(),
                ),
                MarkerLayer(
                  markers: pins
                      .map(
                        (p) => Marker(
                          point: osm.LatLng(p.lat, p.lng),
                          width: 44,
                          height: 44,
                          child: Tooltip(
                            message: p.label,
                            child: Icon(
                              Icons.location_pin,
                              size: 40,
                              color: p.isPaused ? const Color(0xFFD97706) : const Color(0xFF0F766E),
                            ),
                          ),
                        ),
                      )
                      .toList(),
                ),
                const RichAttributionWidget(
                  attributions: [
                    TextSourceAttribution('OpenStreetMap contributors'),
                  ],
                ),
              ],
            ),
            Positioned(
              top: 8,
              left: 8,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.92),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  '$title · OSM Free Map',
                  style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF0F172A)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
