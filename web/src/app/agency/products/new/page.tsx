'use client';

import Link from 'next/link';
import DashShell from '@/components/DashShell';
import ProductForm from '@/components/ProductForm';
import { IconArrowRight } from '@/components/Icons';

export default function AgencyNewProductPage() {
  return (
    <DashShell
      role="agency"
      title="إضافة منتج جديد"
      subtitle="سيظهر المنتج للزبائن بعد اعتماد الإدارة."
      actions={
        <Link href="/agency/products" className="btn btn-ghost btn-sm">
          <IconArrowRight size={15} /> المنتجات
        </Link>
      }
    >
      <ProductForm />
    </DashShell>
  );
}
