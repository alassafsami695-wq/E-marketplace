'use client';

import { useEffect, type ComponentType, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { roleHome, useAuth } from '@/context/AuthContext';
import NotificationBell from '@/components/NotificationBell';
import {
  IconBag, IconBell, IconChart, IconCoins, IconGrid, IconHanger, IconHome, IconList, IconLogout, IconReturn,
  IconSettings, IconStar, IconStore, IconTag,
} from '@/components/Icons';

export interface DashNavItem {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  exact?: boolean;
}

const AGENCY_NAV: DashNavItem[] = [
  { href: '/agency', label: 'لوحة التحكم', icon: IconHome, exact: true },
  { href: '/agency/orders', label: 'الطلبات', icon: IconBag },
  { href: '/agency/products', label: 'المنتجات', icon: IconHanger },
  { href: '/agency/disputes', label: 'النزاعات', icon: IconReturn },
  { href: '/agency/returns', label: 'الاستبدال والإرجاع', icon: IconReturn },
  { href: '/agency/payouts', label: 'المستحقات المالية', icon: IconCoins },
  { href: '/agency/notifications', label: 'الإشعارات', icon: IconBell },
];

const ADMIN_NAV: DashNavItem[] = [
  { href: '/admin', label: 'لوحة التحكم', icon: IconHome, exact: true },
  { href: '/admin/orders', label: 'الطلبات', icon: IconBag },
  { href: '/admin/products', label: 'اعتماد المنتجات', icon: IconHanger },
  { href: '/admin/reports', label: 'تقارير المبيعات', icon: IconChart },
  { href: '/admin/agencies', label: 'الوكالات', icon: IconStore },
  { href: '/admin/finance', label: 'العمولات والتسويات', icon: IconCoins },
  { href: '/admin/coupons', label: 'الكوبونات', icon: IconTag },
  { href: '/admin/protection', label: 'الحماية والمراجعة', icon: IconReturn },
  { href: '/admin/returns', label: 'الاستبدال والإرجاع', icon: IconReturn },
  { href: '/admin/taxonomy', label: 'التصنيفات والماركات', icon: IconGrid },
  { href: '/admin/settings', label: 'إعدادات المنصة', icon: IconSettings },
  { href: '/admin/notifications', label: 'الإشعارات', icon: IconBell },
];

export default function DashShell({
  role,
  title,
  subtitle,
  actions,
  children,
}: {
  role: 'agency' | 'admin';
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || `/${role}`;

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (user.role !== role) {
      router.replace(roleHome(user.role));
    }
  }, [loading, user, role, pathname, router]);

  if (loading || !user || user.role !== role) {
    return (
      <div className="container page-loading" style={{ minHeight: '55vh' }}>
        <span className="spinner" /> جارٍ التحقق من الصلاحيات...
      </div>
    );
  }

  const isAgency = role === 'agency';
  const nav = isAgency ? AGENCY_NAV : ADMIN_NAV;
  const brandKicker = isAgency ? 'AGENCY PANEL' : 'ADMIN PANEL';
  const brandName = isAgency ? 'لوحة تحكم الوكالة' : 'لوحة تحكم الإدارة';
  const brandSub = isAgency ? user.store?.name || user.name : 'منصة وساطة الأزياء';

  const isActive = (item: DashNavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const doLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <div className="dash">
      <aside className="dash-sidebar" aria-label="قائمة التنقل">
        <div className="dash-brand">
          <div className="dash-brand-kicker">{brandKicker}</div>
          <div className="dash-brand-name">{brandName}</div>
          <div className="dash-brand-sub">{brandSub}</div>
        </div>

        <nav className="dash-nav">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className={`dash-nav-link ${isActive(item) ? 'is-active' : ''}`}>
                <Icon size={17} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="dash-sidebar-foot">
          <Link href="/" className="dash-nav-link">
            <IconStar size={17} />
            <span>زيارة المتجر</span>
          </Link>
          <button type="button" className="dash-nav-link" style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'start' }} onClick={() => void doLogout()}>
            <IconLogout size={17} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      <div className="dash-main">
        <div className="dash-topbar">
          <div>
            <div className="dash-topbar-title">{title}</div>
            {subtitle ? <div className="dash-topbar-sub">{subtitle}</div> : null}
          </div>
          <div className="dash-topbar-actions">
            {actions}
            <NotificationBell />
            <Link href={isAgency ? '/agency/notifications' : '/admin/notifications'} className="icon-btn hide-desktop" aria-label="الإشعارات">
              <IconList size={19} />
            </Link>
          </div>
        </div>

        <div className="dash-content">{children}</div>
      </div>
    </div>
  );
}
