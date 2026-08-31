'use client';

import { ArrowRightLeft, CircleCheck, CircleX, ExternalLink, Minus } from 'lucide-react';
import type { Feedback } from '@/lib/grading';
import { cn } from '@/lib/utils';
import { ExplainDifferently } from '@/components/ai/explain-differently';

/**
 * The three-block feedback contract (PRD §F3):
 *   1. Why this is right
 *   2. Why each distractor loses
 *   3. When the distractor would have won  ← the constraint-flip
 *
 * Never renders a bare "Correct!". Feedback appears below the question, never
 * in a modal, so the learner can re-read the stem while reading the reasoning.
 * Correct/incorrect always carries an icon and a text label — never colour alone.
 */
export function FeedbackPanel({
  feedback,
  displayOrder,
  itemId,
  aiAvailable = false,
}: {
  feedback: Feedback;
  /** Option ids in the order the learner actually saw them (they are shuffled). */
  displayOrder?: string[];
  itemId?: string;
  /** Only true when the deployment has an Anthropic key (§F7). */
  aiAvailable?: boolean;
}) {
  const chosen = feedback.options.filter((o) => o.correct);
  const distractors = feedback.options.filter((o) => !o.correct);

  /** Numbers an option the way it was numbered on screen. */
  function marker(id: string): string {
    const index = displayOrder?.indexOf(id) ?? -1;
    return index >= 0 ? `${index + 1})` : '';
  }

  return (
    <section
      aria-live="polite"
      className="mt-6 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-1)]"
    >
      <header
        className="flex items-center gap-2 rounded-t-[8px] border-b px-4 py-3 sm:px-5"
        style={{
          borderColor: feedback.correct ? 'var(--correct)' : 'var(--incorrect)',
          background: feedback.correct ? 'var(--correct-soft)' : 'var(--incorrect-soft)',
        }}
      >
        {feedback.correct ? (
          <CircleCheck size={16} style={{ color: 'var(--correct)' }} aria-hidden />
        ) : (
          <CircleX size={16} style={{ color: 'var(--incorrect)' }} aria-hidden />
        )}
        <span
          className="text-sm font-semibold"
          style={{ color: feedback.correct ? 'var(--correct)' : 'var(--incorrect)' }}
        >
          {feedback.correct ? 'Correct' : 'Not correct'}
        </span>
      </header>

      <div className="space-y-5 px-4 py-4 sm:px-5">
        {/* ── ordering: the correct sequence, with each step's reason ── */}
        {feedback.steps ? (
          <div>
            <h4 className="mb-2.5 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
              The correct sequence
            </h4>
            <ol className="space-y-2">
              {feedback.steps.map((step) => (
                <li
                  key={step.id}
                  className={cn(
                    'flex gap-3 rounded-[8px] border px-3.5 py-3',
                    step.inPlace
                      ? 'border-[var(--correct)] bg-[var(--correct-soft)]'
                      : 'border-[var(--incorrect)] bg-[var(--incorrect-soft)]',
                  )}
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-[var(--surface-1)] text-[0.7rem] font-medium">
                    {step.correctIndex + 1}
                  </span>
                  <div className="flex-1">
                    <p className="text-[0.85rem] font-medium">
                      {step.text}
                      {step.inPlace ? (
                        <span className="ml-2 text-[0.7rem] font-normal text-[var(--correct)]">
                          — you had this in place
                        </span>
                      ) : (
                        <span className="ml-2 text-[0.7rem] font-normal text-[var(--incorrect)]">
                          — you placed it {step.submittedIndex >= 0 ? `at ${step.submittedIndex + 1}` : 'nowhere'}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">{step.why}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-3 border-l-2 border-[var(--accent)] pl-3 text-sm leading-relaxed text-[var(--text-muted)]">
              {feedback.explanation}
            </p>
          </div>
        ) : null}

        {/* ── fill: what was typed, and the near-miss if the author named it ── */}
        {feedback.fill ? (
          <div>
            <h4 className="mb-2 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
              {feedback.correct ? 'Why this is right' : 'The answer'}
            </h4>
            <p className="mb-3 flex flex-wrap items-baseline gap-2 text-sm">
              <span className="text-[var(--text-muted)]">You answered</span>
              <code className="rounded bg-[var(--surface-2)] px-1.5 py-0.5">{feedback.fill.submitted || '—'}</code>
              {!feedback.correct ? (
                <>
                  <span className="text-[var(--text-muted)]">· accepted:</span>
                  {feedback.fill.accepted.map((value) => (
                    <code key={value} className="rounded bg-[var(--correct-soft)] px-1.5 py-0.5 text-[var(--correct)]">
                      {value}
                    </code>
                  ))}
                </>
              ) : null}
            </p>
            {feedback.fill.nearMiss ? (
              <div className="mb-3 rounded-[8px] border border-[var(--hint)] bg-[var(--hint-soft)] px-3.5 py-3">
                <p className="text-sm leading-relaxed">{feedback.fill.nearMiss.why}</p>
                {feedback.fill.nearMiss.constraintFlip ? (
                  <p className="mt-2 flex gap-2 text-[0.82rem] leading-relaxed">
                    <ArrowRightLeft size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden />
                    <span>
                      <span className="font-medium text-[var(--accent)]">When this wins: </span>
                      {feedback.fill.nearMiss.constraintFlip}
                    </span>
                  </p>
                ) : null}
              </div>
            ) : null}
            <p className="border-l-2 border-[var(--accent)] pl-3 text-sm leading-relaxed text-[var(--text-muted)]">
              {feedback.explanation}
            </p>
          </div>
        ) : null}

        {feedback.options.length > 0 ? (
        <div>
          <h4 className="mb-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
            Why this is right
          </h4>
          {chosen.map((option) => (
            <p key={option.id} className="mb-2 text-sm leading-relaxed">
              <span className="cf-mono mr-1.5 text-xs text-[var(--text-subtle)]">{marker(option.id)}</span>
              {option.why}
            </p>
          ))}
          <p className="mt-2.5 border-l-2 border-[var(--accent)] pl-3 text-sm leading-relaxed text-[var(--text-muted)]">
            {feedback.explanation}
          </p>
        </div>
        ) : null}

        {/* Beat 3 for the item types with no distractor options to hang it off. */}
        {feedback.constraintFlip ? (
          <div className="flex gap-2 rounded-[8px] bg-[var(--surface-2)] px-3.5 py-3">
            <ArrowRightLeft size={14} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden />
            <p className="text-sm leading-relaxed">
              <span className="font-medium text-[var(--accent)]">When it goes the other way: </span>
              {feedback.constraintFlip}
            </p>
          </div>
        ) : null}

        {distractors.length > 0 ? (
          <div>
            <h4 className="mb-2.5 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
              Why the alternatives lose — and when they would win
            </h4>
            <ul className="space-y-3.5">
              {distractors.map((option) => (
                <li
                  key={option.id}
                  className={cn(
                    'rounded-[8px] border px-3.5 py-3',
                    option.selected
                      ? 'border-[var(--incorrect)] bg-[var(--incorrect-soft)]'
                      : 'border-[var(--border)]',
                  )}
                >
                  <div className="mb-1.5 flex items-start gap-2">
                    {option.selected ? (
                      <CircleX size={14} className="mt-0.5 shrink-0 text-[var(--incorrect)]" aria-hidden />
                    ) : (
                      <Minus size={14} className="mt-0.5 shrink-0 text-[var(--text-subtle)]" aria-hidden />
                    )}
                    <div className="flex-1">
                      <p className="text-[0.82rem] font-medium">
                        <span className="cf-mono mr-1.5 text-xs text-[var(--text-subtle)]">{marker(option.id)}</span>
                        {option.text}
                        {option.selected ? (
                          <span className="ml-2 text-[0.7rem] font-normal text-[var(--incorrect)]">
                            — you picked this
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>
                  <p className="ml-6 text-sm leading-relaxed text-[var(--text-muted)]">{option.why}</p>
                  {option.constraintFlip ? (
                    <div className="ml-6 mt-2.5 flex gap-2 rounded-[6px] bg-[var(--surface-2)] px-3 py-2">
                      <ArrowRightLeft size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden />
                      <p className="text-[0.82rem] leading-relaxed">
                        <span className="font-medium text-[var(--accent)]">When this wins: </span>
                        {option.constraintFlip}
                      </p>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {aiAvailable && itemId ? (
          <ExplainDifferently
            itemId={itemId}
            {...(feedback.selected[0] ? { chosenOptionId: feedback.selected[0] } : {})}
          />
        ) : null}

        {feedback.reference.length > 0 ? (
          <div className="border-t border-[var(--border)] pt-3">
            <h4 className="mb-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
              Reference
            </h4>
            <ul className="space-y-1">
              {feedback.reference.map((ref) => (
                <li key={ref.url}>
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1.5 text-[0.82rem] text-[var(--accent)] hover:underline"
                  >
                    {ref.label}
                    <ExternalLink size={11} aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
