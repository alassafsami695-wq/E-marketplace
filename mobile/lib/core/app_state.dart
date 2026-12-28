import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api_client.dart';
import 'models.dart';

/// الحالة العامة للتطبيق: الجلسة، السلة، المفضلة، الإعدادات، الإشعارات.
class AppState extends ChangeNotifier {
  AppState() {
    api = ApiClient(onUnauthorized: _onUnauthorized);
  }

  static const String _kToken = 'fs_token';
  static const String _kCart = 'fs_cart_v1';
  static const String _kDeviceToken = 'fs_fcm_token';

  late final ApiClient api;
  SharedPreferences? _prefs;

  bool booting = true;
  AppUser? user;
  PublicSettings settings = PublicSettings();
  final Set<int> favoriteIds = {};
  final List<CartLine> cart = [];
  int unreadCount = 0;
  String? deviceToken;

  bool get isLoggedIn => user != null;
  int get cartCount => cart.fold(0, (sum, l) => sum + l.qty);
  double get cartSubtotal => cart.fold(0.0, (sum, l) => sum + l.lineTotal);

  /// حساب الشحن الموحّد: مجاني عند تجاوز الحد بعد الخصم وإلا قيمة الشحن الثابتة.
  double shippingFor(double subtotal, double discount) {
    if (cart.isEmpty) return 0;
    final afterDiscount = subtotal - discount;
    if (settings.freeShippingThreshold > 0 && afterDiscount >= settings.freeShippingThreshold) return 0;
    return settings.shippingFee;
  }

  Future<void> bootstrap() async {
    try {
      _prefs = await SharedPreferences.getInstance();
      final token = _prefs?.getString(_kToken);
      deviceToken = _prefs?.getString(_kDeviceToken);
      _restoreCart();

      if (token != null && token.isNotEmpty) {
        api.token = token;
        try {
          final res = await api.get('/auth/me');
          user = AppUser.fromJson(asMap(res['data']));
        } on ApiException catch (e) {
          if (e.isUnauthorized || e.statusCode == 403) {
            await _clearSession();
          }
          // أخطاء الشبكة: نُبقي التوكن ونكمل في وضع غير متصل.
        }
      }
    } catch (_) {
      // نتجاهل أي خطأ في التخزين المحلي حتى لا يتعطل الإقلاع.
    } finally {
      booting = false;
      notifyListeners();
    }

    unawaited(loadSettings());
    if (isLoggedIn) {
      unawaited(loadFavorites());
      unawaited(refreshUnread());
      unawaited(registerDeviceTokenIfPossible());
    }
  }

  /* ============================== المصادقة ============================== */

  Future<void> login(String email, String password) async {
    final res = await api.post('/auth/login', auth: false, body: {'email': email.trim(), 'password': password});
    await _applyAuth(asMap(res['data']));
  }

  Future<void> register({
    required String name,
    required String email,
    String? phone,
    required String password,
    required String passwordConfirmation,
  }) async {
    final res = await api.post('/auth/register', auth: false, body: {
      'name': name.trim(),
      'email': email.trim(),
      'phone': (phone ?? '').trim().isEmpty ? null : phone!.trim(),
      'password': password,
      'password_confirmation': passwordConfirmation,
    });
    await _applyAuth(asMap(res['data']));
  }

  Future<void> _applyAuth(Map<String, dynamic> data) async {
    final token = asStringOrNull(data['token']);
    final u = data['user'];
    if (token == null || u is! Map) throw ApiException('استجابة غير متوقعة من الخادم.');
    api.token = token;
    user = AppUser.fromJson(asMap(u));
    await _prefs?.setString(_kToken, token);
    notifyListeners();
    unawaited(loadFavorites());
    unawaited(refreshUnread());
    unawaited(registerDeviceTokenIfPossible());
  }

  Future<void> logout() async {
    try {
      await api.post('/auth/logout');
    } catch (_) {
      // حتى لو فشل الاتصال بالخادم نُنهي الجلسة محلياً.
    }
    await _clearSession();
    notifyListeners();
  }

  Future<void> _clearSession() async {
    api.token = null;
    user = null;
    favoriteIds.clear();
    unreadCount = 0;
    await _prefs?.remove(_kToken);
  }

  void _onUnauthorized() {
    if (user == null) return;
    scheduleMicrotask(() async {
      await _clearSession();
      notifyListeners();
    });
  }

  Future<void> refreshProfile() async {
    if (!isLoggedIn) return;
    try {
      final res = await api.get('/auth/me');
      user = AppUser.fromJson(asMap(res['data']));
      notifyListeners();
    } catch (_) {}
  }

  /* ============================== الإعدادات العامة ============================== */

  Future<void> loadSettings() async {
    try {
      final res = await api.get('/settings/public', auth: false);
      settings = PublicSettings.fromJson(asMap(res['data']));
      notifyListeners();
    } catch (_) {}
  }

  /* ============================== المفضلة المتزامنة ============================== */

  bool isFavorite(int productId) => favoriteIds.contains(productId);

  Future<void> loadFavorites() async {
    if (!isLoggedIn) return;
    try {
      final res = await api.get('/favorites');
      final ids = (asMap(res['data'])['ids'] as List?) ?? const [];
      favoriteIds
        ..clear()
        ..addAll(ids.map((e) => asInt(e)));
      notifyListeners();
    } catch (_) {}
  }

  /// يعيد حالة الإضافة (true = أُضيف للمفضلة). يرمي استثناء 401 إذا لم يكن مسجلاً.
  Future<bool> toggleFavorite(int productId) async {
    if (!isLoggedIn) {
      throw ApiException('سجّل الدخول لحفظ مفضلتك ومزامنتها على جميع أجهزتك.', statusCode: 401);
    }
    final res = await api.post('/favorites/$productId');
    final data = asMap(res['data']);
    final favorited = asBool(data['favorited'], !favoriteIds.contains(productId));
    if (favorited) {
      favoriteIds.add(productId);
    } else {
      favoriteIds.remove(productId);
    }
    notifyListeners();
    return favorited;
  }

  /* ============================== السلة (محلية + تُرسل للخادم عند الطلب) ============================== */

  void _restoreCart() {
    final raw = _prefs?.getString(_kCart);
    if (raw == null || raw.isEmpty) return;
    try {
      final list = jsonDecode(raw);
      if (list is List) {
        cart
          ..clear()
          ..addAll(list.whereType<Map>().map((e) => CartLine.fromJson(Map<String, dynamic>.from(e))));
      }
    } catch (_) {
      // تجاهل السلة التالفة.
    }
  }

  Future<void> _saveCart() async {
    try {
      await _prefs?.setString(_kCart, jsonEncode(cart.map((e) => e.toJson()).toList()));
    } catch (_) {}
  }

  void addToCart(CartLine line, int qty) {
    final addQty = qty.clamp(1, 20);
    final idx = cart.indexWhere((l) => l.variantId == line.variantId);
    if (idx >= 0) {
      final existing = cart[idx];
      existing.qty = (existing.qty + addQty).clamp(1, existing.maxStock <= 0 ? 20 : existing.maxStock.clamp(1, 20));
      existing.price = line.price;
    } else {
      line.qty = addQty.clamp(1, line.maxStock <= 0 ? 20 : line.maxStock.clamp(1, 20));
      cart.add(line);
    }
    notifyListeners();
    unawaited(_saveCart());
  }

  void updateQty(int variantId, int qty) {
    final idx = cart.indexWhere((l) => l.variantId == variantId);
    if (idx < 0) return;
    final line = cart[idx];
    final max = line.maxStock <= 0 ? 20 : line.maxStock.clamp(1, 20);
    if (qty <= 0) {
      cart.removeAt(idx);
    } else {
      line.qty = qty.clamp(1, max);
    }
    notifyListeners();
    unawaited(_saveCart());
  }

  void removeFromCart(int variantId) {
    cart.removeWhere((l) => l.variantId == variantId);
    notifyListeners();
    unawaited(_saveCart());
  }

  void clearCart() {
    cart.clear();
    notifyListeners();
    unawaited(_saveCart());
  }

  /* ============================== الإشعارات ============================== */

  Future<void> refreshUnread() async {
    if (!isLoggedIn) return;
    try {
      final res = await api.get('/notifications');
      unreadCount = asInt(asMap(res['data'])['unread_count']);
      notifyListeners();
    } catch (_) {}
  }

  /* ============================== أجهزة الإشعارات الفورية (FCM) ============================== */

  Future<void> saveDeviceToken(String token) async {
    deviceToken = token;
    await _prefs?.setString(_kDeviceToken, token);
    await registerDeviceTokenIfPossible();
  }

  Future<void> registerDeviceTokenIfPossible() async {
    final token = deviceToken;
    if (token == null || token.isEmpty || !isLoggedIn) return;
    try {
      await api.post('/device-tokens', body: {
        'token': token,
        'platform': defaultTargetPlatform == TargetPlatform.iOS ? 'ios' : 'android',
      });
    } catch (_) {
      // التسجيل الفوري غير حاسم — الإشعارات تبقى محفوظة في قاعدة البيانات.
    }
  }

  Future<void> unregisterDeviceToken() async {
    final token = deviceToken;
    if (token == null || token.isEmpty) return;
    try {
      await api.delete('/device-tokens?token=${Uri.encodeQueryComponent(token)}');
    } catch (_) {}
  }
}
