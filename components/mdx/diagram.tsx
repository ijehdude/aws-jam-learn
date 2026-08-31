import { getDiagram } from '@/content/diagrams';

/**
 * `<Diagram id="vpc-anatomy" highlight="step-2" />`
 *
 * Diagrams are a content type, not decoration (PRD §7): theme-aware CSS
 * variables, a viewBox that survives 360px, and a prose text alternative that
 * is never optional.
 */
export function Diagram({ id, highlight }: { id: string; highlight?: string }) {
  const def = getDiagram(id);
  if (!def) {
    // The content lint fails the build before this can ship, but a missing
    // diagram must not take a whole lesson down in development.
    return (
      <div
        role="alert"
        className="my-6 rounded-[8px] border border-[var(--incorrect)] bg-[var(--incorrect-soft)] p-4 text-sm text-[var(--incorrect)]"
      >
        Unknown diagram <code>{id}</code> — not registered in content/diagrams/index.ts.
      </div>
    );
  }

  const { Component } = def;
  const step = highlight ? def.steps.find((s) => s.id === highlight) : undefined;

  return (
    <figure className="my-7 -mx-1">
      {/* Focusable so a keyboard user can scroll a wide diagram (WCAG 2.1.1). */}
      <div
        tabIndex={0}
        role="group"
        aria-label={`${def.title} — scrollable diagram`}
        className="cf-scroll-x rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] p-4"
      >
        <Component highlight={highlight} />
      </div>
      <figcaption className="mt-2 flex flex-wrap items-baseline gap-x-2 text-xs text-[var(--text-subtle)]">
        <span className="font-medium text-[var(--text-muted)]">{def.title}</span>
        {step ? <span>· highlighting {step.label}</span> : null}
      </figcaption>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-xs text-[var(--text-subtle)] hover:text-[var(--accent)]">
          Text alternative
        </summary>
        <p className="mt-2 leading-relaxed text-[var(--text-muted)]">{def.textAlternative}</p>
      </details>
    </figure>
  );
}
