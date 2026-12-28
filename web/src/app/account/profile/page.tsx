'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import type { User } from '@/lib/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { IconCheckCircle, IconLock, IconMail, IconPhone, IconShield, IconUser, IconX } from '@/components/Icons';

export default function AccountProfilePage() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError('');
    if (!name.trim() || !email.trim()) {
      setProfileError('الاسم والبريد الإلكتروني مطلوبان.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api<{ data: User; message?: string }>('/auth/profile', {
        method: 'PUT',
        body: { name: name.trim(), email: email.trim(), phone: phone.trim() || null },
      });
      setUser(res.data);
      toast(res.message || 'تم تحديث البيانات الشخصية');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر تحديث البيانات';
      setProfileError(msg);
      toast(msg, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    if (!currentPassword || !password) {
      setPasswordError('يرجى تعبئة جميع حقول كلمة المرور.');
      return;
    }
    if (password.length < 8) {
      setPasswordError('يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirm) {
      setPasswordError('تأكيد كلمة المرور غير مطابق.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await api<{ message?: string }>('/auth/change-password', {
        method: 'POST',
        body: { current_password: currentPassword, password, password_confirmation: confirm },
      });
      toast(res.message || 'تم تغيير كلمة المرور بنجاح');
      setCurrentPassword('');
      setPassword('');
      setConfirm('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر تغيير كلمة المرور';
      setPasswordError(msg);
      toast(msg, 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <form onSubmit={saveProfile} className="card" noValidate>
        <div className="card-head">
          <h2 className="card-title">البيانات الشخصية</h2>
        </div>
        <div className="card-body">
          {profileError ? (
            <div className="alert alert-error mb-16" role="alert">
              <IconX size={17} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{profileError}</span>
            </div>
          ) : null}

          <div className="field">
            <label className="label" htmlFor="pf-name">الاسم الكامل <span className="req">*</span></label>
            <div style={{ position: 'relative' }}>
              <input id="pf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} style={{ paddingInlineStart: 38 }} required />
              <IconUser size={17} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="pf-email">البريد الإلكتروني <span className="req">*</span></label>
            <div style={{ position: 'relative' }}>
              <input id="pf-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" style={{ textAlign: 'right', paddingInlineStart: 38 }} required />
              <IconMail size={17} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="pf-phone">رقم الجوال</label>
            <div style={{ position: 'relative' }}>
              <input id="pf-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05XXXXXXXX" inputMode="tel" dir="ltr" style={{ textAlign: 'right', paddingInlineStart: 38 }} />
              <IconPhone size={17} style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={savingProfile}>
            {savingProfile ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الحفظ...</> : <><IconCheckCircle size={17} /> حفظ التعديلات</>}
          </button>
        </div>
      </form>

      <form onSubmit={savePassword} className="card" noValidate>
        <div className="card-head">
          <h2 className="card-title">تغيير كلمة المرور</h2>
        </div>
        <div className="card-body">
          {passwordError ? (
            <div className="alert alert-error mb-16" role="alert">
              <IconShield size={17} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{passwordError}</span>
            </div>
          ) : null}

          <div className="field">
            <label className="label" htmlFor="pw-current">كلمة المرور الحالية <span className="req">*</span></label>
            <input id="pw-current" type="password" className="input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" dir="ltr" style={{ textAlign: 'right' }} required />
          </div>
          <div className="field">
            <label className="label" htmlFor="pw-new">كلمة المرور الجديدة <span className="req">*</span></label>
            <input id="pw-new" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8 أحرف على الأقل" autoComplete="new-password" dir="ltr" style={{ textAlign: 'right' }} required />
          </div>
          <div className="field">
            <label className="label" htmlFor="pw-confirm">تأكيد كلمة المرور الجديدة <span className="req">*</span></label>
            <input id="pw-confirm" type="password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" dir="ltr" style={{ textAlign: 'right' }} required />
          </div>

          <button type="submit" className="btn btn-dark" disabled={savingPassword}>
            {savingPassword ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ التغيير...</> : <><IconLock size={16} /> تغيير كلمة المرور</>}
          </button>
          <p className="hint mt-12">اختر كلمة مرور قوية لا تقل عن 8 أحرف وتجمع بين الحروف والأرقام.</p>
        </div>
      </form>
    </div>
  );
}
