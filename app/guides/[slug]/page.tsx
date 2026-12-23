import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GUIDES, guideBySlug } from '@/lib/guides';
import type { Block } from '@/lib/guides';
import { CHECK_LINKS } from '@/lib/checks';
import { JsonLd, breadcrumb, pageMeta } from '@/lib/seo';
import { site } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) return {};

  return pageMeta({
    title: guide.title,
    description: guide.description,
    path: `/guides/${guide.slug}/`,
    type: 'article',
  });
}

function Render({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        if (block.type === 'h2') return <h2 key={index}>{block.text}</h2>;
        if (block.type === 'quote') {
          return (
            <blockquote key={index}>
              <p>{block.text}</p>
            </blockquote>
          );
        }
        if (block.type === 'ul') {
          return (
            <ul key={index}>
              {block.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          );
        }
        return <p key={index}>{block.text}</p>;
      })}
    </>
  );
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) notFound();

  const related = CHECK_LINKS.filter((check) => guide.related.includes(check.kind));
  const others = GUIDES.filter((item) => item.slug !== guide.slug);

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: guide.title,
          description: guide.description,
          datePublished: guide.date,
          dateModified: guide.date,
          author: { '@type': 'Organization', name: site.name },
          publisher: { '@type': 'Organization', name: site.name },
          mainEntityOfPage: `${site.url}/guides/${guide.slug}/`,
        }}
      />
      <JsonLd
        data={breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Guides', path: '/guides/' },
          { name: guide.title, path: `/guides/${guide.slug}/` },
        ])}
      />

      <section className="page-head">
        <div className="container container--narrow">
          <span className="eyebrow">
            Guide ·{' '}
            {new Date(guide.date).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}{' '}
            · {guide.minutes} min
          </span>
          <h1 className="page-head__title">{guide.title}</h1>
          <p className="page-head__sub">{guide.description}</p>
        </div>
      </section>

      <article className="section section--tight">
        <div className="container container--narrow">
          <div className="prose">
            <Render blocks={guide.blocks} />
          </div>

          <div className="guide-after">
            <span className="eyebrow">Run the checks this is about</span>
            <div className="guide-after__links">
              {related.map((check) => (
                <Link key={check.kind} href={`/check/${check.kind}/`} className="guide-link">
                  <span className="guide-link__name">{check.anchor}</span>
                  <span className="guide-link__blurb">{check.blurb}</span>
                </Link>
              ))}
              <Link href="/site-audit/" className="guide-link guide-link--primary">
                <span className="guide-link__name">All of them, on one page →</span>
                <span className="guide-link__blurb">
                  The free check runs every rule on a single URL.
                </span>
              </Link>
            </div>
          </div>

          <p className="vs-more">
            More:{' '}
            {others.map((item, index) => (
              <span key={item.slug}>
                {index > 0 && ' · '}
                <Link href={`/guides/${item.slug}/`}>{item.title}</Link>
              </span>
            ))}
            .
          </p>
        </div>
      </article>
    </>
  );
}