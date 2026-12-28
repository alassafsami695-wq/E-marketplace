import 'dart:convert';
import 'dart:math';

import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'order_detail_screen.dart';

/// إتمام الطلب في صفحة واحدة: العنوان + طريقة الدفع + الكوبون + الملخص.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _districtCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  final _couponCtrl = TextEditingController();
  final _walletCtrl = TextEditingController();

  List<Address> _addresses = [];
  int? _selectedAddressId;
  bool _saveAddress = true;
  String _payment = 'cod';
  double _walletBalance = 0;
  bool _useWallet = false;
  String? _lastPayload;
  String? _checkoutKey;

  Future<void> _loadWallet() async {
    try {
      final response = await AppScope.of(context).api.get('/wallet');
      if (mounted) setState(() => _walletBalance = asDouble(asMap(response['data'])['balance']));
    } on ApiException {
      // Wallet availability is independent of address loading.
    }
  }
  bool _loading = true;
  bool _submitting = false;
  bool _couponBusy = false;
  String? _error;
  String? _couponError;
  String? _couponMessage;
  String? _appliedCode;
  double _discount = 0;
  Order? _placed;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _init());
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _cityCtrl.dispose();
    _districtCtrl.dispose();
    _addressCtrl.dispose();
    _notesCtrl.dispose();
    _couponCtrl.dispose();
    _walletCtrl.dispose();
    super.dispose();
  }

  Future<void> _init() async {
    final state = AppScope.of(context);
    if (state.user?.role == 'customer') _loadWallet();
    try {
      final res = await state.api.get('/addresses');
      if (!mounted) return;
      final list = asMapList(res['data']).map(Address.fromJson).toList();
      setState(() {
        _addresses = list;
        _loading = false;
      });
      if (list.isNotEmpty) {
        final def = list.firstWhere((a) => a.isDefault, orElse: () => list.first);
        _selectAddress(def);
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
    // إن كانت السلة فارغة (مثلاً بعد إتمام طلب) لا نفعل شيئاً.
    if (state.cart.isEmpty && _placed == null && mounted) {
      // نترك الشاشة تعرض رسالة السلة الفارغة.
    }
  }

  void _selectAddress(Address a) {
    setState(() {
      _selectedAddressId = a.id;
      _nameCtrl.text = a.recipientName;
      _phoneCtrl.text = a.phone;
      _cityCtrl.text = a.city;
      _districtCtrl.text = a.district ?? '';
      _addressCtrl.text = a.streetAddress;
    });
  }

  Future<void> _applyCoupon() async {
    final state = AppScope.of(context);
    final code = _couponCtrl.text.trim().toUpperCase();
    setState(() {
      _couponError = null;
      _couponMessage = null;
    });
    if (code.isEmpty) {
      setState(() => _couponError = 'يرجى إدخال كود الخصم.');
      return;
    }
    setState(() => _couponBusy = true);
    try {
      final res = await state.api.post('/coupons/validate', body: {'code': code, 'subtotal': state.cartSubtotal}, auth: false);
      if (!mounted) return;
      final result = CouponValidation.fromJson(asMap(res['data']));
      if (result.valid) {
        setState(() {
          _appliedCode = result.code ?? code;
          _discount = result.discount;
          _couponMessage = result.message.isNotEmpty ? result.message : 'تم تطبيق الكوبون بنجاح';
          _couponBusy = false;
        });
      } else {
        setState(() {
          _appliedCode = null;
          _discount = 0;
          _couponError = result.message.isNotEmpty ? result.message : 'كود الخصم غير صالح.';
          _couponBusy = false;
        });
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _couponError = e.message;
        _couponBusy = false;
      });
    }
  }

  void _removeCoupon() {
    setState(() {
      _appliedCode = null;
      _discount = 0;
      _couponMessage = null;
      _couponError = null;
      _couponCtrl.clear();
    });
  }

  Future<void> _submit() async {
    final state = AppScope.of(context);
    setState(() => _error = null);
    if (!(_formKey.currentState?.validate() ?? false)) {
      setState(() => _error = 'يرجى تعبئة جميع حقول عنوان التوصيل المطلوبة.');
      return;
    }
    if (state.cart.isEmpty) {
      setState(() => _error = 'سلتك فارغة.');
      return;
    }
    setState(() => _submitting = true);
    try {
      final payload = <String, dynamic>{
        'items': state.cart.map((l) => {'variant_id': l.variantId, 'quantity': l.qty}).toList(),
        'payment_method': _payment,
        'use_wallet': _useWallet,
        if (_useWallet && _walletCtrl.text.trim().isNotEmpty) 'wallet_amount': _walletCtrl.text.trim(),
        'shipping': {
          'name': _nameCtrl.text.trim(),
          'phone': _phoneCtrl.text.trim(),
          'city': _cityCtrl.text.trim(),
          'district': _districtCtrl.text.trim().isEmpty ? null : _districtCtrl.text.trim(),
          'address': _addressCtrl.text.trim(),
        },
        'notes': _notesCtrl.text.trim().isEmpty ? null : _notesCtrl.text.trim(),
      };
      if (_appliedCode != null) payload['coupon_code'] = _appliedCode;
      if (_selectedAddressId == null && _saveAddress) {
        payload['save_address'] = true;
        payload['address_label'] = 'المنزل';
      }
      final serialized = jsonEncode(payload);
      if (_lastPayload != serialized) {
        final random = Random.secure();
        _checkoutKey = List.generate(16, (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
        _lastPayload = serialized;
      }
      payload['checkout_key'] = _checkoutKey;
      final res = await state.api.post('/orders', body: payload);
      if (!mounted) return;
      final order = Order.fromJson(asMap(res['data']));
      state.clearCart();
      state.refreshUnread();
      setState(() {
        _placed = order;
        _submitting = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.isUnauthorized) {
        Navigator.of(context).pop();
        return;
      }
      setState(() {
        _error = e.message;
        _submitting = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    if (_placed != null) return _buildSuccess(_placed!);

    final subtotal = state.cartSubtotal;
    final discount = _discount > subtotal ? subtotal : _discount;
    final shipping = state.shippingFor(subtotal, discount);
    final total = subtotal - discount + shipping;
    final walletLimit = min(_walletBalance, total);
    final walletApplied = min(walletLimit, double.tryParse(_walletCtrl.text.trim()) ?? walletLimit);

    return Scaffold(
      appBar: const StoreAppBar(title: 'إتمام الطلب'),
      body: _loading
          ? const LoadingView()
          : state.cart.isEmpty
              ? EmptyState(
                  icon: Icons.shopping_bag_outlined,
                  title: 'سلتك فارغة',
                  text: 'أضيفي قطعة أو أكثر إلى السلة ثم عودي لإتمام الطلب.',
                  actionLabel: 'رجوع',
                  onAction: () => Navigator.of(context).pop(),
                )
              : Form(
                  key: _formKey,
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                    children: [
                      if (_error != null) ...[
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(14)),
                          child: Row(
                            children: [
                              const Icon(Icons.error_outline_rounded, color: AppColors.red, size: 19),
                              const SizedBox(width: 8),
                              Expanded(child: Text(_error!, style: const TextStyle(color: AppColors.red, fontSize: 13, fontWeight: FontWeight.w700, height: 1.6))),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],

                      // ------------------------------ 1) Address ------------------------------
                      _StepHeader(number: 1, title: 'عنوان التوصيل'),
                      const SizedBox(height: 10),
                      if (_addresses.isNotEmpty) ...[
                        SizedBox(
                          height: 40,
                          child: ListView.separated(
                            scrollDirection: Axis.horizontal,
                            itemCount: _addresses.length + 1,
                            separatorBuilder: (_, _) => const SizedBox(width: 8),
                            itemBuilder: (context, i) {
                              if (i == _addresses.length) {
                                return ChoiceChip(
                                  label: const Text('عنوان جديد'),
                                  selected: _selectedAddressId == null,
                                  onSelected: (_) => setState(() {
                                    _selectedAddressId = null;
                                    _nameCtrl.clear();
                                    _phoneCtrl.clear();
                                    _cityCtrl.clear();
                                    _districtCtrl.clear();
                                    _addressCtrl.clear();
                                  }),
                                );
                              }
                              final a = _addresses[i];
                              return ChoiceChip(
                                label: Text('${a.label ?? 'عنوان'} • ${a.city}'),
                                selected: _selectedAddressId == a.id,
                                onSelected: (_) => _selectAddress(a),
                              );
                            },
                          ),
                        ),
                        if (_selectedAddressId != null) Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Text(
                            _addresses.firstWhere((a) => a.id == _selectedAddressId).summary,
                            style: const TextStyle(fontSize: 12, color: AppColors.muted, height: 1.6),
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      Row(
                        children: [
                          Expanded(child: _Field(controller: _nameCtrl, label: 'الاسم الكامل', hint: 'مثال: نورة العتيبي', validator: _required('يرجى إدخال اسم المستلم'))),
                          const SizedBox(width: 10),
                          Expanded(child: _Field(controller: _phoneCtrl, label: 'رقم الجوال', hint: '05xxxxxxxx', keyboard: TextInputType.phone, ltr: true, validator: _required('يرجى إدخال رقم الجوال'))),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(child: _Field(controller: _cityCtrl, label: 'المدينة', hint: 'دمشق', validator: _required('يرجى إدخال المدينة'))),
                          const SizedBox(width: 10),
                          Expanded(child: _Field(controller: _districtCtrl, label: 'الحي (اختياري)', hint: 'العليا')),
                        ],
                      ),
                      const SizedBox(height: 12),
                      _Field(controller: _addressCtrl, label: 'العنوان التفصيلي', hint: 'اسم الشارع، رقم المبنى، الشقة', maxLines: 2, validator: _required('يرجى إدخال العنوان التفصيلي')),
                      if (_selectedAddressId == null) ...[
                        const SizedBox(height: 4),
                        CheckboxListTile(
                          value: _saveAddress,
                          onChanged: (v) => setState(() => _saveAddress = v ?? false),
                          title: const Text('حفظ هذا العنوان في حسابي', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                          controlAffinity: ListTileControlAffinity.leading,
                          contentPadding: EdgeInsets.zero,
                          dense: true,
                          activeColor: AppColors.accent,
                        ),
                      ],
                      const SizedBox(height: 8),
                      _Field(controller: _notesCtrl, label: 'ملاحظات للطلب (اختياري)', hint: 'مثال: يُفضّل التوصيل بعد الخامسة مساءً', maxLines: 2),

                      const SizedBox(height: 22),
                      // ------------------------------ 2) Payment ------------------------------
                      _StepHeader(number: 2, title: 'طريقة الدفع'),
                      const SizedBox(height: 10),
                      _PaymentTile(
                        selected: _payment == 'cod',
                        icon: Icons.payments_outlined,
                        title: 'الدفع عند الاستلام',
                        subtitle: 'ادفعي نقداً أو بالشبكة لمندوب التوصيل عند وصول الطرد',
                        onTap: () => setState(() => _payment = 'cod'),
                      ),
                      const SizedBox(height: 8),
                      _PaymentTile(
                        selected: _payment == 'card',
                        icon: Icons.credit_card_rounded,
                        title: 'بطاقة مدى / فيزا / ماستركارد',
                        subtitle: 'دفع إلكتروني تجريبي آمن — لن يتم خصم أي مبلغ حقيقي',
                        onTap: () => setState(() => _payment = 'card'),
                      ),

                      const SizedBox(height: 22),
                      if (_walletBalance > 0)
                        CheckboxListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text('استخدام رصيد المحفظة (${formatSyp(_walletBalance)})'),
                          subtitle: _useWallet ? Text('من المحفظة ${formatSyp(walletApplied)} · المتبقي ${formatSyp(max(0, total - walletApplied))}') : null,
                          value: _useWallet,
                          onChanged: _submitting ? null : (value) => setState(() => _useWallet = value ?? false),
                        ),
                      if (_useWallet)
                        TextFormField(
                          controller: _walletCtrl,
                          enabled: !_submitting,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          decoration: const InputDecoration(labelText: 'المبلغ من المحفظة (اختياري)'),
                          onChanged: (_) => setState(() {}),
                          validator: (value) {
                            final amount = value?.trim() ?? '';
                            if (amount.isEmpty) return null;
                            final parsed = double.tryParse(amount);
                            if (!RegExp(r'^\d+(\.\d{1,2})?$').hasMatch(amount) ||
                                parsed == null || parsed <= 0 || parsed > walletLimit) {
                              return 'أدخل مبلغاً صالحاً ضمن الرصيد وقيمة الطلب.';
                            }
                            return null;
                          },
                        ),
                      // ------------------------------ 3) Coupon ------------------------------
                      const _StepHeader(number: 3, title: 'كود الخصم'),
                      const SizedBox(height: 10),
                      if (_appliedCode != null)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          decoration: BoxDecoration(color: AppColors.greenSoft, borderRadius: BorderRadius.circular(14)),
                          child: Row(
                            children: [
                              const Icon(Icons.local_offer_outlined, size: 19, color: AppColors.green),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'تم تطبيق الكوبون $_appliedCode — خصم ${formatSyp(discount)}${_couponMessage != null ? '\n$_couponMessage' : ''}',
                                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.green, height: 1.6),
                                ),
                              ),
                              TextButton(onPressed: _removeCoupon, child: const Text('إزالة', style: TextStyle(color: AppColors.green))),
                            ],
                          ),
                        )
                      else
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _couponCtrl,
                                textDirection: TextDirection.ltr,
                                textAlign: TextAlign.right,
                                textCapitalization: TextCapitalization.characters,
                                decoration: const InputDecoration(hintText: 'أدخلي كود الخصم (مثال: WELCOME10)', prefixIcon: Icon(Icons.local_offer_outlined, size: 20)),
                              ),
                            ),
                            const SizedBox(width: 8),
                            SizedBox(
                              height: 50,
                              child: FilledButton(
                                onPressed: _couponBusy ? null : _applyCoupon,
                                style: FilledButton.styleFrom(minimumSize: const Size(84, 50), padding: const EdgeInsets.symmetric(horizontal: 14)),
                                child: _couponBusy
                                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                                    : const Text('تطبيق'),
                              ),
                            ),
                          ],
                        ),
                      if (_couponError != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(_couponError!, style: const TextStyle(fontSize: 12.5, color: AppColors.red, fontWeight: FontWeight.w600))),

                      const SizedBox(height: 22),
                      // ------------------------------ 4) Summary ------------------------------
                      const _StepHeader(number: 4, title: 'ملخص الطلب'),
                      const SizedBox(height: 10),
                      AppCard(
                        child: Column(
                          children: [
                            InfoRow(label: 'مجموع القطع (${state.cartCount})', value: formatSyp(subtotal)),
                            if (discount > 0) InfoRow(label: 'الخصم', value: '- ${formatSyp(discount)}', valueColor: AppColors.green),
                            InfoRow(label: 'الشحن الموحّد', value: shipping == 0 ? 'مجاني' : formatSyp(shipping), valueColor: shipping == 0 ? AppColors.green : null),
                            const SizedBox(height: 6),
                            const Divider(),
                            const SizedBox(height: 6),
                            InfoRow(label: 'الإجمالي المستحق', value: formatSyp(total), bold: true),
                            const SizedBox(height: 10),
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                              decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(12)),
                              child: const Text(
                                'إذا كانت قطعك من أكثر من وكالة، يُقسَّم الطلب داخلياً على الوكالات (Split Orders) مع بقاء طرد واحد وشحن موحّد. يبقى الطلب «قيد التأكيد من الوكالة» حتى تؤكد الوكالة توفر القطع.',
                                style: TextStyle(fontSize: 12, color: AppColors.muted, height: 1.8),
                              ),
                            ),
                            const SizedBox(height: 14),
                            FilledButton.icon(
                              onPressed: _submitting ? null : _submit,
                              icon: _submitting
                                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                                  : const Icon(Icons.check_circle_outline_rounded, size: 20),
                              label: Text(_submitting ? 'جارٍ تأكيد الطلب...' : 'تأكيد الطلب — ${formatSyp(total)}'),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
    );
  }

  Widget _buildSuccess(Order order) {
    return Scaffold(
      appBar: const StoreAppBar(title: 'تم الطلب'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(24, 30, 24, 28),
        children: [
          Container(
            width: 88,
            height: 88,
            decoration: const BoxDecoration(color: AppColors.greenSoft, shape: BoxShape.circle),
            child: const Icon(Icons.check_rounded, size: 46, color: AppColors.green),
          ),
          const SizedBox(height: 18),
          const Text('تم استلام طلبك بنجاح', textAlign: TextAlign.center, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
          const SizedBox(height: 8),
          Text(
            'رقم الطلب: ${order.orderNumber}',
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.accent),
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: AppColors.amberSoft, borderRadius: BorderRadius.circular(16)),
            child: const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.hourglass_top_rounded, size: 20, color: AppColors.amber),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'الطلب الآن «قيد التأكيد من الوكالة». سنُشعرك فور تأكيد توفر القطع، ثم يبدأ التجهيز والتوصيل. يمكنك متابعة كل مرحلة من صفحة الطلب.',
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.amber, height: 1.8),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          AppCard(
            child: Column(
              children: [
                InfoRow(label: 'الإجمالي', value: formatSyp(order.total), bold: true),
                InfoRow(label: 'طريقة الدفع', value: order.paymentMethodLabel),
                if (order.walletPaid > 0) InfoRow(label: 'من المحفظة', value: formatSyp(order.walletPaid)),
                InfoRow(label: 'عدد القطع', value: '${order.allItems.fold<int>(0, (s, i) => s + i.quantity)}'),
                if (order.isSplit) InfoRow(label: 'الطلبات الداخلية', value: 'مقسّم على ${order.children.length} وكالة — طرد واحد وشحن موحّد'),
                InfoRow(label: 'التوصيل إلى', value: '${order.shippingCity} — ${order.shippingAddress}'),
              ],
            ),
          ),
          const SizedBox(height: 18),
          FilledButton.icon(
            onPressed: () => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => OrderDetailScreen(orderNumber: order.orderNumber))),
            icon: const Icon(Icons.local_shipping_outlined, size: 20),
            label: const Text('تتبّع الطلب'),
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst),
            child: const Text('العودة إلى الرئيسية'),
          ),
        ],
      ),
    );
  }

  String? Function(String?) _required(String message) => (v) => (v ?? '').trim().isEmpty ? message : null;
}

class _StepHeader extends StatelessWidget {
  const _StepHeader({required this.number, required this.title});

  final int number;
  final String title;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 26,
          height: 26,
          alignment: Alignment.center,
          decoration: const BoxDecoration(color: AppColors.charcoal, shape: BoxShape.circle),
          child: Text('$number', style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w800)),
        ),
        const SizedBox(width: 8),
        Text(title, style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w900)),
      ],
    );
  }
}

class _Field extends StatelessWidget {
  const _Field({required this.controller, required this.label, this.hint, this.keyboard, this.ltr = false, this.maxLines = 1, this.validator});

  final TextEditingController controller;
  final String label;
  final String? hint;
  final TextInputType? keyboard;
  final bool ltr;
  final int maxLines;
  final String? Function(String?)? validator;

  @override
  Widget build(BuildContext context) {
    return TextFormField(
      controller: controller,
      keyboardType: keyboard ?? (maxLines > 1 ? TextInputType.multiline : TextInputType.text),
      maxLines: maxLines,
      textDirection: ltr ? TextDirection.ltr : null,
      textAlign: ltr ? TextAlign.right : TextAlign.start,
      decoration: InputDecoration(labelText: label, hintText: hint, isDense: true),
      validator: validator,
    );
  }
}

class _PaymentTile extends StatelessWidget {
  const _PaymentTile({required this.selected, required this.icon, required this.title, required this.subtitle, required this.onTap});

  final bool selected;
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: selected ? const Color(0xFFF7F1EC) : AppColors.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: selected ? AppColors.charcoal : AppColors.line, width: selected ? 1.6 : 1),
        ),
        child: Row(
          children: [
            Icon(icon, size: 24, color: selected ? AppColors.accent : AppColors.muted),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 2),
                  Text(subtitle, style: const TextStyle(fontSize: 11.5, color: AppColors.muted, height: 1.5)),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Icon(selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded, size: 22, color: selected ? AppColors.accent : AppColors.line),
          ],
        ),
      ),
    );
  }
}
