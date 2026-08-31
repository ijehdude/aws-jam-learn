'use client';

import { useId, useState } from 'react';
import { Lightbulb, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HINT_MULTIPLIER, MAX_HINT_LEVEL, nextRung, type HintLevel } from '@/lib/forge';
import type { PublicChallengeTask } from '@/lib/content/schema';

/**
 * One decision in a run. Hint text arrives from the server a level at a time,
 * so nothing unbought is present in the page (§F5, §12), and the cost of the
 * next rung is stated before it is bought — a penalty the learner did not
 * agree to is a bug.
 */
export function TaskCard({
  task,
  index,
  total,
  challengeId,
  choiceId,
  hintLevel,
  hints,
  onChoose,
  onHint,
  disabled,
}: {
  task: PublicChallengeTask;
  index: number;
  total: number;
  challengeId: string;
  choiceId: string | null;
  hintLevel: number;
  hints: string[];
  onChoose: (choiceId: string) => void;
  onHint: (level: number, text: string) => void;
  disabled: boolean;
}) {
  const groupId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextLevel = nextRung(hintLevel as HintLevel, task.hintCount);
  const nextCost = nextLevel === null ? 0 : Math.round((1 - HINT_MULTIPLIER[nextLevel]) * 100);

  async function buyHint() {
    if (nextLevel === null) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/forge/${challengeId}/hint`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ taskId: task.id, level: nextLevel }),
      });
      const body = await response.json();
      if (!response.ok) {
        setError(typeof body.error === 'string' ? body.error : 'Could not load that hint.');
        return;
      }
      onHint(nextLevel, body.text as string);
    } catch {
      setError('Could not reach the server for that hint.');
    } finally {
      setPending(false);
    }
  }

  return (
    <article className="rounded-[10px] border border-[var(--border)] p-5 sm:p-6">
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
          Decision {index + 1} of {total}
        </h2>
        <span className="text-[0.7rem] text-[var(--text-subtle)]">{task.points} points</span>
      </header>

      <p className="mb-4 leading-relaxed">{task.prompt}</p>

      {task.artifact ? (
        <figure className="mb-5">
          <figcaption className="mb-1.5 text-[0.7rem] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
            {task.artifact.label}
          </figcaption>
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-inset)]">
            <pre
              tabIndex={0}
              aria-label={task.artifact.label}
              className="cf-scroll-x p-4 text-[0.78rem] leading-relaxed"
            >
              <code>{task.artifact.content}</code>
            </pre>
          </div>
        </figure>
      ) : null}

      <fieldset disabled={disabled}>
        <legend className="sr-only">{task.prompt}</legend>
        <div role="radiogroup" aria-labelledby={groupId} className="space-y-2">
          <span id={groupId} className="sr-only">
            Options for decision {index + 1}
          </span>
          {task.options.map((option, position) => {
            const selected = choiceId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChoose(option.id)}
                className={`flex w-full items-start gap-3 rounded-[8px] border p-3.5 text-left text-[0.9rem] leading-relaxed transition-colors duration-150 sm:p-4 ${
                  selected
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[0.65rem] font-medium ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'border-[var(--border-strong)] text-[var(--text-subtle)]'
                  }`}
                >
                  {position + 1}
                </span>
                {option.text}
              </button>
            );
          })}
        </div>
      </fieldset>

      {hints.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {hints.map((hint, index) => (
            <li
              key={hint}
              className="rounded-[8px] border border-[var(--hint)]/30 bg-[var(--hint-soft)] px-4 py-3 text-[0.85rem] leading-relaxed"
            >
              <span className="mr-1.5 font-medium text-[var(--hint)]">
                {/* The last one bought is the solution when the ladder is spent. */}
                {hintLevel === MAX_HINT_LEVEL && index === hints.length - 1
                  ? 'Solution:'
                  : `Hint ${index + 1}:`}
              </span>
              {hint}
            </li>
          ))}
        </ul>
      ) : null}

      {nextLevel !== null && !disabled ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={buyHint} disabled={pending}>
            {pending ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Lightbulb size={13} aria-hidden />}
            {nextLevel === MAX_HINT_LEVEL ? 'Reveal the answer' : `Hint ${nextLevel}`}
          </Button>
          <span className="text-[0.75rem] text-[var(--text-subtle)]">
            {nextCost === 100
              ? 'Scores nothing, and still explains the reasoning.'
              : `Costs ${nextCost}% of this decision.`}
          </span>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-3 text-[0.8rem] text-[var(--incorrect)]">
          {error}
        </p>
      ) : null}
    </article>
  );
}
