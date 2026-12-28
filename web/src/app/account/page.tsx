'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type { Address, Meta, Order, ReturnRequest } from '@/lib/types';
import { formatSyp } from '@/lib/format';
import CustomerOrderCard from '@/components/CustomerOrderCard';
import EmptyState from '@/components/EmptyState';
import {
  IconArrowLeft, IconBag, IconHeart, IconMapPin, IconRefresh, IconReturn, IconTruck,
} from '@/components/Icons';

interface Overview {
  orders: Order[];
  ordersTotal: number;
  favCount: number;
  addresses: Address[];
  returns: ReturnRequest[];
}

export default function AccountOverviewPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ordersRes, favRes, addrRes, retRes] = await Promise.all([
        api<{ data: Order[]; meta: Meta }>('/orders?per_page=3'),
        api<{ data: { items: unknown[]; ids: number[] } }>('/favorites'),
        api<{ data: Address[] }>('/addresses'),
        api<{ data: ReturnRequest[] }>('/returns'),
      ]);
      setData({
        orders: ordersRes.data || [],
        ordersTotal: ordersRes.meta?.total || 0,
        favCount: favRes.data?.items?.length || 0,
        addresses: addrRes.data || [],
        returns: (retRes.data || []).filter((r) => !['completed', 'rejected', 'cancelled'].includes(r.status)),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل بيانات الحساب');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="card page-loading" style={{ minHeight: 200 }}>
        <span className="spinner" /> جارٍ تحميل ملخص حسابك...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card">
        <EmptyState
          icon={<IconRefresh size={26} />}
          title="تعذّر تحميل البيانات"
          text={error}
          action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
        />
      </div>
    );
  }

  const { orders, ordersTotal, favCount, addresses, returns } = data;
  const delivered = orders.filter((o) => o.status === 'delivered').length;
  const defaultAddress = addresses.find((a) => a.is_default) || addresses[0];

  const stats = [
    { icon: IconBag, label: 'إجمالي طلباتك', value: ordersTotal, href: '/account/orders', hint: 'جميع طلباتك وتتبعها' },
    { icon: IconTruck, label: 'طلبات قيد التنفيذ', value: orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length, href: '/account/orders', hint: delivered ? `منها ${delivered} تم تسليمها` : 'تابعي حالتها أولاً بأول' },
    { icon: IconHeart, label: 'قطع في المفضلة', value: favCount, href: '/account/favorites', hint: 'متزامنة على جميع أجهزتك' },
    { icon: IconReturn, label: 'طلبات استبدال/إرجاع', value: returns.length, href: '/account/returns', hint: returns.length ? 'قيد المتابعة مع الوكالات' : 'لا توجد طلبات جارية' },
  ];

  return (
    <div className="flex-col gap-20">
      <div className="stat-grid">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Link key={s.label} href={s.href} className="stat-card" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span className="stat-icon"><Icon size={19} /></span>
              <span className="stat-label">{s.label}</span>
              <span className="stat-value">{s.value}</span>
              <span className="stat-hint">{s.hint}</span>
            </Link>
          );
        })}
      </div>

      <div className="grid-2-1" style={{ alignItems: 'start' }}>
        <div className="flex-col gap-16">
          <div className="flex-between">
            <h2 className="dash-section-title" style={{ margin: 0 }}>أحدث الطلبات</h2>
            {ordersTotal > 0 ? (
              <Link href="/account/orders" className="link-more">
                جميع الطلبات ({ordersTotal})
                <IconArrowLeft size={15} />
              </Link>
            ) : null}
          </div>

          {orders.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<IconBag size={28} />}
                title="لم تقومي بأي طلب بعد"
                text="ابدئي رحلتك مع قطع مختارة من أرقى الماركات والوكالات."
                action={<Link href="/shop" className="btn btn-primary btn-sm">تصفّح المتجر</Link>}
              />
            </div>
          ) : (
            orders.map((o) => <CustomerOrderCard key={o.id} order={o} />)
          )}
        </div>

        <div className="flex-col gap-16">
          <div className="card card-pad">
            <div className="flex-between mb-12">
              <h3 style={{ fontSize: 16, margin: 0 }}>عنوان التوصيل الافتراضي</h3>
              <Link href="/account/addresses" className="link-btn small">إدارة العناوين</Link>
            </div>
            {defaultAddress ? (
              <div className="address-card is-default" style={{ boxShadow: 'none', padding: 0, border: 'none' }}>
                <div className="address-card-title">
                  <IconMapPin size={16} />
                  {defaultAddress.label || 'العنوان'}
                  {defaultAddress.is_default ? <span className="badge badge-accent">افتراضي</span> : null}
                </div>
                <p>
                  {defaultAddress.recipient_name} — <span dir="ltr">{defaultAddress.phone}</span>
                  <br />
                  {defaultAddress.city}{defaultAddress.district ? `، ${defaultAddress.district}` : ''}
                  <br />
                  {defaultAddress.street_address}
                </p>
              </div>
            ) : (
              <p className="small muted" style={{ lineHeight: 1.9 }}>
                لم تحفظي عنواناً بعد. سيُضاف عنوانك تلقائياً عند إتمام أول طلب، أو يمكنك إضافته الآن.
              </p>
            )}
          </div>

          <div className="card card-pad">
            <h3 style={{ fontSize: 16, marginBottom: 10 }}>نصائح سريعة</h3>
            <div className="info-list">
              <div className="info-row">
                <span className="k">تتبع الطلب</span>
                <span className="v small">تابعي مراحل طلبك المرئية من «طلباتي».</span>
              </div>
              <div className="info-row">
                <span className="k">استبدال المقاس</span>
                <span className="v small">متاح خلال 3 أيام من الاستلام من صفحة الطلب.</span>
              </div>
              <div className="info-row">
                <span className="k">الشحن الموحّد</span>
                <span className="v small">طرد واحد وفاتورة شحن واحدة مهما تعددت الوكالات.</span>
              </div>
              <div className="info-row">
                <span className="k">قيمة الطلب</span>
                <span className="v small">آخر طلب: {orders[0] ? formatSyp(orders[0].total) : '—'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
