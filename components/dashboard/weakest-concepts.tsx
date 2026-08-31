import Link from 'next/link';
import { TrendingDown } from 'lucide-react';
import type { ConceptMiss } from '@/lib/progress';

export interface ConceptLink {
  concept: string;
  label: string;
  /** The lesson section that teaches it, e.g. /learn/networking-1/vpc-anatomy#secondary-cidrs */
  href: string | null;
}

/**
 * Top five concept tags by miss rate (§F8.5), each linking to the lesson that
 * teaches it. Rate is shown alongside the raw counts, because "60% missed"
 * over five attempts and over fifty are very different claims.
 */
export function WeakestConcepts({
  concepts,
  links,
}: {
  concepts: ConceptMiss[];
  links: Map<string, ConceptLink>;
}) {
  return (
    <section className="cf-card p-5" aria-labelledby="weakest-heading">
      <h2 id="weakest-heading" className="flex items-center gap-2 text-sm font-semibold">
        <TrendingDown size={14} className="text-[var(--hint)]" aria-hidden />
        Weakest concepts
      </h2>

      {concepts.length === 0 ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
          Nothing stands out yet. A concept appears here once you have answered it at least three
          times and missed some — before that, a miss rate is noise rather than a signal.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {concepts.map((entry) => {
            const link = links.get(entry.concept);
            const label = link?.label ?? entry.concept;
            const pct = Math.round(entry.missRate * 100);
            return (
              <li key={entry.concept}>
                {link?.href ? (
                  <Link
                    href={link.href}
                    className="flex items-center gap-3 rounded-[6px] px-2 py-1.5 transition-colors duration-150 hover:bg-[var(--surface-2)]"
                  >
                    <ConceptRow label={label} pct={pct} misses={entry.misses} attempts={entry.attempts} />
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 px-2 py-1.5">
                    <ConceptRow label={label} pct={pct} misses={entry.misses} attempts={entry.attempts} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ConceptRow({
  label,
  pct,
  misses,
  attempts,
}: {
  label: string;
  pct: number;
  misses: number;
  attempts: number;
}) {
  return (
    <>
      <span className="flex-1 text-[0.82rem] font-medium">{label}</span>
      <span className="w-16 shrink-0">
        <span
          className="block h-1 rounded-full bg-[var(--surface-2)]"
          role="meter"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${label} miss rate`}
        >
          <span className="block h-1 rounded-full bg-[var(--hint)]" style={{ width: `${pct}%` }} />
        </span>
      </span>
      <span className="w-20 shrink-0 text-right text-[0.7rem] text-[var(--text-subtle)]">
        {misses}/{attempts} missed
      </span>
    </>
  );
}
