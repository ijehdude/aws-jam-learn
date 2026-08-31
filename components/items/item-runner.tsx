'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { PublicItem } from '@/lib/content/schema';
import { Button } from '@/components/ui/button';
import { ItemCard, type AttemptContext, type AttemptOutcome } from './item-card';

/**
 * Runs an ordered set of items — a drill, a checkpoint, or a review session.
 * Assessment gets a focused layout: the left rail is hidden by the page, and
 * nothing here competes with the question.
 */
export function ItemRunner({
  items,
  context,
  title,
  passScore,
  deferFeedback = false,
  aiAvailable = false,
}: {
  items: PublicItem[];
  context: AttemptContext;
  title: string;
  passScore?: number;
  deferFeedback?: boolean;
  aiAvailable?: boolean;
}) {
  const sessionId = useMemo(() => crypto.randomUUID(), []);
  const [cursor, setCursor] = useState(0);
  const [outcomes, setOutcomes] = useState<AttemptOutcome[]>([]);
  const [answeredCurrent, setAnsweredCurrent] = useState(false);

  const current = items[cursor];
  const finished = cursor >= items.length;
  const correctCount = outcomes.filter((o) => o.correct).length;
  const scorePct = outcomes.length > 0 ? Math.round((correctCount / items.length) * 100) : 0;

  function handleAnswered(outcome: AttemptOutcome) {
    setOutcomes((current) => [...current, outcome]);
    setAnsweredCurrent(true);
  }

  function advance() {
    setAnsweredCurrent(false);
    setCursor((c) => c + 1);
  }

  function restart() {
    setOutcomes([]);
    setAnsweredCurrent(false);
    setCursor(0);
  }

  if (finished) {
    const passed = passScore === undefined || scorePct >= passScore;
    return (
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] p-8 text-center">
        <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
          {title} complete
        </p>
        <p className="mt-3 cf-mono text-4xl font-semibold">{scorePct}%</p>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {correctCount} of {items.length} correct
          {passScore !== undefined ? ` · pass mark ${passScore}%` : ''}
        </p>
        {passScore !== undefined ? (
          <p
            className="mt-4 text-sm font-medium"
            style={{ color: passed ? 'var(--correct)' : 'var(--hint)' }}
          >
            {passed
              ? 'Passed. Anything you missed is already in your review queue.'
              : 'Not yet. Everything you missed is in your review queue — come back after a pass through the lessons.'}
          </p>
        ) : (
          <p className="mt-4 text-sm text-[var(--text-muted)]">
            Everything you missed is in your review queue.
          </p>
        )}
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="outline" onClick={restart}>
            <RotateCcw size={14} aria-hidden />
            Run it again
          </Button>
        </div>
      </section>
    );
  }

  if (!current) return null;

  return (
    <div className="space-y-5">
      <div
        className="h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]"
        role="progressbar"
        aria-valuenow={cursor}
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-label={`${title} progress`}
      >
        <div
          className="h-full bg-[var(--accent)] transition-[width] duration-200 ease-out"
          style={{ width: `${(cursor / items.length) * 100}%` }}
        />
      </div>

      <ItemCard
        key={current.id}
        item={current}
        context={context}
        sessionId={sessionId}
        deferFeedback={deferFeedback}
        aiAvailable={aiAvailable}
        onAnswered={handleAnswered}
        index={cursor}
        total={items.length}
      />

      {answeredCurrent ? (
        <div className="flex justify-end">
          <Button onClick={advance}>
            {cursor === items.length - 1 ? 'See results' : 'Next question'}
            <ArrowRight size={14} aria-hidden />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
