'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import type { Address } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import EmptyState from '@/components/EmptyState';
import Modal from '@/components/Modal';
import { IconEdit, IconMapPin, IconPlus, IconRefresh, IconStar, IconTrash, IconX } from '@/components/Icons';

interface AddressForm {
  label: string;
  recipient_name: string;
  phone: string;
  city: string;
  district: string;
  street_address: string;
  building_details: string;
  is_default: boolean;
}

const EMPTY: AddressForm = {
  label: 'المنزل',
  recipient_name: '',
  phone: '',
  city: '',
  district: '',
  street_address: '',
  building_details: '',
  is_default: false,
};

const LABELS = ['المنزل', 'العمل', 'الاستراحة', 'أخرى'];

export default function AccountAddressesPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [form, setForm] = useState<AddressForm>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [defaultBusyId, setDefaultBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: Address[] }>('/addresses');
      setItems(res.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل العناوين');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm({ ...EMPTY, is_default: items.length === 0 });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (a: Address) => {
    setEditing(a);
    setForm({
      label: a.label || 'المنزل',
      recipient_name: a.recipient_name,
      phone: a.phone,
      city: a.city,
      district: a.district || '',
      street_address: a.street_address,
      building_details: a.building_details || '',
      is_default: a.is_default,
    });
    setFormError('');
    setModalOpen(true);
  };

  const setField = <K extends keyof AddressForm>(key: K, value: AddressForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.recipient_name.trim() || !form.phone.trim() || !form.city.trim() || !form.street_address.trim()) {
      setFormError('يرجى تعبئة الحقول المطلوبة: اسم المستلم، رقم الجوال، المدينة، والعنوان التفصيلي.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        label: form.label.trim() || 'المنزل',
        recipient_name: form.recipient_name.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        district: form.district.trim() || null,
        street_address: form.street_address.trim(),
        building_details: form.building_details.trim() || null,
        is_default: form.is_default,
      };
      const res = editing
        ? await api<{ message?: string }>(`/addresses/${editing.id}`, { method: 'PUT', body: payload })
        : await api<{ message?: string }>('/addresses', { method: 'POST', body: payload });
      toast(res.message || (editing ? 'تم تحديث العنوان' : 'تم حفظ العنوان بنجاح'));
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذّر حفظ العنوان');
    } finally {
      setBusy(false);
    }
  };

  const makeDefault = async (a: Address) => {
    if (a.is_default) return;
    setDefaultBusyId(a.id);
    try {
      const res = await api<{ message?: string }>(`/addresses/${a.id}`, {
        method: 'PUT',
        body: {
          label: a.label,
          recipient_name: a.recipient_name,
          phone: a.phone,
          city: a.city,
          district: a.district,
          street_address: a.street_address,
          building_details: a.building_details,
          is_default: true,
        },
      });
      toast(res.message || 'تم تعيين العنوان الافتراضي');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'تعذّر تعيين العنوان الافتراضي', 'error');
    } finally {
      setDefaultBusyId(null);
    }
  };

  const remove = async (a: Address) => {
    if (!window.confirm(`هل تريدين حذف العنوان «${a.label || a.city}»؟`)) return;
    setDeletingId(a.id);
    try {
      const res = await api<{ message?: string }>(`/addresses/${a.id}`, { method: 'DELETE' });
      toast(res.message || 'تم حذف العنوان', 'info');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'تعذّر حذف العنوان', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex-col gap-16">
      <div className="flex-between" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="dash-section-title" style={{ margin: 0 }}>دفتر العناوين</h2>
          <p className="small muted" style={{ marginTop: 4 }}>احفظي عناوينك ليتم تعبئتها تلقائياً عند إتمام الطلب.</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
          <IconPlus size={16} /> إضافة عنوان جديد
        </button>
      </div>

      {loading ? (
        <div className="card page-loading" style={{ minHeight: 180 }}>
          <span className="spinner" /> جارٍ تحميل العناوين...
        </div>
      ) : error ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل العناوين"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconMapPin size={28} />}
            title="لا توجد عناوين محفوظة"
            text="أضيفي عنوان التوصيل الأول ليتم حفظه واستخدامه عند إتمام طلبك."
            action={<button type="button" className="btn btn-primary btn-sm" onClick={openNew}>إضافة عنوان جديد</button>}
          />
        </div>
      ) : (
        <div className="address-grid">
          {items.map((a) => (
            <div key={a.id} className={`address-card ${a.is_default ? 'is-default' : ''}`}>
              <div className="address-card-title">
                <IconMapPin size={16} />
                {a.label || 'العنوان'}
                {a.is_default ? <span className="badge badge-accent">افتراضي</span> : null}
              </div>
              <p>
                <strong>{a.recipient_name}</strong>
                <br />
                <span dir="ltr">{a.phone}</span>
                <br />
                {a.city}{a.district ? `، ${a.district}` : ''}
                <br />
                {a.street_address}
                {a.building_details ? <><br />{a.building_details}</> : null}
              </p>
              <div className="address-card-actions">
                {!a.is_default ? (
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => void makeDefault(a)} disabled={defaultBusyId === a.id}>
                    {defaultBusyId === a.id ? <span className="spinner" style={{ width: 13, height: 13 }} /> : <IconStar size={14} />} تعيين افتراضي
                  </button>
                ) : null}
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => openEdit(a)}>
                  <IconEdit size={14} /> تعديل
                </button>
                <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--red)' }} onClick={() => void remove(a)} disabled={deletingId === a.id}>
                  {deletingId === a.id ? <span className="spinner" style={{ width: 13, height: 13 }} /> : <IconTrash size={14} />} حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'تعديل العنوان' : 'إضافة عنوان جديد'}
        onClose={() => { if (!busy) setModalOpen(false); }}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)} disabled={busy}>إلغاء</button>
            <button type="submit" form="address-form" className="btn btn-primary" disabled={busy}>
              {busy ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الحفظ...</> : 'حفظ العنوان'}
            </button>
          </>
        }
      >
        <form id="address-form" onSubmit={submit} noValidate>
          {formError ? (
            <div className="alert alert-error mb-12" role="alert">
              <IconX size={17} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="field">
            <span className="label">تسمية العنوان</span>
            <div className="flex gap-8 flex-wrap">
              {LABELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  className={`chip ${form.label === l ? 'is-active' : ''}`}
                  onClick={() => setField('label', l)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="addr-name">اسم المستلم <span className="req">*</span></label>
              <input id="addr-name" className="input" value={form.recipient_name} onChange={(e) => setField('recipient_name', e.target.value)} placeholder="مثال: نورة العبدالله" required />
            </div>
            <div className="field">
              <label className="label" htmlFor="addr-phone">رقم الجوال <span className="req">*</span></label>
              <input id="addr-phone" className="input" value={form.phone} onChange={(e) => setField('phone', e.target.value)} placeholder="05XXXXXXXX" inputMode="tel" dir="ltr" style={{ textAlign: 'right' }} required />
            </div>
            <div className="field">
              <label className="label" htmlFor="addr-city">المدينة <span className="req">*</span></label>
              <input id="addr-city" className="input" value={form.city} onChange={(e) => setField('city', e.target.value)} placeholder="مثال: دمشق" required />
            </div>
            <div className="field">
              <label className="label" htmlFor="addr-district">الحي</label>
              <input id="addr-district" className="input" value={form.district} onChange={(e) => setField('district', e.target.value)} placeholder="مثال: حي الملقا" />
            </div>
            <div className="field span-2">
              <label className="label" htmlFor="addr-street">العنوان التفصيلي <span className="req">*</span></label>
              <input id="addr-street" className="input" value={form.street_address} onChange={(e) => setField('street_address', e.target.value)} placeholder="الشارع، رقم المبنى، الشقة" required />
            </div>
            <div className="field span-2">
              <label className="label" htmlFor="addr-details">تفاصيل إضافية (اختياري)</label>
              <input id="addr-details" className="input" value={form.building_details} onChange={(e) => setField('building_details', e.target.value)} placeholder="أي علامة مميزة تساعد المندوب في الوصول" />
            </div>
          </div>

          <label className="checkbox mt-8">
            <input type="checkbox" checked={form.is_default} onChange={(e) => setField('is_default', e.target.checked)} />
            تعيين كعنوان افتراضي
          </label>
        </form>
      </Modal>
    </div>
  );
}
