import EmptyState from '@/components/EmptyState';
import { IconRefresh } from '@/components/Icons';

/** رسالة موحدة عند تعذّر الاتصال بواجهة الـ API */
export default function ApiDown({
  title = 'تعذّر تحميل البيانات حالياً',
  text = 'لم نتمكن من الوصول إلى خادم المنصة. تأكد من تشغيل واجهة الـ API ثم أعد تحميل الصفحة.',
}: {
  title?: string;
  text?: string;
}) {
  return (
    <div className="container section">
      <div className="card">
        <EmptyState
          icon={<IconRefresh size={28} />}
          title={title}
          text={text}
          action={
            <a href="" className="btn btn-outline btn-sm">
              إعادة المحاولة
            </a>
          }
        />
      </div>
    </div>
  );
}
