'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { NotificationItem } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { IconBell } from '@/components/Icons';

export default function NotificationBell() {
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api<{ data: { items: NotificationItem[]; unread_count: number } }>('/notifications');
      setItems(res.data.items || []);
      setUnread(res.data.unread_count || 0);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
    if (!user) return;
    const timer = setInterval(() => void load(), 30000);
    return () => clearInterval(timer);
  }, [load, user]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  if (!user) return null;

  const allUrl = user.role === 'admin' ? '/admin/notifications' : user.role === 'agency' ? '/agency/notifications' : '/account/notifications';

  const openItem = async (n: NotificationItem) => {
    try {
      if (!n.read_at) {
        await api(`/notifications/${n.id}/read`, { method: 'POST' });
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
        setUnread((c) => Math.max(0, c - 1));
      }
    } catch {
      /* ignore */
    }
    setOpen(false);
    if (n.url) router.push(n.url);
  };

  const markAll = async () => {
    try {
      await api('/notifications/read-all', { method: 'POST' });
      setItems((prev) => prev.map((x) => ({ ...x, read_at: x.read_at || new Date().toISOString() })));
      setUnread(0);
      toast('تم تعليم جميع الإشعارات كمقروءة');
    } catch {
      toast('تعذّر تحديث الإشعارات', 'error');
    }
  };

  return (
    <div className="user-area" ref={wrapRef}>
      <button
        type="button"
        className="icon-btn"
        aria-label="الإشعارات"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void load();
        }}
      >
        <IconBell size={21} />
        {unread > 0 && <span className="icon-badge gold">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="dropdown notif-dropdown">
          <div className="notif-dropdown-head">
            <strong style={{ fontSize: 14 }}>الإشعارات</strong>
            {unread > 0 && (
              <button type="button" className="link-btn small" onClick={markAll}>
                تعليم الكل كمقروء
              </button>
            )}
          </div>
          <div className="notif-dropdown-list">
            {loading && items.length === 0 ? (
              <div className="empty" style={{ padding: 26 }}><span className="spinner" /></div>
            ) : items.length === 0 ? (
              <div className="empty" style={{ padding: 26 }}>
                <div className="empty-title" style={{ fontSize: 14 }}>لا توجد إشعارات بعد</div>
                <p className="small">ستظهر هنا تحديثات طلباتك وتنبيهات التوفر.</p>
              </div>
            ) : (
              items.slice(0, 8).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`notif-item ${n.read_at ? '' : 'is-unread'}`}
                  onClick={() => void openItem(n)}
                >
                  <span className="notif-dot" />
                  <span className="grow">
                    <span className="notif-title" style={{ display: 'block' }}>{n.title}</span>
                    <span className="notif-body" style={{ display: 'block' }}>{n.body}</span>
                    <span className="notif-time" style={{ display: 'block' }}>{formatDate(n.created_at, true)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
          <div className="notif-dropdown-foot">
            <button
              type="button"
              className="link-btn small"
              onClick={() => {
                setOpen(false);
                router.push(allUrl);
              }}
            >
              عرض جميع الإشعارات
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
