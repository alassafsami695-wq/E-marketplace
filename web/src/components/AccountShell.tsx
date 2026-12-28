'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AccountNav from '@/components/AccountNav';

/** حماية صفحات الحساب: تتطلب تسجيل الدخول ثم تعرض الترويسة والتبويبات */
export default function AccountShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '/account';

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, pathname, router]);

  if (loading || !user) {
    return (
      <div className="container page-loading" style={{ minHeight: '45vh' }}>
        <span className="spinner" /> جارٍ تحميل حسابك...
      </div>
    );
  }

  return (
    <div className="container">
      <nav className="breadcrumbs" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span className="sep">/</span>
        <span>حسابي</span>
      </nav>

      <div className="page-head" style={{ paddingTop: 0 }}>
        <div className="flex-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <span className="eyebrow">حسابي</span>
            <h1 className="page-title">مرحباً، {user.name}</h1>
            <p className="page-sub">تابعي طلباتك، مفضلتك، عناوينك وطلبات الاستبدال والإرجاع من مكان واحد.</p>
          </div>
          <Link href="/shop" className="btn btn-outline btn-sm hide-mobile">متابعة التسوق</Link>
        </div>
      </div>

      <AccountNav />

      <div className="section-tight" style={{ paddingTop: 20 }}>
        {children}
      </div>
    </div>
  );
}
