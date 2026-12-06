import Link from 'next/link';
import type { Metadata } from 'next';
import { JsonFormatter } from '@/components/JsonFormatter';

export const metadata: Metadata = {
  title: 'JSON Formatter & Validator',
  description:
    'Format, minify and validate JSON with the exact error line and column. Runs entirely in your browser — no upload, no signup, no ads.',
  alternates: { canonical: '/tools/json-formatter/' },
  openGraph: {
    title: 'JSON Formatter & Validator — Free & Offline',
    description:
      'Format and validate JSON in your browser with precise error positions. Nothing is uploaded.',
  },
};

const steps = [
  'Paste or type JSON into the left pane.',
  'Pick 2 or 4 spaces — output re-renders as you type.',
  'Copy the result, or hit Minify to collapse it back to one line.',
];

export default function JsonFormatterPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Data &amp; config</span>
          <h1 className="page-head__title">JSON Formatter &amp; Validator</h1>
          <p className="page-head__sub">
            Format, minify and validate JSON, and when it breaks, get the exact line and column
            instead of a shrug. Everything happens in your tab — the payload never touches a
            server.
          </p>
        </div>
      </section>

      <section className="tool-shell">
        <div className="container">
          <JsonFormatter />

          <div className="prose" style={{ paddingBottom: 0 }}>
            <h2>How it works</h2>
            <ul>
              {steps.map((step) => (
                <li key={step}>
                  <span>{step}</span>
                </li>
              ))}
            </ul>

            <h2>Why not just use the browser console?</h2>
            <p>
              You can — if you enjoy retyping <code>JSON.stringify(JSON.parse(x), null, 2)</code>{' '}
              every time, with no line number when it throws. This page keeps the editor, the
              error position and the output in one place, and stays out of your clipboard
              history.
            </p>

            <h2>Limits</h2>
            <ul>
              <li>No size cap beyond what your browser can hold in memory — a few MB is comfortable.</li>
              <li>Comments and trailing commas are not accepted; that is JSON, not JSON5.</li>
              <li>Nothing is saved. Close the tab and the input is gone, by design.</li>
            </ul>

            <h2>Next</h2>
            <p>
              Converting to YAML or XML is on the roadmap —{' '}
              <Link href="/tools/">see what else is in build</Link>. Need a batch version that
              reads a folder of files? That is a{' '}
              <Link href="/pricing/">Pro feature</Link>.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}