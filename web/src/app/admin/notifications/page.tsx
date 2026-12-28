'use client';

import DashShell from '@/components/DashShell';
import NotificationsList from '@/components/NotificationsList';

export default function AdminNotificationsPage() {
  return (
    <DashShell role="admin" title="الإشعارات" subtitle="كل إشعارات المنصة: الطلبات، المنتجات، المرتجعات، والتسويات المالية.">
      <NotificationsList />
    </DashShell>
  );
}
