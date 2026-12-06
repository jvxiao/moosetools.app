import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'What shipped on MooseTools, and when. No vanity releases.',
  alternates: { canonical: '/changelog/' },
};

const entries = [
  {
    date: '2026-12-06',
    title: 'Site goes live',
    body: 'Landing page, pricing, and the first working tool: a JSON formatter and validator with exact error positions. Static export, no server on the read path.',
  },
  {
    date: '2026-12-06',
    title: 'Design system, v1',
    body: 'Dark single-theme UI, one accent colour, one monospace stack. Deliberately boring: the tools should be the interesting part.',
  },
  {
    date: '2026-12-05',
    title: 'Roadmap published',
    body: 'Thirteen tools listed, one live. Everything marked "Soon" is genuinely in build — we would rather show an empty card than a 404 with a promise on it.',
  },
];

export default function ChangelogPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Changelog</span>
          <h1 className="page-head__title">What actually shipped</h1>
          <p className="page-head__sub">
            Newest first. Every entry is something you can open and use, not a press release.
          </p>
        </div>
      </section>

      <div className="container">
        <div className="log-list">
          {entries.map((entry) => (
            <article className="log-entry" key={entry.date + entry.title}>
              <div className="log-entry__date">{entry.date}</div>
              <div>
                <h2 className="log-entry__title">{entry.title}</h2>
                <p className="log-entry__body">{entry.body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}