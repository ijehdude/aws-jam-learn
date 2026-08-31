'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function Snippet({
  lang,
  filename,
  code,
}: {
  lang: 'yaml' | 'json' | 'bash' | 'text';
  filename?: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard permission denied — the code is selectable either way.
    }
  }

  return (
    <div className="my-6 overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--surface-inset)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5">
        <span className="cf-mono text-[0.7rem] text-[var(--text-subtle)]">{filename ?? lang}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-[0.7rem] text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--surface-1)] hover:text-[var(--accent)]"
        >
          {copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <span aria-live="polite" className="sr-only">
          {copied ? 'Snippet copied to clipboard' : ''}
        </span>
      </div>
      <pre tabIndex={0} aria-label={`${filename ?? lang} code snippet`} className="cf-scroll-x p-4 text-[0.78rem] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}
