'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { roleHome, useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError } from '@/lib/api';
import { IconCheck, IconEye, IconEyeOff, IconLock, IconMail, IconPhone, IconShield, IconUser } from '@/components/Icons';

function safeNext(raw: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '';
  if (raw.startsWith('/login') || raw.startsWith('/register')) return '';
  return raw;
}

function RegisterInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next') || '';
  const { user, loading, register } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (loading || !user) return;
    router.replace(safeNext(nextParam) || roleHome(user.role));
  }, [user, loading, nextParam, router]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('يرجى إدخال الاسم الكامل.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (password.length < 8) {
      setError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirm) {
      setError('تأكيد كلمة المرور غير مطابق.');
      return;
    }
    setBusy(true);
    try {
      const u = await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        password_confirmation: confirm,
      });
      toast(`مرحباً بك في وساطة الأزياء، ${u.name}!`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذّر إنشاء الحساب';
      setError(message);
      if (err instanceof ApiError && err.status === 0) toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-side">
        <span className="eyebrow">وساطة الأزياء — Fashion Souk</span>
        <h2>انضمي إلى تجربة تسوّق فاخرة وهادئة</h2>
        <p>أنشئي حسابك في دقيقة واحدة لتستمتعي بمزايا كاملة تجعل تسوّقك أسهل وأكثر متعة.</p>
        <ul>
          <li><IconCheck size={18} /> إتمام الطلب من صفحة واحدة</li>
          <li><IconCheck size={18} /> مفضلة متزامنة على جميع أجهزتك</li>
          <li><IconCheck size={18} /> تتبع مرئي لمراحل الطلب</li>
          <li><IconCheck size={18} /> استبدال المقاس أو الإرجاع من حسابك</li>
          <li><IconCheck size={18} /> إشعارات فورية عند كل تحديث</li>
        </ul>
      </div>

      <div className="auth-form-wrap">
        <div className="auth-card">
          <h1>إنشاء حساب جديد</h1>
          <p className="lead">سجّلي بياناتك للبدء — الحساب مخصص للزبائن، وحسابات الوكالات تُنشأ من إدارة المنصة.</p>

          {error ? (
            <div className="alert alert-error mb-16" role="alert">
              <IconShield size={18} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={onSubmit} noValidate>
            <div className="field">
              <label className="label" htmlFor="reg-name">الاسم الكامل <span className="req">*</span></label>
              <div style={{ position: 'relative' }}>
                <input
                  id="reg-name"
                  className="input"
                  placeholder="مثال: نورة العبدالله"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  style={{ paddingInlineStart: 38 }}
                  required
                />
                <IconUser size={17} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="reg-email">البريد الإلكتروني <span className="req">*</span></label>
              <div style={{ position: 'relative' }}>
                <input
                  id="reg-email"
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
              <label className="label" htmlFor="reg-phone">رقم الجوال (اختياري)</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="reg-phone"
                  className="input"
                  placeholder="05XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  inputMode="tel"
                  dir="ltr"
                  style={{ textAlign: 'right', paddingInlineStart: 38 }}
                />
                <IconPhone size={17} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="reg-password">كلمة المرور <span className="req">*</span></label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="reg-password"
                    type={showPass ? 'text' : 'password'}
                    className="input"
                    placeholder="8 أحرف على الأقل"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    dir="ltr"
                    style={{ textAlign: 'right', paddingInlineStart: 38 }}
                    required
                  />
                  <IconLock size={17} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                </div>
              </div>
              <div className="field">
                <label className="label" htmlFor="reg-confirm">تأكيد كلمة المرور <span className="req">*</span></label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="reg-confirm"
                    type={showPass ? 'text' : 'password'}
                    className="input"
                    placeholder="أعيدي كتابة كلمة المرور"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    dir="ltr"
                    style={{ textAlign: 'right', paddingInlineStart: 38 }}
                    required
                  />
                  <IconLock size={17} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
                </div>
              </div>
            </div>

            <label className="checkbox mb-16">
              <input type="checkbox" checked={showPass} onChange={(e) => setShowPass(e.target.checked)} />
              إظهار كلمة المرور
            </label>

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy ? <><span className="spinner spinner-light" style={{ width: 17, height: 17 }} /> جارٍ إنشاء الحساب...</> : 'إنشاء الحساب'}
            </button>
          </form>

          <div className="auth-switch">
            لديك حساب بالفعل؟ <Link href={`/login${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ''}`}>تسجيل الدخول</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <RegisterInner />
    </Suspense>
  );
}
