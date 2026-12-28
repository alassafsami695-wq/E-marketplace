import type { ReactNode } from 'react';
import AccountShell from '@/components/AccountShell';

export const metadata = {
  title: 'حسابي',
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
