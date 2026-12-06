import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container">
      <div className="not-found">
        <p className="not-found__code">404 · NOT FOUND</p>
        <h1 className="not-found__title">This tool hasn&apos;t shipped yet</h1>
        <p className="not-found__sub">
          The link is dead, the tool was renamed, or it is still on the roadmap.
        </p>
        <div className="not-found__actions">
          <Link href="/tools/" className="btn btn--primary">
            Browse live tools
          </Link>
          <Link href="/" className="btn btn--ghost">
            Back home
          </Link>
        </div>
      </div>
    </div>
  );
}