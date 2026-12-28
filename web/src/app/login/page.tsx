'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { roleHome, useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError } from '@/lib/api';
import { IconCheck, IconEye, IconEyeOff, IconLock, IconMail, IconShield, IconUser } from '@/components/Icons';

const DEMO_ACCOUNTS = [
  { label: 'زبون تجريبي', email: 'customer@fashionsouk.sy', password: 'Customer@1234' },
  { label: 'وكالة تجريبية', email: 'agency1@fashionsouk.sy', password: 'Agency@1234' },
  { label: 'إدارة المنصة', email: 'admin@fashionsouk.sy', password: 'Admin@1234' },
];

function safeNext(raw: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '';
  if (raw.startsWith('/login') || raw.startsWith('/register')) return '';
  return raw;
}

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next') || '';
  const { user, loading, login } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // إعادة التوجيه تلقائياً بعد نجاح الدخول (أو إذا كان المستخدم مسجلاً مسبقاً)
  useEffect(() => {
    if (loading || !user) return;
    const target = safeNext(nextParam) || roleHome(user.role);
    router.replace(target);
  }, [user, loading, nextParam, router]);

  const doLogin = async (emailValue: string, passwordValue: string) => {
    setError('');
    if (!emailValue.trim() || !passwordValue) {
      setError('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }
    setBusy(true);
    try {
      const u = await login({ email: emailValue.trim(), password: passwordValue });
      toast(`مرحباً بعودتك، ${u.name}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'تعذّر تسجيل الدخول';
      setError(message);
      if (e instanceof ApiError && e.status === 0) {
        toast(message, 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void doLogin(email, password);
  };

  const loginHref = `/login${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ''}`;

  return (
    <div className="auth-page">
      <div className="auth-side">
        <span className="eyebrow">وساطة الأزياء — Fashion Souk</span>
        <h2>أهلاً بعودتك إلى عالم الأزياء الفاخرة</h2>
        <p>سجّلي الدخول لمتابعة طلباتك، إدارة مفضلتك المتزامنة على جميع أجهزتك، وتقديم طلبات الاستبدال أو الإرجاع بسهولة.</p>
        <ul>
          <li><IconCheck size={18} /> تتبّع مرئي لمراحل طلبك خطوة بخطوة</li>
          <li><IconCheck size={18} /> مفضلة متزامنة بين الجوال والويب</li>
          <li><IconCheck size={18} /> طلب استبدال المقاس أو الإرجاع من حسابك</li>
          <li><IconCheck size={18} /> إشعارات فورية عند كل تحديث</li>
        </ul>
      </div>

      <div className="auth-form-wrap">
        <div className="auth-card">
          <h1>تسجيل الدخول</h1>
          <p className="lead">ادخلي إلى حسابك لمتابعة طلباتك وإتمام مشترياتك.</p>

          {error ? (
            <div className="alert alert-error mb-16" role="alert">
              <IconShield size={18} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={onSubmit} noValidate>
            <div className="field">
              <label className="label" htmlFor="login-email">البريد الإلكتروني</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-email"
                  type="email"
                  className="input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  dir="ltr"
                  style={{ textAlign: 'right', paddingInlineStart: 38 }}
                  required
                />
                <IconMail size={17} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="login-password">كلمة المرور</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  className="input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  dir="ltr"
                  style={{ textAlign: 'right', paddingInlineStart: 40 }}
                  required
                />
                <IconLock size={17} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  style={{ position: 'absolute', insetInlineEnd: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--muted)', padding: 4, display: 'inline-flex' }}
                >
                  {showPass ? <IconEyeOff size={17} /> : <IconEye size={17} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block mt-8" disabled={busy}>
              {busy ? <><span className="spinner spinner-light" style={{ width: 17, height: 17 }} /> جارٍ تسجيل الدخول...</> : 'تسجيل الدخول'}
            </button>
          </form>

          <div className="demo-accounts">
            <div className="demo-accounts-title">تجربة سريعة — حسابات تجريبية جاهزة:</div>
            <div className="demo-btns">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className="btn btn-outline btn-xs"
                  disabled={busy}
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.password);
                    void doLogin(acc.email, acc.password);
                  }}
                >
                  <IconUser size={14} /> {acc.label}
                </button>
              ))}
            </div>
            <p className="hint mt-8">
              حساب الوكالة التجريبي: <span dir="ltr">agency1@fashionsouk.sy</span> / <span dir="ltr">Agency@1234</span>
            </p>
          </div>

          <div className="auth-switch">
            ليس لديك حساب؟ <Link href={`/register${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ''}`}>إنشاء حساب جديد</Link>
          </div>
          <div className="auth-switch" style={{ marginTop: 8 }}>
            <Link href="/" style={{ color: 'var(--muted)', fontWeight: 500 }}>العودة إلى الصفحة الرئيسية</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <LoginInner />
    </Suspense>
  );
}
