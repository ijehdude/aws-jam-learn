'use client';

import Link from 'next/link';
import { Award, Check, ExternalLink, Minus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatClock, type DecisionRow, type Medal, type RunScore } from '@/lib/forge';
import { AiDebrief } from '@/components/ai/ai-debrief';

export interface DebriefPayload {
  challengeId: string;
  title: string;
  score: RunScore;
  verdicts: {
    taskId: string;
    prompt: string;
    correct: boolean;
    awarded: number;
    points: number;
    hintLevel: number;
    chosen: { id: string; text: string; why: string; constraintFlip?: string } | null;
    answer: { id: string; text: string; why: string };
    debrief: string;
  }[];
  diff: DecisionRow[];
  reference: { summary: string; decisions: { label: string; choice: string }[] };
  referenceLinks: { label: string; url: string }[];
  maxPoints: number;
  persisted: boolean;
  warning?: string;
  leaderboard: { rank: number; bestScore: number; durationS: number; isYou: boolean }[] | null;
}

const MEDAL_LABEL: Record<Medal, string> = {
  gold: 'Gold',
  silver: 'Silver',
  bronze: 'Bronze',
  none: 'Not yet',
};

export function Debrief({
  payload,
  elapsedSeconds,
  aiAvailable,
}: {
  payload: DebriefPayload;
  elapsedSeconds: number;
  aiAvailable: boolean;
}) {
  const { score } = payload;

  return (
    <div>
      <section
        className="rounded-[10px] border border-[var(--border)] p-5 sm:p-6"
        aria-labelledby="score-heading"
      >
        <h2 id="score-heading" className="sr-only">
          Your result
        </h2>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="text-3xl font-semibold tabular-nums">
            {score.total}
            <span className="text-lg font-normal text-[var(--text-subtle)]"> / {score.max}</span>
          </p>
          <Badge tone={score.medal === 'none' ? 'neutral' : 'accent'}>
            <Award size={11} aria-hidden />
            {MEDAL_LABEL[score.medal]} · {score.percent}%
          </Badge>
        </div>

        {/* Show the arithmetic rather than announcing a number from nowhere. */}
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-[0.82rem] sm:grid-cols-4">
          <div>
            <dt className="text-[var(--text-subtle)]">Decisions right</dt>
            <dd className="mt-0.5 font-medium tabular-nums">
              {score.correctCount} of {payload.verdicts.length}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--text-subtle)]">Earned</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{score.earned}</dd>
          </div>
          <div>
            <dt className="text-[var(--text-subtle)]">Time bonus</dt>
            <dd className="mt-0.5 font-medium tabular-nums">
              {score.bonus > 0 ? `+${score.bonus}` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--text-subtle)]">Hints</dt>
            <dd className="mt-0.5 font-medium tabular-nums">
              {score.hintsUsed === 0 ? 'none' : score.hintsUsed}
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-[0.78rem] text-[var(--text-subtle)]">
          Finished in {formatClock(elapsedSeconds)}
          {payload.persisted ? '' : ' · not recorded'}
        </p>

        {payload.warning ? (
          <p role="status" className="mt-3 text-[0.8rem] text-[var(--hint)]">
            {payload.warning}
          </p>
        ) : null}
      </section>

      {/* The side-by-side diff (§F5): what a reference architecture does, next
          to what you did, one row per decision. */}
      <section className="mt-9" aria-labelledby="diff-heading">
        <h2 id="diff-heading" className="mb-1.5 text-sm font-semibold">
          Your architecture, next to the reference
        </h2>
        <p className="mb-4 max-w-[62ch] text-[0.85rem] leading-relaxed text-[var(--text-muted)]">
          {payload.reference.summary}
        </p>

        <div
          className="cf-scroll-x overflow-hidden rounded-[8px] border border-[var(--border)]"
          tabIndex={0}
          role="group"
          aria-label="Decision comparison"
        >
          <table className="w-full min-w-[34rem] border-collapse text-left text-[0.82rem]">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-1)]">
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Decision
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Reference
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Yours
                </th>
              </tr>
            </thead>
            <tbody>
              {payload.diff.map((row) => (
                <tr key={row.label} className="border-b border-[var(--border)] last:border-b-0">
                  <th scope="row" className="px-4 py-3 font-medium">
                    {row.label}
                  </th>
                  <td className="px-4 py-3 leading-relaxed text-[var(--text-muted)]">{row.reference}</td>
                  <td className="px-4 py-3 leading-relaxed">
                    <span className="flex items-start gap-2">
                      {row.yours === null ? (
                        <Minus size={13} className="mt-1 shrink-0 text-[var(--text-subtle)]" aria-label="not answered" />
                      ) : row.matched ? (
                        <Check size={13} className="mt-1 shrink-0" style={{ color: 'var(--correct)' }} aria-label="matched" />
                      ) : (
                        <X size={13} className="mt-1 shrink-0" style={{ color: 'var(--incorrect)' }} aria-label="differed" />
                      )}
                      {row.yours ?? <span className="text-[var(--text-subtle)]">No decision made</span>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Per-decision reasoning. The constraint flip is the part worth reading:
          under what different constraint the choice would have been right. */}
      <section className="mt-9" aria-labelledby="reasoning-heading">
        <h2 id="reasoning-heading" className="mb-4 text-sm font-semibold">
          Decision by decision
        </h2>
        <ol className="space-y-4">
          {payload.verdicts.map((verdict, index) => (
            <li key={verdict.taskId} className="rounded-[10px] border border-[var(--border)] p-5">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                  Decision {index + 1}
                </h3>
                <Badge tone={verdict.correct ? 'correct' : 'incorrect'}>
                  {verdict.awarded} / {verdict.points}
                  {verdict.hintLevel > 0 ? ` · ${verdict.hintLevel} hint${verdict.hintLevel > 1 ? 's' : ''}` : ''}
                </Badge>
              </div>

              <p className="mb-4 text-[0.88rem] leading-relaxed">{verdict.prompt}</p>

              {verdict.chosen ? (
                <div
                  className={`rounded-[8px] border p-4 ${
                    verdict.correct
                      ? 'border-[var(--correct)]/30 bg-[var(--correct-soft)]'
                      : 'border-[var(--incorrect)]/30 bg-[var(--incorrect-soft)]'
                  }`}
                >
                  <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                    You chose
                  </p>
                  <p className="mt-1 text-[0.86rem] font-medium leading-relaxed">{verdict.chosen.text}</p>
                  <p className="mt-2 text-[0.84rem] leading-relaxed text-[var(--text-muted)]">
                    {verdict.chosen.why}
                  </p>
                  {verdict.chosen.constraintFlip ? (
                    <p className="mt-3 border-t border-[var(--border)] pt-3 text-[0.84rem] leading-relaxed">
                      <span className="font-medium">When it would have been right: </span>
                      {verdict.chosen.constraintFlip}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="rounded-[8px] border border-[var(--border)] p-4 text-[0.84rem] text-[var(--text-muted)]">
                  You did not answer this one.
                </p>
              )}

              {!verdict.correct ? (
                <div className="mt-3 rounded-[8px] border border-[var(--correct)]/30 bg-[var(--correct-soft)] p-4">
                  <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                    The reference decision
                  </p>
                  <p className="mt-1 text-[0.86rem] font-medium leading-relaxed">{verdict.answer.text}</p>
                  <p className="mt-2 text-[0.84rem] leading-relaxed text-[var(--text-muted)]">
                    {verdict.answer.why}
                  </p>
                </div>
              ) : null}

              <p className="mt-3 text-[0.84rem] leading-relaxed text-[var(--text-muted)]">
                {verdict.debrief}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {aiAvailable ? (
        <AiDebrief
          challengeId={payload.challengeId}
          decisions={payload.verdicts.flatMap((v) =>
            v.chosen ? [{ taskId: v.taskId, chosenOptionId: v.chosen.id }] : [],
          )}
          score={payload.score.total}
          maxScore={payload.score.max}
          hintsUsed={payload.score.hintsUsed}
        />
      ) : null}

      {payload.leaderboard && payload.leaderboard.length > 0 ? (
        <section className="mt-9" aria-labelledby="board-heading">
          <h2 id="board-heading" className="mb-1.5 text-sm font-semibold">
            Leaderboard
          </h2>
          <p className="mb-4 text-[0.8rem] text-[var(--text-muted)]">
            Best ranked run per person. No names — only your own row is identified.
          </p>
          <ol className="divide-y divide-[var(--border)] overflow-hidden rounded-[8px] border border-[var(--border)]">
            {payload.leaderboard.map((row) => (
              <li
                key={`${row.rank}-${row.bestScore}-${row.durationS}`}
                className={`flex items-center justify-between px-4 py-2.5 text-[0.84rem] ${
                  row.isYou ? 'bg-[var(--accent-soft)] font-medium' : ''
                }`}
              >
                <span className="tabular-nums">
                  #{row.rank}
                  {row.isYou ? <span className="ml-2 text-[var(--accent)]">you</span> : null}
                </span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {row.bestScore} pts · {formatClock(row.durationS)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {payload.referenceLinks.length > 0 ? (
        <section className="mt-9" aria-labelledby="links-heading">
          <h2 id="links-heading" className="mb-3 text-sm font-semibold">
            Go deeper
          </h2>
          <ul className="space-y-1.5">
            {payload.referenceLinks.map((link) => (
              <li key={link.url}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="cf-link inline-flex items-center gap-1.5 text-[0.85rem]"
                >
                  {link.label}
                  <ExternalLink size={11} aria-hidden />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-10 flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link href="/forge">Back to Forge</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/dashboard">Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
