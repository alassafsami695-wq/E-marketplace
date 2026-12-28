import type { ReactNode } from 'react';

export default function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      {icon ? <div className="empty-icon">{icon}</div> : null}
      <div className="empty-title">{title}</div>
      {text ? <p>{text}</p> : null}
      {action ? <div className="mt-16">{action}</div> : null}
    </div>
  );
}
