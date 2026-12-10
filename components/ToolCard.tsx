import Link from 'next/link';
import { toolHref, type Tool } from '@/lib/tools';

export function ToolCard({ tool }: { tool: Tool }) {
  const isLive = tool.status === 'live';
  const href = toolHref(tool);

  const inner = (
    <>
      <div className="card__top">
        <span className="card__name">{tool.name}</span>
        <span
          className={`card__tag ${tool.pro ? 'card__tag--pro' : ''} ${
            isLive && !tool.pro ? 'card__tag--live' : ''
          }`}
        >
          {tool.pro ? 'Pro' : isLive ? 'Live' : 'Soon'}
        </span>
      </div>
      <p className="card__blurb">{tool.blurb}</p>
    </>
  );

  if (!isLive) {
    return <div className="card card--soon">{inner}</div>;
  }

  return (
    <Link href={href} className="card">
      {inner}
    </Link>
  );
}