'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { Feedback } from '@/lib/grading';
import type { PublicItem } from '@/lib/content/schema';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FeedbackPanel } from './feedback-panel';
import { FillInput } from './fill-input';
import { HotspotInput } from './hotspot-input';
import { OrderingInput } from './ordering-input';

export type AttemptContext = 'placement' | 'drill' | 'checkpoint' | 'review' | 'inline' | 'forge';

export interface AttemptOutcome {
  itemId: string;
  correct: boolean;
}

const PRIORITY_LABEL: Record<string, string> = {
  cost: 'Decided by: cost',
  latency: 'Decided by: latency',
  rpo: 'Decided by: RPO',
  rto: 'Decided by: RTO',
  'blast-radius': 'Decided by: blast radius',
  'operational-effort': 'Decided by: operational effort',
};

interface ItemCardProps {
  item: PublicItem;
  context: AttemptContext;
  sessionId?: string;
  /** Quiz mode defers feedback to the end of the session (§F3). */
  deferFeedback?: boolean;
  onAnswered?: (outcome: AttemptOutcome) => void;
  index?: number;
  total?: number;
  /** Whether this deployment has an AI layer at all (§F7). */
  aiAvailable?: boolean;
}

export function ItemCard({
  item,
  context,
  sessionId,
  deferFeedback = false,
  onAnswered,
  index,
  total,
  aiAvailable = false,
}: ItemCardProps) {
  const isMulti = item.type === 'multi';
  const isOrdering = item.type === 'ordering';
  const isHotspot = item.type === 'hotspot';
  const isFill = item.type === 'fill';

  const [selected, setSelected] = useState<string[]>([]);
  const [order, setOrder] = useState<string[]>(() => (item.steps ?? []).map((s) => s.id));
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'checking' | 'answered'>('idle');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef<number>(Date.now());

  useEffect(() => {
    setSelected([]);
    setOrder((item.steps ?? []).map((s) => s.id));
    setText('');
    setState('idle');
    setFeedback(null);
    setError(null);
    startedAt.current = Date.now();
  }, [item.id, item.steps]);

  const hasAnswer = isOrdering
    ? order.length > 0
    : isFill
      ? text.trim().length > 0
      : selected.length > 0;
  const canSubmit = hasAnswer && state === 'idle';

  function toggle(optionId: string) {
    if (state !== 'idle') return;
    setSelected((current) => {
      if (!isMulti) return [optionId];
      return current.includes(optionId)
        ? current.filter((id) => id !== optionId)
        : [...current, optionId];
    });
  }

  function buildResponse(): Record<string, unknown> {
    if (isOrdering) return { order };
    if (isFill) return { text };
    if (isMulti) return { choices: selected };
    return { choice: selected[0] };
  }

  async function submit() {
    if (!canSubmit) return;
    // AD5 — optimistic UI, authoritative server. We show "checking" instantly
    // and take whatever the server says, silently, as the truth.
    setState('checking');
    setError(null);
    try {
      const res = await fetch('/api/attempts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          itemId: item.id,
          context,
          sessionId,
          usedHint: false,
          timeMs: Date.now() - startedAt.current,
          response: buildResponse(),
        }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? 'Could not grade that answer.');
      }
      const payload = (await res.json()) as { correct: boolean; feedback: Feedback };
      setFeedback(payload.feedback);
      setState('answered');
      onAnswered?.({ itemId: item.id, correct: payload.correct });
    } catch (cause) {
      setState('idle');
      setError(cause instanceof Error ? cause.message : 'Something went wrong.');
    }
  }

  const answeredIds = useMemo(() => new Set(feedback?.correctIds ?? []), [feedback]);
  const showFeedback = state === 'answered' && feedback && !deferFeedback;

  return (
    <article className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-0)] p-4 sm:p-6">
      <header className="mb-4 flex flex-wrap items-center gap-2">
        {typeof index === 'number' && typeof total === 'number' ? (
          <span className="cf-mono text-xs text-[var(--text-subtle)]">
            {index + 1} / {total}
          </span>
        ) : null}
        <Badge tone="accent">{item.type}</Badge>
        <Badge>{item.difficulty}</Badge>
        {item.priority ? <Badge tone="hint">{PRIORITY_LABEL[item.priority] ?? item.priority}</Badge> : null}
      </header>

      <p className="mb-5 max-w-[68ch] text-[0.95rem] leading-relaxed">{item.stem}</p>

      {isOrdering ? (
        <OrderingInput
          steps={item.steps ?? []}
          order={order}
          disabled={state !== 'idle'}
          onChange={setOrder}
        />
      ) : null}

      {isFill ? (
        <FillInput
          value={text}
          placeholder={item.placeholder}
          unit={item.unit}
          disabled={state !== 'idle'}
          onChange={setText}
          onSubmit={submit}
        />
      ) : null}

      {isHotspot && item.diagram ? (
        <HotspotInput
          diagramId={item.diagram}
          regions={item.regions ?? []}
          selected={selected[0] ?? null}
          disabled={state !== 'idle'}
          onSelect={(id) => setSelected([id])}
        />
      ) : null}

      <div
        role={isMulti ? 'group' : 'radiogroup'}
        aria-label="Answer options"
        className={cn('flex flex-col gap-2', (isOrdering || isFill || isHotspot) && 'hidden')}
      >
        {(item.options ?? []).map((option, position) => {
          const isSelected = selected.includes(option.id);
          const revealedCorrect = state === 'answered' && !deferFeedback && answeredIds.has(option.id);
          const revealedWrong =
            state === 'answered' && !deferFeedback && isSelected && !answeredIds.has(option.id);
          return (
            <button
              key={option.id}
              type="button"
              role={isMulti ? 'checkbox' : 'radio'}
              aria-checked={isSelected}
              disabled={state !== 'idle'}
              onClick={() => toggle(option.id)}
              className={cn(
                'flex min-h-[44px] items-start gap-3 rounded-[8px] border px-3.5 py-3 text-left text-sm transition-colors duration-150 sm:px-4',
                state === 'idle' && !isSelected && 'border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--surface-1)]',
                state === 'idle' && isSelected && 'border-[var(--accent)] bg-[var(--accent-soft)]',
                state !== 'idle' && isSelected && !revealedWrong && !revealedCorrect && 'border-[var(--accent)] bg-[var(--accent-soft)]',
                revealedCorrect && 'border-[var(--correct)] bg-[var(--correct-soft)]',
                revealedWrong && 'border-[var(--incorrect)] bg-[var(--incorrect-soft)]',
                state === 'answered' && !isSelected && !revealedCorrect && 'opacity-55',
              )}
            >
              <span className="cf-mono mt-px shrink-0 text-xs text-[var(--text-subtle)]">{position + 1})</span>
              <span className="flex-1 leading-relaxed">{option.text}</span>
            </button>
          );
        })}
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-[var(--incorrect)]">
          {error}
        </p>
      ) : null}

      {state !== 'answered' ? (
        <div className="mt-5 flex items-center gap-3">
          <Button onClick={submit} disabled={!canSubmit}>
            {state === 'checking' ? (
              <>
                <Loader2 size={14} className="animate-spin" aria-hidden />
                Checking…
              </>
            ) : (
              'Submit answer'
            )}
          </Button>
          {isMulti ? (
            <span className="text-xs text-[var(--text-subtle)]">
              {selected.length} selected — the stem says how many to pick
            </span>
          ) : null}
          {isOrdering ? (
            <span className="text-xs text-[var(--text-subtle)]">
              Use the arrows to reorder — the sequence above is what gets graded
            </span>
          ) : null}
        </div>
      ) : null}

      {showFeedback ? (
        <FeedbackPanel
          feedback={feedback}
          displayOrder={(item.options ?? []).map((o) => o.id)}
          itemId={item.id}
          aiAvailable={aiAvailable}
        />
      ) : null}

      {state === 'answered' && deferFeedback ? (
        <p className="mt-5 text-sm text-[var(--text-muted)]" aria-live="polite">
          Answer recorded. Explanations appear at the end of this session.
        </p>
      ) : null}
    </article>
  );
}
