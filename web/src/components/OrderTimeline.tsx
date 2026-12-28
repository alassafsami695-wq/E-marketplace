import type { OrderStep } from '@/lib/types';
import { formatShortDate } from '@/lib/format';
import { orderStatusIcon } from '@/components/Icons';

export default function OrderTimeline({ steps, status }: { steps: OrderStep[]; status: string }) {
  return (
    <div className="order-steps" role="list" aria-label="مراحل الطلب">
      {steps.map((step) => {
        const Icon = orderStatusIcon(step.key);
        const current = step.key === status;
        return (
          <div
            key={step.key}
            role="listitem"
            className={`order-step ${step.reached ? 'is-done' : ''} ${current ? 'is-current' : ''}`}
          >
            <span className="order-step-dot">
              <Icon size={17} />
            </span>
            <span className="order-step-label">{step.label}</span>
            {step.at ? <span className="order-step-date">{formatShortDate(step.at)}</span> : <span className="order-step-date">&nbsp;</span>}
          </div>
        );
      })}
    </div>
  );
}
