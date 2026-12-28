import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

/// خطأ موحّد قادم من الـ API (مع رسالة عربية جاهزة للعرض).
class ApiException implements Exception {
  ApiException(this.message, {this.statusCode = 0, this.errors = const {}});

  final String message;
  final int statusCode;
  final Map<String, dynamic> errors;

  bool get isUnauthorized => statusCode == 401;
  bool get isNetwork => statusCode == 0;

  @override
  String toString() => message;
}

/// عميل REST بسيط للتعامل مع Laravel Sanctum (Bearer Tokens).
///
/// عنوان الخادم قابل للتغيير عند البناء:
///   flutter run --dart-define=API_BASE_URL=http://192.168.1.10:8000/api
/// الافتراضي `http://10.0.2.2:8000/api` لمحاكي أندرويد (يعادل 127.0.0.1 على الجهاز).
class ApiClient {
  ApiClient({String? baseUrl, this.onUnauthorized}) : baseUrl = (baseUrl ?? defaultBaseUrl).replaceAll(RegExp(r'/$'), '');

  static const String defaultBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: kIsWeb ? 'http://127.0.0.1:8000/api' : 'http://10.0.2.2:8000/api',
  );

  final String baseUrl;
  String? token;
  void Function()? onUnauthorized;

  static const Duration _timeout = Duration(seconds: 25);

  Map<String, String> _headers({bool json = true}) => {
        'Accept': 'application/json',
        if (json) 'Content-Type': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      };

  Uri _uri(String path, [Map<String, dynamic>? query]) {
    final cleanPath = path.startsWith('/') ? path : '/$path';
    final qp = <String, String>{};
    query?.forEach((key, value) {
      if (value == null) return;
      final s = value.toString();
      if (s.isEmpty) return;
      qp[key] = s;
    });
    final uri = Uri.parse('$baseUrl$cleanPath');
    return qp.isEmpty ? uri : uri.replace(queryParameters: {...uri.queryParameters, ...qp});
  }

  Future<Map<String, dynamic>> get(String path, {Map<String, dynamic>? query, bool auth = true}) =>
      _send(() => http.get(_uri(path, query), headers: _headers(json: false)), auth: auth);

  Future<Map<String, dynamic>> post(String path, {Object? body, bool auth = true}) =>
      _send(() => http.post(_uri(path), headers: _headers(), body: jsonEncode(body ?? const {})), auth: auth);

  Future<Map<String, dynamic>> put(String path, {Object? body}) =>
      _send(() => http.put(_uri(path), headers: _headers(), body: jsonEncode(body ?? const {})));

  Future<Map<String, dynamic>> patch(String path, {Object? body}) =>
      _send(() => http.patch(_uri(path), headers: _headers(), body: jsonEncode(body ?? const {})));

  Future<Map<String, dynamic>> delete(String path) =>
      _send(() => http.delete(_uri(path), headers: _headers(json: false)));

  Future<Map<String, dynamic>> _send(Future<http.Response> Function() request, {bool auth = true}) async {
    http.Response res;
    try {
      res = await request().timeout(_timeout);
    } on TimeoutException {
      throw ApiException('انتهت مهلة الاتصال بالخادم. تحقّق من اتصالك وحاول مجدداً.');
    } on http.ClientException {
      throw ApiException('تعذّر الاتصال بالخادم. تحقّق من الشبكة وحاول مجدداً.');
    } catch (e) {
      final msg = e.toString();
      if (msg.contains('SocketException') || msg.contains('Failed host lookup') || msg.contains('Connection refused') || msg.contains('XMLHttpRequest error')) {
        throw ApiException('تعذّر الاتصال بالخادم. تأكّد من تشغيل الخدمة ومن عنوان الخادم.');
      }
      throw ApiException('حدث خطأ غير متوقع أثناء الاتصال بالخادم.');
    }

    Map<String, dynamic> decoded;
    try {
      final raw = res.body.isEmpty ? '{}' : utf8.decode(res.bodyBytes);
      final json = jsonDecode(raw);
      decoded = json is Map<String, dynamic> ? json : {'data': json};
    } catch (_) {
      decoded = {};
    }

    if (res.statusCode >= 200 && res.statusCode < 300) {
      return decoded;
    }

    if (res.statusCode == 401 && auth) {
      onUnauthorized?.call();
    }

    final errors = decoded['errors'] is Map<String, dynamic> ? decoded['errors'] as Map<String, dynamic> : <String, dynamic>{};
    String message = (decoded['message'] ?? '').toString().trim();
    if (message.isEmpty || message == 'Unauthenticated.') {
      message = switch (res.statusCode) {
        401 => 'انتهت الجلسة. يرجى تسجيل الدخول مجدداً.',
        403 => 'غير مصرح لك بهذا الإجراء.',
        404 => 'العنصر المطلوب غير موجود.',
        422 => 'يرجى التحقق من البيانات المدخلة.',
        429 => 'محاولات كثيرة، يرجى الانتظار قليلاً ثم المحاولة مجدداً.',
        >= 500 => 'حدث خطأ في الخادم، حاول مجدداً بعد قليل.',
        _ => 'تعذّر إتمام الطلب (${res.statusCode}).',
      };
    } else if (res.statusCode == 422 && errors.isNotEmpty && message.contains('البيانات')) {
      final first = errors.values.first;
      if (first is List && first.isNotEmpty) message = first.first.toString();
    }

    throw ApiException(message, statusCode: res.statusCode, errors: errors);
  }
}

/// يحوّل مسارات الصور المخزّنة على الخادم إلى عنوان يمكن للجهاز الوصول إليه.
/// (عند تشغيل التطبيق على محاكي أندرويد يكون الخادم على 10.0.2.2 بدلاً من 127.0.0.1).
String resolveApiUrl(String? url) {
  if (url == null || url.isEmpty) return '';
  if (!url.startsWith('http')) return url;
  final api = Uri.tryParse(ApiClient.defaultBaseUrl);
  if (api == null) return url;
  final u = Uri.tryParse(url);
  if (u == null) return url;
  final localHosts = {'127.0.0.1', 'localhost', '0.0.0.0'};
  if (localHosts.contains(u.host) && !localHosts.contains(api.host)) {
    return u.replace(scheme: api.scheme, host: api.host, port: api.hasPort ? api.port : null).toString();
  }
  return url;
}
