import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'register_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _obscure = true;
  bool _loading = false;
  String? _error;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _error = null);
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _loading = true);
    final state = AppScope.of(context);
    try {
      await state.login(_emailCtrl.text, _passwordCtrl.text);
      if (!mounted) return;
      showAppSnack(context, 'مرحباً بعودتك، ${state.user?.name ?? ''}!');
      Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const StoreAppBar(title: 'تسجيل الدخول'),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
          children: [
            const Icon(Icons.diamond_outlined, size: 40, color: AppColors.gold),
            const SizedBox(height: 8),
            const Text('أهلاً بك في وساطة الأزياء', textAlign: TextAlign.center, style: TextStyle(fontSize: 21, fontWeight: FontWeight.w900)),
            const SizedBox(height: 6),
            const Text('سجّل الدخول لمزامنة مفضلتك، تتبّع طلباتك، وإتمام الشراء بسرعة.', textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: AppColors.muted, height: 1.7)),
            const SizedBox(height: 22),
            Form(
              key: _formKey,
              child: Column(
                children: [
                  if (_error != null) ...[
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(14)),
                      child: Text(_error!, style: const TextStyle(color: AppColors.red, fontSize: 13, fontWeight: FontWeight.w700, height: 1.6)),
                    ),
                    const SizedBox(height: 12),
                  ],
                  TextFormField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    textDirection: TextDirection.ltr,
                    textAlign: TextAlign.right,
                    autofillHints: const [AutofillHints.email],
                    decoration: const InputDecoration(labelText: 'البريد الإلكتروني', prefixIcon: Icon(Icons.mail_outline_rounded, size: 20)),
                    validator: (v) {
                      final value = (v ?? '').trim();
                      if (value.isEmpty) return 'يرجى إدخال البريد الإلكتروني';
                      if (!RegExp(r'^\S+@\S+\.\S+$').hasMatch(value)) return 'صيغة البريد الإلكتروني غير صحيحة';
                      return null;
                    },
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _passwordCtrl,
                    obscureText: _obscure,
                    autofillHints: const [AutofillHints.password],
                    textDirection: TextDirection.ltr,
                    textAlign: TextAlign.right,
                    decoration: InputDecoration(
                      labelText: 'كلمة المرور',
                      prefixIcon: const Icon(Icons.lock_outline_rounded, size: 20),
                      suffixIcon: IconButton(
                        onPressed: () => setState(() => _obscure = !_obscure),
                        icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined, size: 20, color: AppColors.muted),
                      ),
                    ),
                    onFieldSubmitted: (_) => _loading ? null : _submit(),
                    validator: (v) => (v ?? '').isEmpty ? 'يرجى إدخال كلمة المرور' : null,
                  ),
                  const SizedBox(height: 18),
                  FilledButton(
                    onPressed: _loading ? null : _submit,
                    child: _loading
                        ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white))
                        : const Text('تسجيل الدخول'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Text('ليس لديك حساب؟', style: TextStyle(fontSize: 13.5, color: AppColors.muted)),
                TextButton(
                  onPressed: _loading
                      ? null
                      : () async {
                          final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => const RegisterScreen()));
                          if (ok == true && context.mounted) Navigator.of(context).pop(true);
                        },
                  child: const Text('إنشاء حساب جديد'),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(color: const Color(0xFFF4EFE7), borderRadius: BorderRadius.circular(16), border: Border.all(color: const Color(0xFFE7DCCB))),
              child: const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('حساب تجريبي للتجربة السريعة', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800)),
                  SizedBox(height: 6),
                  Text('البريد: oustomer@fashionsouk.sy\nكلمة المرور: Customer@1234', style: TextStyle(fontSize: 12.5, color: AppColors.muted, height: 1.8)),
                  SizedBox(height: 4),
                  Text('ملاحظة: حسابات الوكالات والإدارة تستخدم لوحات التحكم عبر الويب.', style: TextStyle(fontSize: 11.5, color: AppColors.muted, height: 1.6)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

