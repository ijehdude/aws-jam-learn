'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Compass, Loader2, SkipForward } from 'lucide-react';
import type { PublicItem } from '@/lib/content/schema';
import { band } from '@/lib/mastery';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Recommendation {
  order: string[];
  startAt: string | null;
  strengths: string[];
  gaps: string[];
  summary: string;
}

interface ModuleTitle {
  slug: string;
  number: number;
  title: string;
}

type Answered = { itemId: string; response: Record<string, unknown> };

/**
 * The placement diagnostic (§F1).
 *
 * The client only ever holds the *responses*; the server regrades all of them
 * on every step and owns the scoring, so a tampered payload cannot invent a
 * placement. Skippable, re-runnable, and it never locks anything.
 */
export function PlacementRunner({ modules }: { modules: ModuleTitle[] }) {
  const titles = new Map(modules.map((m) => [m.slug, m]));

  const [responses, setResponses] = useState<Answered[]>([]);
  const [item, setItem] = useState<PublicItem | null>(null);
  const [asked, setAsked] = useState(0);
  const [total, setTotal] = useState(20);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<{ recommendation: Recommendation; scores: Record<string, number> } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const step = useCallback(async (payload: Answered[], finish: boolean) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/placement', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ responses: payload, finish }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'The diagnostic could not load.');
      }
      const data = await res.json();
      setAsked(data.asked ?? 0);
      setTotal(data.total ?? 20);
      if (data.complete) {
        setResult({ recommendation: data.recommendation, scores: data.scores });
        setItem(null);
      } else {
        setItem(data.item);
        setSelected([]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void step([], false);
  }, [step]);

  function answer() {
    if (!item || selected.length === 0) return;
    const response =
      item.type === 'multi' ? { choices: selected } : { choice: selected[0] as string };
    const next = [...responses, { itemId: item.id, response }];
    setResponses(next);
    void step(next, false);
  }

  /* ── the result screen ── */
  if (result) {
    const { recommendation, scores } = result;
    const ordered = recommendation.order
      .map((slug) => ({ module: titles.get(slug), score: scores[slug] ?? 50 }))
      .filter((row): row is { module: ModuleTitle; score: number } => row.module !== undefined);

    return (
      <div className="space-y-6">
        <section className="rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] p-6">
          <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--accent)]">
            <Compass size={13} aria-hidden />
            Where to start
          </p>
          <p className="mt-3 text-lg leading-relaxed">{recommendation.summary}</p>
          {recommendation.startAt ? (
            <Button asChild className="mt-5">
              <Link href={`/learn/${recommendation.startAt}`}>
                Open {titles.get(recommendation.startAt)?.title ?? recommendation.startAt}
                <ArrowRight size={14} aria-hidden />
              </Link>
            </Button>
          ) : null}
        </section>

        <section>
          <h2 className="mb-1 text-sm font-semibold">Recommended for you</h2>
          <p className="mb-4 text-xs text-[var(--text-muted)]">
            An ordering, not a gate — every module is open right now, whatever this says.
          </p>
          <ol className="space-y-2">
            {ordered.map(({ module, score }) => (
              <li key={module.slug}>
                <Link
                  href={`/learn/${module.slug}`}
                  className="flex items-center gap-3 rounded-[8px] border border-[var(--border)] px-4 py-3 transition-colors duration-150 hover:border-[var(--accent)]"
                >
                  <span className="cf-mono text-xs text-[var(--text-subtle)]">
                    {String(module.number).padStart(2, '0')}
                  </span>
                  <span className="flex-1 text-sm font-medium">{module.title}</span>
                  <span
                    className="text-xs"
                    style={{ color: score >= 65 ? 'var(--correct)' : score >= 40 ? 'var(--hint)' : 'var(--incorrect)' }}
                    title={`${Math.round(score)} / 100`}
                  >
                    {band(score)}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <p className="text-xs text-[var(--text-subtle)]">
          Re-run this any time from settings. It replaces your starting estimates, not your earned
          progress.
        </p>
      </div>
    );
  }

  /* ── the run ── */
  return (
    <div className="space-y-5">
      <div
        className="h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]"
        role="progressbar"
        aria-valuenow={asked}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label="Diagnostic progress"
      >
        <div
          className="h-full bg-[var(--accent)] transition-[width] duration-200 ease-out"
          style={{ width: `${(asked / total) * 100}%` }}
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-[8px] border border-[var(--incorrect)] bg-[var(--incorrect-soft)] px-4 py-3 text-sm text-[var(--incorrect)]">
          {error}
        </p>
      ) : null}

      {loading && !item ? (
        <p className="flex items-center gap-2 py-12 text-sm text-[var(--text-muted)]">
          <Loader2 size={15} className="animate-spin" aria-hidden />
          Loading the diagnostic…
        </p>
      ) : null}

      {item ? (
        <article className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-0)] p-4 sm:p-6">
          <p className="mb-4 cf-mono text-xs text-[var(--text-subtle)]">
            {asked + 1} / {total}
          </p>
          <p className="mb-5 max-w-[68ch] text-[0.95rem] leading-relaxed">{item.stem}</p>

          <div role={item.type === 'multi' ? 'group' : 'radiogroup'} aria-label="Answer options" className="flex flex-col gap-2">
            {(item.options ?? []).map((option, position) => {
              const isSelected = selected.includes(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  role={item.type === 'multi' ? 'checkbox' : 'radio'}
                  aria-checked={isSelected}
                  disabled={loading}
                  onClick={() =>
                    setSelected((current) =>
                      item.type === 'multi'
                        ? current.includes(option.id)
                          ? current.filter((id) => id !== option.id)
                          : [...current, option.id]
                        : [option.id],
                    )
                  }
                  className={cn(
                    'flex min-h-[44px] items-start gap-3 rounded-[8px] border px-3.5 py-3 text-left text-sm transition-colors duration-150 sm:px-4',
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--surface-1)]',
                  )}
                >
                  <span className="cf-mono mt-px shrink-0 text-xs text-[var(--text-subtle)]">{position + 1})</span>
                  <span className="flex-1 leading-relaxed">{option.text}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button onClick={answer} disabled={selected.length === 0 || loading}>
              {loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden />
                  Working…
                </>
              ) : (
                'Next'
              )}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void step(responses, true)} disabled={loading}>
              <SkipForward size={13} aria-hidden />
              Finish early
            </Button>
          </div>

          <p className="mt-4 text-xs text-[var(--text-subtle)]">
            No feedback during the diagnostic — it is measuring, not teaching. The explanations are
            waiting in the drills.
          </p>
        </article>
      ) : null}
    </div>
  );
}
