'use client';

import DashShell from '@/components/DashShell';
import NotificationsList from '@/components/NotificationsList';

export default function AgencyNotificationsPage() {
  return (
    <DashShell role="agency" title="الإشعارات" subtitle="كل تحديثات الطلبات والمرتجعات والمنتجات في مكان واحد.">
      <NotificationsList />
    </DashShell>
  );
}
