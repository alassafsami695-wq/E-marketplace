'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Meta, ReturnRequest, Store } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import Modal from '@/components/Modal';
import ReturnCard from '@/components/ReturnCard';
import { IconCheck, IconRefresh, IconReturn, IconX } from '@/components/Icons';

const TABS: { key: string; label: string }[] = [
  { key: '', label: 'الكل' },
  { key: 'requested', label: 'بانتظار الموافقة' },
  { key: 'approved', label: 'تمت الموافقة' },
  { key: 'received', label: 'تم استلام القطعة' },
  { key: 'completed', label: 'مكتملة' },
  { key: 'rejected', label: 'مرفوضة' },
];

type ReturnStatus = 'approved' | 'rejected' | 'received' | 'inspection_passed' | 'inspection_failed' | 'completed';

const ACTION_META: Record<ReturnStatus, { title: string; hint: string; confirmLabel: string; danger?: boolean }> = {
  approved: {
    title: 'الموافقة على الطلب',
    hint: 'ستُشعَر الوكالة والزبونة بالموافقة. يمكنك إضافة ملاحظة توضيحية (مثل عنوان الإرجاع أو موعد الاستلام).',
    confirmLabel: 'تأكيد الموافقة',
  },
  rejected: {
    title: 'رفض الطلب',
    hint: 'يرجى ذكر سبب الرفض بوضوح ليصل للزبونة والوكالة. لا يمكن التراجع عن الرفض.',
    confirmLabel: 'تأكيد الرفض',
    danger: true,
  },
  received: {
    title: 'تأكيد استلام القطعة الأصلية',
    hint: 'أكّد أن القطعة وصلت إلى الوكالة/نقطة الفرز بحالة سليمة لمتابعة الإجراء.',
    confirmLabel: 'تأكيد الاستلام',
  },
  inspection_passed: { title: 'تسجيل اجتياز الفحص', hint: 'أكّد مطابقة القطعة لشروط الإرجاع.', confirmLabel: 'اجتاز الفحص' },
  inspection_failed: { title: 'تسجيل عدم اجتياز الفحص', hint: 'اذكر سبب عدم مطابقة القطعة لشروط الإرجاع.', confirmLabel: 'لم يجتز الفحص', danger: true },
  completed: {
    title: 'إتمام طلب الاستبدال / الإرجاع',
    hint: 'أكّد اكتمال الاستبدال (إرسال المقاس الجديد) أو الإرجاع (استرداد القيمة) للزبونة.',
    confirmLabel: 'إتمام الطلب',
  },
};

function AdminReturnsInner() {
  const router = useRouter();
  const pathname = usePathname() || '/admin/returns';
  const searchParams = useSearchParams();
  const status = searchParams.get('status') || '';
  const storeId = searchParams.get('store_id') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const { toast } = useToast();

  const [items, setItems] = useState<ReturnRequest[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [action, setAction] = useState<{ item: ReturnRequest; status: ReturnStatus } | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    api<{ data: Store[] }>('/admin/stores?per_page=50')
      .then((res) => setStores(res.data || []))
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sp = new URLSearchParams();
      sp.set('page', String(page));
      sp.set('per_page', '12');
      if (status) sp.set('status', status);
      if (storeId) sp.set('store_id', storeId);
      const res = await api<{ data: ReturnRequest[]; meta: Meta; counts: Record<string, number> }>(`/admin/returns?${sp.toString()}`);
      setItems(res.data || []);
      setMeta(res.meta || null);
      setCounts(res.counts || {});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل المرتجعات');
    } finally {
      setLoading(false);
    }
  }, [page, status, storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const pushWith = (updates: Record<string, string | null>) => {
    const sp = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v === null || v === '') sp.delete(k);
      else sp.set(k, v);
    });
    if (!('page' in updates)) sp.delete('page');
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const openAction = (item: ReturnRequest, next: ReturnStatus) => {
    setAction({ item, status: next });
    setNote('');
    setActionError('');
  };

  const submitAction = async () => {
    if (!action) return;
    setActionError('');
    if (action.status === 'rejected' && !note.trim()) {
      setActionError('يرجى ذكر سبب الرفض.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api<{ message?: string }>(`/admin/returns/${action.item.id}/status`, {
        method: 'POST',
        body: { status: action.status, note: note.trim() || null },
      });
      toast(res.message || 'تم تحديث حالة طلب الاستبدال/الإرجاع');
      setAction(null);
      await load();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'تعذّر تحديث الحالة');
    } finally {
      setSubmitting(false);
    }
  };

  const renderActions = (r: ReturnRequest) => {
    const btns: React.ReactNode[] = [];
    if (r.status === 'requested') {
      btns.push(
        <button key="approve" type="button" className="btn btn-success btn-sm" onClick={() => openAction(r, 'approved')}>
          <IconCheck size={15} /> الموافقة على الطلب
        </button>,
        <button key="reject" type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--red)', borderColor: '#e9c4c4' }} onClick={() => openAction(r, 'rejected')}>
          <IconX size={15} /> رفض الطلب
        </button>
      );
    } else if (r.status === 'approved') {
      btns.push(
        <button key="received" type="button" className="btn btn-primary btn-sm" onClick={() => openAction(r, 'received')}>
          <IconReturn size={15} /> تأكيد استلام القطعة
        </button>,
        <button key="reject" type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--red)', borderColor: '#e9c4c4' }} onClick={() => openAction(r, 'rejected')}>
          <IconX size={15} /> رفض
        </button>
      );
    } else if (r.status === 'received' && r.inspection_status !== 'passed') {
      btns.push(
        <button key="pass" className="btn btn-success btn-sm" onClick={() => openAction(r, 'inspection_passed')}>اجتاز الفحص</button>,
        <button key="fail" className="btn btn-outline btn-sm" onClick={() => openAction(r, 'inspection_failed')}>لم يجتز الفحص</button>,
      );
    } else if (r.status === 'received') {
      btns.push(
        <button key="completed" type="button" className="btn btn-success btn-sm" onClick={() => openAction(r, 'completed')}>
          <IconCheck size={15} /> إتمام الطلب
        </button>
      );
    }
    return btns.length > 0 ? btns : undefined;
  };

  const params: Record<string, string> = {};
  searchParams.forEach((v, k) => {
    params[k] = v;
  });

  const totalAll = counts.all ?? Object.values(counts).reduce((s, n) => s + n, 0);
  const meta2 = action ? ACTION_META[action.status] : null;

  return (
    <DashShell
      role="admin"
      title="الاستبدال والإرجاع"
      subtitle="متابعة جميع طلبات الاستبدال والإرجاع على مستوى المنصة والتدخل عند الحاجة."
      actions={
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
          <IconRefresh size={15} /> تحديث
        </button>
      }
    >
      <div className="card" style={{ overflow: 'hidden' }}>
        <nav className="tabs" aria-label="تصفية المرتجعات" style={{ paddingTop: 6 }}>
          {TABS.map((t) => (
            <button key={t.key || 'all'} type="button" className={`tab ${status === t.key ? 'is-active' : ''}`} onClick={() => pushWith({ status: t.key || null })}>
              {t.label}
              <span className="tab-count">{t.key === '' ? totalAll : counts[t.key] || 0}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="small muted">تصفية حسب الوكالة:</span>
        <select className="select select-sm" style={{ maxWidth: 240 }} value={storeId} onChange={(e) => pushWith({ store_id: e.target.value || null })} aria-label="تصفية حسب الوكالة">
          <option value="">جميع الوكالات</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card page-loading" style={{ minHeight: 200 }}><span className="spinner" /> جارٍ تحميل الطلبات...</div>
      ) : error ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل البيانات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconReturn size={28} />}
            title="لا توجد طلبات في هذا التصنيف"
            text="عند تقديم أي زبونة طلب استبدال أو إرجاع سيظهر هنا لمتابعته والتدخل عند الحاجة."
          />
        </div>
      ) : (
        <>
          <div className="flex-col gap-12">
            {items.map((r) => (
              <ReturnCard
                key={r.id}
                item={r}
                actions={renderActions(r)}
                showCustomer
                showStore
                showOrderLink={r.order_number ? `/admin/orders/${r.order_id}` : null}
              />
            ))}
          </div>
          <Pagination meta={meta} basePath="/admin/returns" params={params} />
        </>
      )}

      <div className="soft-panel small soft" style={{ lineHeight: 1.95 }}>
        <strong>مسار الاستبدال والإرجاع:</strong> تقدّم الزبونة الطلب من صفحة طلبها (بعد التسليم فقط) ← توافق الوكالة ← استلام القطعة الأصلية ← إتمام الاستبدال
        (إرسال المقاس الجديد) أو الإرجاع (استرداد القيمة). يمكن للإدارة المتابعة والتدخل في أي مرحلة، مع إشعار الوكالة والزبونة بكل تحديث.
      </div>

      <Modal
        open={Boolean(action)}
        title={meta2?.title || 'تحديث الطلب'}
        onClose={() => { if (!submitting) setAction(null); }}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setAction(null)} disabled={submitting}>تراجع</button>
            <button type="button" className={`btn ${meta2?.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => void submitAction()} disabled={submitting}>
              {submitting ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ التحديث...</> : meta2?.confirmLabel || 'تأكيد'}
            </button>
          </>
        }
      >
        {action ? (
          <>
            <p style={{ lineHeight: 1.9 }}>{meta2?.hint}</p>
            <div className="soft-panel mt-12 small">
              <strong>{action.item.reference}</strong> — {action.item.type_label}
              {action.item.type === 'exchange' && action.item.requested_size ? ` (المقاس المطلوب: ${action.item.requested_size})` : ''}
              <br />
              {action.item.item?.product_name || 'قطعة'} — {action.item.item?.color} / {action.item.item?.size}
              {action.item.store?.name ? ` • الوكالة: ${action.item.store.name}` : ''}
              <br />
              السبب: {action.item.reason}
            </div>
            {actionError ? (
              <div className="alert alert-error mt-12" role="alert">
                <IconX size={17} style={{ flexShrink: 0, marginTop: 3 }} />
                <span>{actionError}</span>
              </div>
            ) : null}
            <div className="field mt-12">
              <label className="label" htmlFor="admin-return-note">
                ملاحظة {action.status === 'rejected' ? <span className="req">*</span> : '(اختيارية)'}
              </label>
              <textarea
                id="admin-return-note"
                className="textarea"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  action.status === 'rejected'
                    ? 'مثال: القطعة مستخدمة / انتهت مدة الاستبدال المسموحة.'
                    : action.status === 'approved'
                      ? 'مثال: يرجى إرسال القطعة إلى نقطة الفرز خلال 3 أيام.'
                      : action.status === 'received'
                        ? 'مثال: وصلت القطعة بحالة سليمة، جارٍ تجهيز البديل.'
                        : 'ملاحظة ختامية...'
                }
                maxLength={500}
              />
            </div>
          </>
        ) : null}
      </Modal>
    </DashShell>
  );
}

export default function AdminReturnsPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <AdminReturnsInner />
    </Suspense>
  );
}
