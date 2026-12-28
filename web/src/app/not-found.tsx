import Link from 'next/link';
import EmptyState from '@/components/EmptyState';
import { IconSearch } from '@/components/Icons';

export default function NotFound() {
  return (
    <div className="container section">
      <div className="card">
        <EmptyState
          icon={<IconSearch size={28} />}
          title="الصفحة غير موجودة"
          text="ربما تم نقل الصفحة أو أن الرابط غير صحيح. يمكنك العودة إلى المتجر لاكتشاف أحدث القطع."
          action={
            <Link href="/shop" className="btn btn-primary">
              تصفّح المتجر
            </Link>
          }
        />
      </div>
    </div>
  );
}
