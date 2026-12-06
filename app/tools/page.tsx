import Link from 'next/link';
import type { Metadata } from 'next';
import { ToolCard } from '@/components/ToolCard';
import { toolGroups, allTools, liveTools } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'All Developer Tools',
  description:
    'Browse the full MooseTools collection: JSON formatter, webhook tester, SVG minifier, image compressor, regex tester and more. Free, ad-free, no signup.',
  alternates: { canonical: '/tools/' },
};

export default function ToolsPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">The toolkit</span>
          <h1 className="page-head__title">All tools, one page</h1>
          <p className="page-head__sub">
            {liveTools.length} live today, {allTools.length} on the roadmap. Cards marked
            &ldquo;Soon&rdquo; are in build — no dead links, no fake launches. Pro tools are the
            ones that need a server behind them.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {toolGroups.map((group) => (
            <div className="tool-group" key={group.category}>
              <div className="tool-group__head">
                <h2 className="tool-group__title">{group.category}</h2>
                <span className="tool-group__note">{group.note}</span>
              </div>
              <div className="tool-grid">
                {group.items.map((tool) => (
                  <ToolCard key={tool.slug} tool={tool} />
                ))}
              </div>
            </div>
          ))}

          <div className="cta-band" style={{ marginTop: 64 }}>
            <h2 className="cta-band__title">Missing a tool you use every week?</h2>
            <p className="cta-band__sub">
              Tell us which one and we will build it next — the roadmap is public, not a
              marketing slide.
            </p>
            <div className="cta-band__actions">
              <Link href="/changelog/" className="btn btn--primary">
                See what shipped
              </Link>
              <Link href="mailto:support@moosetools.app" className="btn btn--ghost">
                Request a tool
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}