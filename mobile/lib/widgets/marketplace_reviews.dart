import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/models.dart';
import 'common.dart';

class MarketplaceReviews extends StatefulWidget {
  const MarketplaceReviews({super.key, required this.slug});
  final String slug;

  @override
  State<MarketplaceReviews> createState() => _MarketplaceReviewsState();
}

class _MarketplaceReviewsState extends State<MarketplaceReviews> {
  final _body = TextEditingController();
  final _form = GlobalKey<FormState>();
  int _rating = 5;
  int _page = 1;
  bool _loading = true;
  bool _sending = false;
  String? _message;
  Map<String, dynamic> _data = {};

  String get _path => '/products/${Uri.encodeComponent(widget.slug)}/reviews';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _load();
    });
  }

  @override
  void dispose() {
    _body.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final response = await AppScope.of(
        context,
      ).api.get(_path, query: {'page': _page}, auth: false);
      if (mounted) setState(() => _data = asMap(response['data']));
    } on ApiException catch (error) {
      if (mounted) setState(() => _message = error.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _sending = true);
    try {
      final response = await AppScope.of(
        context,
      ).api.post(_path, body: {'rating': _rating, 'body': _body.text.trim()});
      if (!mounted) return;
      _body.clear();
      setState(() {
        _message = asString(response['message']);
        _page = 1;
      });
      await _load();
    } on ApiException catch (error) {
      if (mounted) setState(() => _message = error.message);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final entries = asMapList(_data['items']);
    final lastPage = asInt(_data['last_page']);
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'تقييمات المشترين',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          if (_loading) const LinearProgressIndicator(),
          if (!_loading && _data.isNotEmpty && entries.isEmpty)
            const Text('لا توجد تقييمات منشورة.'),
          for (final review in entries)
            ListTile(
              title: Text('${review['rating']} / 5'),
              subtitle: Text(asString(review['body'])),
            ),
          if (lastPage > 1)
            Wrap(
              spacing: 8,
              children: [
                OutlinedButton(
                  onPressed: _page > 1
                      ? () {
                          _page--;
                          _load();
                        }
                      : null,
                  child: const Text('السابق'),
                ),
                OutlinedButton(
                  onPressed: _page < lastPage
                      ? () {
                          _page++;
                          _load();
                        }
                      : null,
                  child: const Text('التالي'),
                ),
              ],
            ),
          if (AppScope.of(context).user?.role == 'customer')
            Form(
              key: _form,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  DropdownButtonFormField<int>(
                    initialValue: 5,
                    decoration: const InputDecoration(labelText: 'التقييم'),
                    items: [
                      for (final score in [5, 4, 3, 2, 1])
                        DropdownMenuItem(
                          value: score,
                          child: Text('$score / 5'),
                        ),
                    ],
                    onChanged: (value) => _rating = value ?? 5,
                  ),
                  TextFormField(
                    controller: _body,
                    maxLength: 1000,
                    decoration: const InputDecoration(
                      labelText: 'تجربتك مع القطعة',
                    ),
                    validator: (value) => (value?.trim().length ?? 0) < 5
                        ? 'اكتب خمسة أحرف على الأقل.'
                        : null,
                  ),
                  FilledButton(
                    onPressed: _sending ? null : _submit,
                    child: const Text('إرسال التقييم'),
                  ),
                ],
              ),
            ),
          if (_message != null) Text(_message!),
        ],
      ),
    );
  }
}
