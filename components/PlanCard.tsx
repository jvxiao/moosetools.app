import Link from 'next/link';
import type { Plan } from '@/lib/plans';

export function PlanCard({ plan, compact = false }: { plan: Plan; compact?: boolean }) {
  const features = compact ? plan.features.slice(0, 4) : plan.features;

  return (
    <div className={`plan${plan.featured ? ' plan--featured' : ''}`}>
      <div className="plan__name">
        <span>{plan.name}</span>
        {plan.featured ? <span className="card__tag card__tag--pro">Most picked</span> : null}
      </div>

      <div className="plan__price">
        <span className="plan__amount">{plan.amount}</span>
        <span className="plan__period">{plan.period}</span>
      </div>

      <div className="plan__note">{plan.note}</div>

      <ul className="plan__features">
        {features.map((feature) => (
          <li key={feature}>
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className="plan__cta">
        <Link
          href={plan.href}
          className={`btn btn--block ${plan.featured ? 'btn--primary' : 'btn--ghost'}`}
        >
          {plan.cta}
        </Link>
      </div>
    </div>
  );
}