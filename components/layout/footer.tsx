/**
 * Required on every page (PRD §1, legal/branding constraint).
 * Do not remove, shorten, or move this below a fold.
 */
export const DISCLAIMER =
  'CloudForge is an independent study tool. Not affiliated with, endorsed by, or sponsored by Amazon Web Services, Inc. AWS and AWS Jam are trademarks of Amazon.com, Inc. or its affiliates.';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--border)] bg-[var(--surface-1)]">
      <div className="mx-auto max-w-6xl px-5 py-6">
        <p className="max-w-[80ch] text-xs leading-relaxed text-[var(--text-subtle)]">{DISCLAIMER}</p>
      </div>
    </footer>
  );
}
