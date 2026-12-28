'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import DashShell from '@/components/DashShell';
import ProductForm from '@/components/ProductForm';
import { IconArrowRight } from '@/components/Icons';

export default function AgencyEditProductPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);

  return (
    <DashShell
      role="agency"
      title="تعديل المنتج"
      subtitle="حدّثي المعلومات والصور والمقاسات والأسعار والكميات."
      actions={
        <Link href="/agency/products" className="btn btn-ghost btn-sm">
          <IconArrowRight size={15} /> المنتجات
        </Link>
      }
    >
      {Number.isFinite(id) && id > 0 ? <ProductForm productId={id} /> : <div className="card card-pad">رقم المنتج غير صحيح.</div>}
    </DashShell>
  );
}
