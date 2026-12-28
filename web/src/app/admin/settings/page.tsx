'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import type { Settings } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import EmptyState from '@/components/EmptyState';
import {
  IconAlert, IconCheckCircle, IconCoins, IconRefresh, IconSettings, IconTruck,
} from '@/components/Icons';

interface SettingsForm {
  platform_name: string;
  shipping_fee: string;
  free_shipping_threshold: string;
  default_commission_rate: string;
  support_phone: string;
  size_exchange_policy: string;
}

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState<SettingsForm>({
    platform_name: '',
    shipping_fee: '',
    free_shipping_threshold: '',
    default_commission_rate: '',
    support_phone: '',
    size_exchange_policy: '',
  });
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: Settings }>('/admin/settings');
      const s = res.data || {};
      setForm({
        platform_name: String(s.platform_name ?? ''),
        shipping_fee: String(s.shipping_fee ?? ''),
        free_shipping_threshold: String(s.free_shipping_threshold ?? ''),
        default_commission_rate: String(s.default_commission_rate ?? ''),
        support_phone: String(s.support_phone ?? ''),
        size_exchange_policy: String(s.size_exchange_policy ?? ''),
      });
      setLoaded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل الإعدادات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setField = <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) => setForm((p) => ({ ...p, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.platform_name.trim()) return setFormError('اسم المنصة مطلوب.');
    const fee = Number(form.shipping_fee);
    if (form.shipping_fee === '' || Number.isNaN(fee) || fee < 0) return setFormError('قيمة الشحن يجب أن تكون رقماً 0 أو أكثر.');
    const threshold = Number(form.free_shipping_threshold);
    if (form.free_shipping_threshold === '' || Number.isNaN(threshold) || threshold < 0) return setFormError('حد الشحن المجاني يجب أن يكون رقماً 0 أو أكثر.');
    const rate = Number(form.default_commission_rate);
    if (form.default_commission_rate === '' || Number.isNaN(rate) || rate < 0 || rate > 100) return setFormError('نسبة العمولة الافتراضية يجب أن تكون بين 0 و 100.');
    if (!form.size_exchange_policy.trim()) return setFormError('سياسة استبدال المقاس مطلوبة (تظهر في صفحة المنتج).');

    setSaving(true);
    try {
      const res = await api<{ data: Settings; message?: string }>('/admin/settings', {
        method: 'PUT',
        body: {
          platform_name: form.platform_name.trim(),
          shipping_fee: fee,
          free_shipping_threshold: threshold,
          default_commission_rate: rate,
          support_phone: form.support_phone.trim() || null,
          size_exchange_policy: form.size_exchange_policy.trim(),
        },
      });
      toast(res.message || 'تم حفظ الإعدادات بنجاح');
      const s = res.data || {};
      setForm({
        platform_name: String(s.platform_name ?? ''),
        shipping_fee: String(s.shipping_fee ?? ''),
        free_shipping_threshold: String(s.free_shipping_threshold ?? ''),
        default_commission_rate: String(s.default_commission_rate ?? ''),
        support_phone: String(s.support_phone ?? ''),
        size_exchange_policy: String(s.size_exchange_policy ?? ''),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر حفظ الإعدادات';
      setFormError(msg);
      toast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const fee = Number(form.shipping_fee);
  const threshold = Number(form.free_shipping_threshold);
  const previewFree = !Number.isNaN(fee) && !Number.isNaN(threshold) && threshold > 0;

  return (
    <DashShell
      role="admin"
      title="إعدادات المنصة"
      subtitle="التحكم بنظام الشحن الموحّد، نسبة العمولات الافتراضية، وسياسة الاستبدال الظاهرة للزبائن."
      actions={
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading || saving}>
          <IconRefresh size={15} /> تحديث
        </button>
      }
    >
      {loading && !loaded ? (
        <div className="card page-loading" style={{ minHeight: 220 }}><span className="spinner" /> جارٍ تحميل الإعدادات...</div>
      ) : error && !loaded ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={28} />}
            title="تعذّر تحميل الإعدادات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="flex-col gap-20">
          {formError ? (
            <div className="alert alert-error" role="alert">
              <IconAlert size={18} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid-2-1" style={{ alignItems: 'start' }}>
            <div className="flex-col gap-20">
              {/* General */}
              <section className="card">
                <div className="card-head">
                  <h2 className="card-title"><IconSettings size={17} style={{ display: 'inline', verticalAlign: '-3px', marginInlineEnd: 6 }} /> معلومات المنصة</h2>
                </div>
                <div className="card-body">
                  <div className="form-grid">
                    <div className="field" style={{ margin: 0 }}>
                      <label className="label" htmlFor="set-name">اسم المنصة <span className="req">*</span></label>
                      <input id="set-name" className="input" value={form.platform_name} onChange={(e) => setField('platform_name', e.target.value)} maxLength={120} required />
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <label className="label" htmlFor="set-phone">رقم الدعم / خدمة الزبائن</label>
                      <input id="set-phone" className="input" dir="ltr" style={{ textAlign: 'right' }} value={form.support_phone} onChange={(e) => setField('support_phone', e.target.value)} placeholder="0112223344" maxLength={30} />
                    </div>
                  </div>
                </div>
              </section>

              {/* Shipping & commission */}
              <section className="card">
                <div className="card-head">
                  <h2 className="card-title"><IconTruck size={17} style={{ display: 'inline', verticalAlign: '-3px', marginInlineEnd: 6 }} /> الشحن الموحّد والعمولات</h2>
                </div>
                <div className="card-body">
                  <div className="form-grid-3">
                    <div className="field" style={{ margin: 0 }}>
                      <label className="label" htmlFor="set-fee">قيمة الشحن الموحّد (ل.س) <span className="req">*</span></label>
                      <input id="set-fee" type="number" min={0} step="0.01" className="input" value={form.shipping_fee} onChange={(e) => setField('shipping_fee', e.target.value)} required />
                      <span className="hint">تُطبَّق مرة واحدة على الطلب مهما تعددت الوكالات — طرد واحد وفاتورة شحن واحدة.</span>
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <label className="label" htmlFor="set-threshold">حد الشحن المجاني (ل.س) <span className="req">*</span></label>
                      <input id="set-threshold" type="number" min={0} step="0.01" className="input" value={form.free_shipping_threshold} onChange={(e) => setField('free_shipping_threshold', e.target.value)} required />
                      <span className="hint">إذا كان إجمالي الطلب بعد الخصم ≥ هذا الحد يصبح الشحن مجانياً. اجعله 0 لتعطيل الشحن المجاني.</span>
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <label className="label" htmlFor="set-rate">نسبة العمولة الافتراضية (%) <span className="req">*</span></label>
                      <input id="set-rate" type="number" min={0} max={100} step="0.5" className="input" value={form.default_commission_rate} onChange={(e) => setField('default_commission_rate', e.target.value)} required />
                      <span className="hint">تُستخدم كقيمة افتراضية للوكالات الجديدة، ولكل وكالة نسبة عمولة مستقلة في صفحة الوكالات.</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Policy */}
              <section className="card">
                <div className="card-head">
                  <h2 className="card-title">سياسة الاستبدال والإرجاع (استبدال المقاس)</h2>
                  <span className="small muted">تظهر في صفحة كل منتج</span>
                </div>
                <div className="card-body">
                  <div className="field" style={{ margin: 0 }}>
                    <label className="label" htmlFor="set-policy">نص السياسة الظاهر للزبائن <span className="req">*</span></label>
                    <textarea id="set-policy" className="textarea" value={form.size_exchange_policy} onChange={(e) => setField('size_exchange_policy', e.target.value)} maxLength={2000} style={{ minHeight: 130 }} required />
                    <span className="hint">اشرح المدة المسموحة، شروط قبول القطعة، وكيفية تجميع القطعة المستبدلة مع الجديدة دون خسارة مالية على الزبون.</span>
                  </div>
                </div>
              </section>

              <div className="flex gap-12 flex-wrap">
                <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
                  {saving ? <><span className="spinner spinner-light" style={{ width: 17, height: 17 }} /> جارٍ الحفظ...</> : <><IconCheckCircle size={18} /> حفظ الإعدادات</>}
                </button>
                <button type="button" className="btn btn-outline btn-lg" onClick={() => void load()} disabled={saving || loading}>
                  <IconRefresh size={17} /> استعادة القيم المحفوظة
                </button>
              </div>
            </div>

            {/* Preview / explanation */}
            <aside className="flex-col gap-16">
              <div className="card card-pad">
                <h3 style={{ fontSize: 15.5, marginBottom: 10 }}><IconCoins size={16} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 6 }} /> معاينة حساب الشحن</h3>
                <div className="info-list">
                  <div className="info-row"><span className="k">قيمة الشحن الموحّد</span><span className="v">{Number.isNaN(fee) ? '—' : `${fee} ل.س`}</span></div>
                  <div className="info-row"><span className="k">الشحن مجاني عند</span><span className="v">{Number.isNaN(threshold) ? '—' : `${threshold} ل.س`}</span></div>
                  <div className="info-row"><span className="k">مثال: طلب بقيمة {previewFree ? Math.max(threshold - 50, 0) : 200} ل.س</span><span className="v">{previewFree ? (Math.max(threshold - 50, 0) >= threshold ? 'شحن مجاني' : `${fee} ل.س`) : '—'}</span></div>
                </div>
                <p className="hint" style={{ marginTop: 10 }}>
                  يُحسب الشحن بعد خصم الكوبون: إن كان (مجموع القطع − الخصم) أكبر من أو يساوي حد الشحن المجاني يُلغى الشحن، وإلا تُضاف قيمة الشحن مرة واحدة لكل طلب.
                  تُوزَّع قيمة الشحن على الطلبات الفرعية للوكالات بنسبة قيمة كل طلب.
                </p>
              </div>

              <div className="soft-panel small soft" style={{ lineHeight: 1.95 }}>
                <strong>ملاحظات مهمة:</strong>
                <br />• الشحن موحّد: مهما اشتريتِ من عدة وكالات، تُجمع القطع في نقطة فرز واحدة وتصلك في طرد واحد وفاتورة شحن واحدة.
                <br />• نسبة العمولة هنا افتراضية للوكالات الجديدة فقط؛ عدّلي نسبة كل وكالة من صفحة «الوكالات».
                <br />• نص سياسة الاستبدال يظهر أسفل صفحة المنتج وفي صفحة إتمام الطلب.
              </div>
            </aside>
          </div>
        </form>
      )}
    </DashShell>
  );
}
