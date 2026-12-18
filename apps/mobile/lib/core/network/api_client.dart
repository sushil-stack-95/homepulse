import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';
import '../config/app_config.dart';

class ApiClient {
  ApiClient()
      : _dio = Dio(
          BaseOptions(
            baseUrl: AppConfig.apiBaseUrl,
            connectTimeout: const Duration(seconds: 10),
            receiveTimeout: const Duration(seconds: 15),
            headers: const {'X-Client-Platform': 'android'},
          ),
        ) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _secure.read(key: _tokenKey);
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
      ),
    );
  }

  static const _tokenKey = 'hp_consumer_access_token';
  final Dio _dio;
  final FlutterSecureStorage _secure = const FlutterSecureStorage();
  final Uuid _uuid = const Uuid();

  Future<void> saveToken(String token) => _secure.write(key: _tokenKey, value: token);

  /// Instant wipe called on logout, admin deactivation, or FORCE_LOGOUT_WIPE push.
  Future<void> wipeLocalSession() async {
    await _secure.deleteAll();
    final prefs = await SharedPreferences.getInstance();
    await prefs.clear();
  }

  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    final res = await _dio.get<Map<String, dynamic>>(path, queryParameters: query);
    return res.data?['data'];
  }

  Future<Map<String, dynamic>> postIdempotent(
    String path,
    Map<String, dynamic> body,
  ) async {
    final res = await _dio.post<Map<String, dynamic>>(
      path,
      data: body,
      options: Options(headers: {'Idempotency-Key': _uuid.v4()}),
    );
    return (res.data?['data'] as Map<String, dynamic>?) ?? {};
  }

  Future<Map<String, dynamic>> patch(String path, Map<String, dynamic> body) async {
    final res = await _dio.patch<Map<String, dynamic>>(path, data: body);
    return (res.data?['data'] as Map<String, dynamic>?) ?? {};
  }

  Future<Map<String, dynamic>> delete(String path) async {
    final res = await _dio.delete<Map<String, dynamic>>(path);
    return (res.data?['data'] as Map<String, dynamic>?) ?? {};
  }
}
