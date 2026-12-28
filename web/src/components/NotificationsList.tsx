'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { NotificationItem } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import EmptyState from '@/components/EmptyState';
import { IconBell, IconCheck, IconRefresh } from '@/components/Icons';

/** قائمة الإشعارات الكاملة — تُستخدم في حساب الزبون ولوحتي الوكالة والإدارة */
export default function NotificationsList() {
  const router = useRouter();
  const { toast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: { items: NotificationItem[]; unread_count: number } }>('/notifications');
      setItems(res.data.items || []);
      setUnread(res.data.unread_count || 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل الإشعارات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openItem = async (n: NotificationItem) => {
    if (!n.read_at) {
      try {
        await api(`/notifications/${n.id}/read`, { method: 'POST' });
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
        setUnread((c) => Math.max(0, c - 1));
      } catch {
        /* ignore */
      }
    }
    if (n.url) router.push(n.url);
  };

  const markAll = async () => {
    try {
      await api('/notifications/read-all', { method: 'POST' });
      setItems((prev) => prev.map((x) => ({ ...x, read_at: x.read_at || new Date().toISOString() })));
      setUnread(0);
      toast('تم تعليم جميع الإشعارات كمقروءة');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر تحديث الإشعارات', 'error');
    }
  };

  if (loading) {
    return (
      <div className="card page-loading" style={{ minHeight: 180 }}>
        <span className="spinner" /> جارٍ تحميل الإشعارات...
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <EmptyState
          icon={<IconRefresh size={26} />}
          title="تعذّر تحميل الإشعارات"
          text={error}
          action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
        />
      </div>
    );
  }

  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <div className="card-head" style={{ flexWrap: 'wrap' }}>
        <div className="flex gap-8">
          <h2 className="card-title">الإشعارات</h2>
          {unread > 0 ? <span className="badge badge-accent">{unread} غير مقروء</span> : <span className="badge badge-muted">كلها مقروءة</span>}
        </div>
        <div className="flex gap-8">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
            <IconRefresh size={15} /> تحديث
          </button>
          {unread > 0 ? (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void markAll()}>
              <IconCheck size={15} /> تعليم الكل كمقروء
            </button>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<IconBell size={26} />}
          title="لا توجد إشعارات بعد"
          text="ستصلك هنا إشعارات تحديثات الطلبات، حالة التوفر، والمستحقات المالية."
        />
      ) : (
        <div className="notif-list">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`notif-item ${n.read_at ? '' : 'is-unread'}`}
              onClick={() => void openItem(n)}
              style={{ cursor: n.url ? 'pointer' : 'default' }}
            >
              <span className="notif-dot" style={{ marginTop: 8 }} />
              <span className="grow">
                <span className="notif-title" style={{ display: 'block' }}>
                  {n.title}
                  {!n.read_at ? <span className="badge badge-accent" style={{ marginInlineStart: 8, fontSize: 10.5 }}>جديد</span> : null}
                </span>
                <span className="notif-body" style={{ display: 'block' }}>{n.body}</span>
                <span className="notif-time" style={{ display: 'block' }}>{formatDate(n.created_at, true)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
