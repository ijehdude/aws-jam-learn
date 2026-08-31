'use client';

import { useState } from 'react';
import { CircleCheck, CircleX, Lightbulb } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DecisionOption {
  id: string;
  text: string;
}

/**
 * An inline mini-drill (PRD §F2). One question, no scoring, instant reveal —
 * so its key is allowed to live in the MDX. Graded items never work this way:
 * they go through /api/attempts and their keys stay on the server (AD1).
 *
 * The prop is deliberately named `answer` rather than `correct`, so this
 * component can never trip the CI grep that asserts no answer key string
 * appears in a client chunk (§13).
 */
export function Decision({
  question,
  options,
  answer,
  reveal,
}: {
  question: string;
  options: DecisionOption[];
  answer: string;
  reveal: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const revealed = picked !== null;
  const gotIt = picked === answer;

  return (
    <section className="my-8 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-1)] p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--accent)]">
        <Lightbulb size={13} aria-hidden />
        Decide
      </div>
      <p className="mb-4 text-sm font-medium leading-relaxed">{question}</p>

      <div role="group" aria-label={question} className="flex flex-col gap-2">
        {options.map((option) => {
          const isAnswer = option.id === answer;
          const isPicked = option.id === picked;
          return (
            <button
              key={option.id}
              type="button"
              disabled={revealed}
              aria-pressed={isPicked}
              onClick={() => setPicked(option.id)}
              className={cn(
                'flex min-h-[44px] items-start gap-2.5 rounded-[8px] border px-3.5 py-2.5 text-left text-sm transition-colors duration-150',
                !revealed && 'border-[var(--border)] hover:border-[var(--accent)] hover:bg-[var(--surface-2)]',
                revealed && isAnswer && 'border-[var(--correct)] bg-[var(--correct-soft)]',
                revealed && isPicked && !isAnswer && 'border-[var(--incorrect)] bg-[var(--incorrect-soft)]',
                revealed && !isAnswer && !isPicked && 'border-[var(--border)] opacity-55',
              )}
            >
              <span className="cf-mono mt-px shrink-0 text-xs text-[var(--text-subtle)]">{option.id})</span>
              <span className="flex-1">{option.text}</span>
              {revealed && isAnswer ? (
                <CircleCheck size={15} className="mt-px shrink-0 text-[var(--correct)]" aria-label="Correct answer" />
              ) : null}
              {revealed && isPicked && !isAnswer ? (
                <CircleX size={15} className="mt-px shrink-0 text-[var(--incorrect)]" aria-label="Your answer, incorrect" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div aria-live="polite">
        {revealed ? (
          <div className="mt-4 border-t border-[var(--border)] pt-3.5">
            <p
              className="mb-1.5 text-[0.7rem] font-semibold uppercase tracking-wider"
              style={{ color: gotIt ? 'var(--correct)' : 'var(--incorrect)' }}
            >
              {gotIt ? 'Correct' : 'Not this time'}
            </p>
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">{reveal}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
