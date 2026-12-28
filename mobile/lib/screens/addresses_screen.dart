import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';

/// إدارة عناوين التوصيل المحفوظة (إضافة، تعديل، حذف، تعيين كافتراضي).
class AddressesScreen extends StatefulWidget {
  const AddressesScreen({super.key});

  @override
  State<AddressesScreen> createState() => _AddressesScreenState();
}

class _AddressesScreenState extends State<AddressesScreen> {
  List<Address> _items = [];
  bool _loading = true;
  String? _error;
  final Set<int> _busy = {};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final state = AppScope.of(context);
    try {
      final res = await state.api.get('/addresses');
      if (!mounted) return;
      setState(() {
        _items = asMapList(res['data']).map(Address.fromJson).toList();
        _loading = false;
        _error = null;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _openSheet({Address? address}) async {
    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.warmWhite,
      builder: (_) => _AddressSheet(address: address),
    );
    if (saved == true) await _load();
  }

  Future<void> _makeDefault(Address address) async {
    if (address.isDefault || _busy.contains(address.id)) return;
    setState(() => _busy.add(address.id));
    try {
      await AppScope.of(context).api.put('/addresses/${address.id}', body: {
        'label': address.label ?? 'المنزل',
        'recipient_name': address.recipientName,
        'phone': address.phone,
        'city': address.city,
        'district': address.district,
        'street_address': address.streetAddress,
        'building_details': address.buildingDetails,
        'is_default': true,
      });
      if (!mounted) return;
      setState(() => _busy.remove(address.id));
      await _load();
      if (mounted) showAppSnack(context, 'تم تعيين العنوان كافتراضي');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _busy.remove(address.id));
      showAppSnack(context, e.message, error: true);
    }
  }

  Future<void> _delete(Address address) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('حذف العنوان', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
        content: Text('هل تريد حذف عنوان «${address.label ?? 'المنزل'}» — ${address.summary}؟', style: const TextStyle(height: 1.8, fontSize: 13.5)),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('تراجع')),
          TextButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('حذف', style: TextStyle(color: AppColors.red))),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await AppScope.of(context).api.delete('/addresses/${address.id}');
      if (!mounted) return;
      showAppSnack(context, 'تم حذف العنوان');
      await _load();
    } on ApiException catch (e) {
      if (mounted) showAppSnack(context, e.message, error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const StoreAppBar(title: 'عناويني'),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openSheet(),
        backgroundColor: AppColors.charcoal,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add_rounded),
        label: const Text('عنوان جديد', style: TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: _loading
          ? const LoadingView(label: 'جارٍ تحميل العناوين...')
          : _error != null
              ? ErrorRetry(message: _error!, onRetry: _load)
              : _items.isEmpty
                  ? EmptyState(
                      icon: Icons.location_on_outlined,
                      title: 'لا توجد عناوين محفوظة',
                      text: 'أضيفي عنوان التوصيل مرة واحدة واستخدميه في كل طلباتك القادمة، وسيُعبَّأ تلقائياً في صفحة إتمام الطلب.',
                      actionLabel: 'إضافة عنوان',
                      onAction: () => _openSheet(),
                    )
                  : RefreshIndicator(
                      color: AppColors.accent,
                      onRefresh: _load,
                      child: ListView(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
                        children: [
                          for (final a in _items) ...[
                            _AddressCard(
                              address: a,
                              busy: _busy.contains(a.id),
                              onEdit: () => _openSheet(address: a),
                              onDelete: () => _delete(a),
                              onMakeDefault: () => _makeDefault(a),
                            ),
                            const SizedBox(height: 10),
                          ],
                        ],
                      ),
                    ),
    );
  }
}

class _AddressCard extends StatelessWidget {
  const _AddressCard({required this.address, required this.busy, required this.onEdit, required this.onDelete, required this.onMakeDefault});

  final Address address;
  final bool busy;
  final VoidCallback onEdit;
  final VoidCallback onDelete;
  final VoidCallback onMakeDefault;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(12)),
                child: Icon(address.label == 'العمل' ? Icons.business_center_outlined : Icons.home_outlined, size: 20, color: AppColors.charcoal),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(address.label ?? 'المنزل', style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
                        if (address.isDefault) ...[
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
                            decoration: BoxDecoration(color: AppColors.greenSoft, borderRadius: BorderRadius.circular(20)),
                            child: const Text('الافتراضي', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.green)),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(address.recipientName, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text('${address.city}${address.district != null && address.district!.isNotEmpty ? ' — ${address.district}' : ''}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, height: 1.6)),
          Text(address.streetAddress, style: const TextStyle(fontSize: 12.5, color: AppColors.muted, height: 1.6)),
          if (address.buildingDetails != null && address.buildingDetails!.isNotEmpty)
            Text(address.buildingDetails!, style: const TextStyle(fontSize: 12.5, color: AppColors.muted, height: 1.6)),
          Text('الجوال: ${address.phone}', textDirection: TextDirection.ltr, style: const TextStyle(fontSize: 12.5, color: AppColors.muted, height: 1.7)),
          const SizedBox(height: 8),
          const Divider(),
          Row(
            children: [
              if (!address.isDefault)
                TextButton.icon(
                  onPressed: busy ? null : onMakeDefault,
                  style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 8), visualDensity: VisualDensity.compact),
                  icon: busy
                      ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.star_outline_rounded, size: 17),
                  label: const Text('تعيين كافتراضي', style: TextStyle(fontSize: 12.5)),
                ),
              const Spacer(),
              TextButton.icon(
                onPressed: onEdit,
                style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 8), visualDensity: VisualDensity.compact, foregroundColor: AppColors.charcoal),
                icon: const Icon(Icons.edit_outlined, size: 16),
                label: const Text('تعديل', style: TextStyle(fontSize: 12.5)),
              ),
              TextButton.icon(
                onPressed: onDelete,
                style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 8), visualDensity: VisualDensity.compact, foregroundColor: AppColors.red),
                icon: const Icon(Icons.delete_outline_rounded, size: 17),
                label: const Text('حذف', style: TextStyle(fontSize: 12.5)),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _AddressSheet extends StatefulWidget {
  const _AddressSheet({this.address});

  final Address? address;

  @override
  State<_AddressSheet> createState() => _AddressSheetState();
}

class _AddressSheetState extends State<_AddressSheet> {
  final _formKey = GlobalKey<FormState>();
  final _labelCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _districtCtrl = TextEditingController();
  final _streetCtrl = TextEditingController();
  final _buildingCtrl = TextEditingController();
  bool _isDefault = false;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final a = widget.address;
    if (a != null) {
      _labelCtrl.text = a.label ?? '';
      _nameCtrl.text = a.recipientName;
      _phoneCtrl.text = a.phone;
      _cityCtrl.text = a.city;
      _districtCtrl.text = a.district ?? '';
      _streetCtrl.text = a.streetAddress;
      _buildingCtrl.text = a.buildingDetails ?? '';
      _isDefault = a.isDefault;
    }
  }

  @override
  void dispose() {
    _labelCtrl.dispose();
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _cityCtrl.dispose();
    _districtCtrl.dispose();
    _streetCtrl.dispose();
    _buildingCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _error = null);
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _saving = true);
    final api = AppScope.of(context).api;
    final payload = <String, dynamic>{
      'label': _labelCtrl.text.trim().isEmpty ? 'المنزل' : _labelCtrl.text.trim(),
      'recipient_name': _nameCtrl.text.trim(),
      'phone': _phoneCtrl.text.trim(),
      'city': _cityCtrl.text.trim(),
      'district': _districtCtrl.text.trim().isEmpty ? null : _districtCtrl.text.trim(),
      'street_address': _streetCtrl.text.trim(),
      'building_details': _buildingCtrl.text.trim().isEmpty ? null : _buildingCtrl.text.trim(),
      'is_default': _isDefault,
    };
    try {
      final existing = widget.address;
      if (existing == null) {
        await api.post('/addresses', body: payload);
      } else {
        await api.put('/addresses/${existing.id}', body: payload);
      }
      if (!mounted) return;
      showAppSnack(context, existing == null ? 'تم حفظ العنوان بنجاح' : 'تم تحديث العنوان');
      Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _saving = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final editing = widget.address != null;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SafeArea(
        top: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 18),
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(child: Container(width: 42, height: 4, decoration: BoxDecoration(color: AppColors.line, borderRadius: BorderRadius.circular(10)))),
                const SizedBox(height: 14),
                Text(editing ? 'تعديل العنوان' : 'إضافة عنوان جديد', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                const SizedBox(height: 14),
                if (_error != null) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(11),
                    decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(12)),
                    child: Text(_error!, style: const TextStyle(color: AppColors.red, fontSize: 12.5, fontWeight: FontWeight.w700, height: 1.6)),
                  ),
                  const SizedBox(height: 12),
                ],
                TextFormField(
                  controller: _nameCtrl,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(labelText: 'اسم المستلم', hintText: 'مثال: نورة العتيبي', isDense: true),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'يرجى إدخال اسم المستلم' : null,
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _phoneCtrl,
                        keyboardType: TextInputType.phone,
                        textDirection: TextDirection.ltr,
                        textAlign: TextAlign.right,
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(labelText: 'رقم الجوال', hintText: '05xxxxxxxx', isDense: true),
                        validator: (v) => (v ?? '').trim().isEmpty ? 'يرجى إدخال رقم الجوال' : null,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _labelCtrl,
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(labelText: 'تسمية العنوان', hintText: 'المنزل / العمل', isDense: true),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextFormField(
                        controller: _cityCtrl,
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(labelText: 'المدينة', hintText: 'دمشق', isDense: true),
                        validator: (v) => (v ?? '').trim().isEmpty ? 'يرجى إدخال المدينة' : null,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextFormField(
                        controller: _districtCtrl,
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(labelText: 'الحي (اختياري)', hintText: 'العليا', isDense: true),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _streetCtrl,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(labelText: 'العنوان التفصيلي', hintText: 'اسم الشارع، رقم المبنى', isDense: true),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'يرجى إدخال العنوان التفصيلي' : null,
                ),
                const SizedBox(height: 10),
                TextFormField(
                  controller: _buildingCtrl,
                  textInputAction: TextInputAction.done,
                  decoration: const InputDecoration(labelText: 'تفاصيل إضافية (اختياري)', hintText: 'رقم الشقة، الدور، علامة مميزة', isDense: true),
                ),
                CheckboxListTile(
                  value: _isDefault,
                  onChanged: (v) => setState(() => _isDefault = v ?? false),
                  title: const Text('تعيين كعنوان افتراضي', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
                  controlAffinity: ListTileControlAffinity.leading,
                  contentPadding: EdgeInsets.zero,
                  dense: true,
                  activeColor: AppColors.accent,
                ),
                const SizedBox(height: 6),
                FilledButton(
                  onPressed: _saving ? null : _save,
                  child: _saving
                      ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white))
                      : Text(editing ? 'حفظ التعديلات' : 'حفظ العنوان'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
