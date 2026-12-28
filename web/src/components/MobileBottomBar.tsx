'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { roleHome, useAuth } from '@/context/AuthContext';
import { IconBag, IconGrid, IconHome, IconUser } from '@/components/Icons';

export default function MobileBottomBar() {
  const pathname = usePathname() || '/';
  const { count, mounted } = useCart();
  const { user } = useAuth();

  // شريط الجوال السفلي للزبائن فقط (لوحات الوكالة والإدارة لها تنقلها الخاص)
  if (pathname.startsWith('/agency') || pathname.startsWith('/admin')) return null;

  const accountHref = user ? roleHome(user.role) : '/login?next=/account';

  const items = [
    { href: '/', label: 'الرئيسية', icon: IconHome, active: pathname === '/' },
    {
      href: '/categories',
      label: 'التصنيفات',
      icon: IconGrid,
      active: pathname.startsWith('/categories') || pathname.startsWith('/category') || pathname.startsWith('/brands'),
    },
    { href: '/cart', label: 'السلة', icon: IconBag, active: pathname.startsWith('/cart') || pathname.startsWith('/checkout'), badge: mounted && count > 0 ? count : 0 },
    {
      href: accountHref,
      label: 'حسابي',
      icon: IconUser,
      active: pathname.startsWith('/account') || pathname.startsWith('/login') || pathname.startsWith('/register') || pathname.startsWith('/agency') || pathname.startsWith('/admin'),
    },
  ];

  return (
    <nav className="mobile-bar" aria-label="التنقل السفلي">
      <div className="mobile-bar-inner">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.label} href={item.href} className={`mobile-bar-item ${item.active ? 'is-active' : ''}`}>
              <Icon size={22} />
              {'badge' in item && item.badge ? <span className="mobile-bar-badge">{item.badge > 99 ? '99+' : item.badge}</span> : null}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
