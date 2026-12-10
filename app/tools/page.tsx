import Link from 'next/link';
import type { Metadata } from 'next';
import { ToolCard } from '@/components/ToolCard';
import { toolGroups, allTools, liveTools } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'All checks and tools',
  description:
    'Every checker on MooseTools: page checks, robots.txt, sitemaps, redirects, hreflang, structured data and social cards. All ten page checks are free, no signup.',
  alternates: { canonical: '/tools/' },
};

export default function ToolsPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">The toolkit</span>
          <h1 className="page-head__title">One engine, a handful of doors</h1>
          <p className="page-head__sub">
            {liveTools.length} live today, {allTools.length - liveTools.length} still in build. Every
            checker reads the same HTML and reports into the same crawl, so a fix you find in one
            shows up in the others. Cards marked &ldquo;Soon&rdquo; are genuinely being built — no
            dead links, no fake launches.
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
            <h2 className="cta-band__title">Missing a check you run by hand every month?</h2>
            <p className="cta-band__sub">
              Tell us which one. The roadmap is public, not a marketing slide.
            </p>
            <div className="cta-band__actions">
              <Link href="/site-audit/" className="btn btn--primary">
                Run a free check
              </Link>
              <Link href="mailto:support@moosetools.app" className="btn btn--ghost">
                Request a check
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}