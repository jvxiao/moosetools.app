'use client';

import { useMemo, useState } from 'react';
import { checkJson } from '@/lib/jsonlint';

const SAMPLE = `{"name":"moosetools","version":"0.1.0","tools":["json","webhook","svg"],"pro":{"price":4.99,"currency":"USD"},"beta":true}`;

export function JsonFormatter() {
  const [input, setInput] = useState('');
  const [indent, setIndent] = useState(2);
  const [copied, setCopied] = useState(false);

  const checked = useMemo(() => (input.trim() ? checkJson(input) : null), [input]);

  const output = useMemo(() => {
    if (!checked?.ok) return '';
    try {
      return JSON.stringify(JSON.parse(input), null, indent);
    } catch {
      return '';
    }
  }, [checked, input, indent]);

  const stats = useMemo(() => {
    if (!output) return null;
    return {
      lines: output.split('\n').length,
      bytes: new TextEncoder().encode(output).length,
      inputBytes: new TextEncoder().encode(input).length,
    };
  }, [output, input]);

  async function copy() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  function minify() {
    if (!checked?.ok) return;
    setInput(JSON.stringify(JSON.parse(input)));
  }

  return (
    <div>
      <div className="tool-toolbar">
        <button
          type="button"
          className={`btn btn--ghost btn--sm${indent === 2 ? ' btn--active' : ''}`}
          onClick={() => setIndent(2)}
        >
          2 spaces
        </button>
        <button
          type="button"
          className={`btn btn--ghost btn--sm${indent === 4 ? ' btn--active' : ''}`}
          onClick={() => setIndent(4)}
        >
          4 spaces
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={minify}>
          Minify
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => setInput(SAMPLE)}
        >
          Load sample
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            setInput('');
            setCopied(false);
          }}
        >
          Clear
        </button>

        <div className="tool-toolbar__spacer" />

        {checked ? (
          checked.ok ? (
            <span className="tool-status tool-status--ok">✓ Valid JSON</span>
          ) : (
            <span className="tool-status tool-status--err">
              ✕ Invalid JSON · line {checked.line}, column {checked.column}
            </span>
          )
        ) : (
          <span className="tool-status" style={{ color: 'var(--dim)' }}>
            waiting for input
          </span>
        )}
      </div>

      <div className="tool-columns">
        <div className="tool-pane">
          <div className="tool-pane__head">
            <span>Input</span>
            <span>indent {indent}</span>
          </div>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={'{\n  "paste": "your JSON here"\n}'}
            spellCheck={false}
            aria-label="JSON input"
          />
        </div>

        <div className="tool-pane">
          <div className="tool-pane__head">
            <span>Formatted output</span>
            <button type="button" onClick={copy} className="btn btn--ghost btn--sm" disabled={!output}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <textarea
            value={output}
            readOnly
            placeholder="Formatted JSON appears here."
            spellCheck={false}
            aria-label="Formatted JSON output"
          />
        </div>
      </div>

      {checked && !checked.ok ? (
        <div className="tool-error">
          <strong>
            {checked.message} — line {checked.line}, column {checked.column}
          </strong>
        </div>
      ) : null}

      {stats ? (
        <p className="tool-hint">
          {stats.lines} lines · {stats.bytes} bytes out · {stats.inputBytes} bytes in. Parsed in
          your browser tab — the payload never leaves this page.
        </p>
      ) : (
        <p className="tool-hint">
          Paste JSON on the left. It is validated locally, so nothing is uploaded, logged or
          stored.
        </p>
      )}
    </div>
  );
}