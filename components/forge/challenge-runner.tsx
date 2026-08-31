'use client';

import { useCallback, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Play } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ForgeClock } from './forge-clock';
import { TaskCard } from './task-card';
import { Debrief, type DebriefPayload } from './debrief';
import type { PublicChallenge } from '@/lib/content/schema';

type Phase = 'brief' | 'running' | 'submitting' | 'done';
type Mode = 'practice' | 'ranked';

interface Answer {
  choiceId: string | null;
  hintLevel: number;
  hints: string[];
}

/**
 * AD5 — optimistic UI, authoritative server. Selections and hints are local
 * and instant; nothing is graded here. The client holds no answer key: the
 * challenge arrives through toPublicChallenge, which strips them.
 *
 * PRD-AMBIGUITY: §F5 does not say whether feedback is per-decision or at the
 * end. We grade the whole run at once — one transaction (AD4), one debrief
 * that can compare decisions against each other, and no way to learn the
 * answer to decision two from the feedback on decision one.
 */
export function ChallengeRunner({
  challenge,
  signedIn,
  aiAvailable,
}: {
  challenge: PublicChallenge;
  signedIn: boolean;
  aiAvailable: boolean;
}) {
  const [phase, setPhase] = useState<Phase>('brief');
  const [mode, setMode] = useState<Mode>('ranked');
  const [runId, setRunId] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [elapsed, setElapsed] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [result, setResult] = useState<DebriefPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  const answered = challenge.tasks.filter((t) => answers[t.id]?.choiceId).length;

  async function start(chosen: Mode) {
    setMode(chosen);
    setError(null);
    setPhase('running');
    const begun = Date.now();
    setStartedAt(begun);
    try {
      const res = await fetch(`/api/forge/${challenge.id}/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mode: chosen }),
      });
      const body = (await res.json()) as { runId: number | null };
      setRunId(body.runId);
    } catch {
      // The run is unrecorded; the challenge still works. Silence is right
      // here — telling a learner their score will not save before they have
      // started is a worse experience than telling them after.
      setRunId(null);
    }
  }

  const submit = useCallback(
    async (expired: boolean) => {
      if (submitting.current) return;
      submitting.current = true;
      const seconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
      setElapsed(seconds);
      setPhase('submitting');
      setError(null);
      try {
        const res = await fetch(`/api/forge/${challenge.id}/submit`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            runId,
            mode,
            elapsedSeconds: Math.min(seconds, challenge.timeLimitSeconds),
            expired,
            answers: challenge.tasks.map((task) => ({
              taskId: task.id,
              choiceId: answers[task.id]?.choiceId ?? null,
              hintLevel: answers[task.id]?.hintLevel ?? 0,
            })),
          }),
        });
        const body = await res.json();
        if (!res.ok) {
          setError(typeof body.error === 'string' ? body.error : 'Could not grade this run.');
          setPhase('running');
          submitting.current = false;
          return;
        }
        setResult(body as DebriefPayload);
        setPhase('done');
      } catch {
        setError('Could not reach the server. Your answers are still on screen — try again.');
        setPhase('running');
        submitting.current = false;
      }
    },
    [answers, challenge.id, challenge.tasks, challenge.timeLimitSeconds, mode, runId, startedAt],
  );

  const expire = useCallback(() => {
    void submit(true);
  }, [submit]);

  if (phase === 'done' && result) {
    return <Debrief payload={result} elapsedSeconds={elapsed} aiAvailable={aiAvailable} />;
  }

  if (phase === 'brief') {
    return (
      <div>
        <section className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-1)] p-5 sm:p-6">
          <h2 className="mb-2 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
            The situation
          </h2>
          <p className="max-w-[64ch] leading-relaxed">{challenge.brief}</p>

          <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-[0.82rem]">
            <div>
              <dt className="text-[var(--text-subtle)]">Decisions</dt>
              <dd className="mt-0.5 font-medium tabular-nums">{challenge.tasks.length}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-subtle)]">Points</dt>
              <dd className="mt-0.5 font-medium tabular-nums">{challenge.maxPoints}</dd>
            </div>
            <div>
              <dt className="text-[var(--text-subtle)]">Time limit</dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {Math.round(challenge.timeLimitSeconds / 60)} min
              </dd>
            </div>
          </dl>
        </section>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button size="lg" onClick={() => void start('ranked')}>
            <Play size={15} aria-hidden />
            Start the clock
          </Button>
          <Button size="lg" variant="outline" onClick={() => void start('practice')}>
            Practise untimed
          </Button>
        </div>
        <p className="mt-3 max-w-[60ch] text-[0.8rem] leading-relaxed text-[var(--text-subtle)]">
          A timed run earns a bonus for the time you do not use and counts towards
          the leaderboard. An untimed run is scored the same way without the
          bonus, and never appears on a board.
          {signedIn ? '' : ' You are signed out, so this run will not be recorded.'}
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-0)]/95 px-4 py-3 backdrop-blur sm:-mx-5 sm:px-5">
        {mode === 'ranked' ? (
          <ForgeClock
            startedAt={startedAt}
            limitSeconds={challenge.timeLimitSeconds}
            running={phase === 'running'}
            onExpire={expire}
          />
        ) : (
          <Badge>Untimed practice</Badge>
        )}
        <p className="text-[0.8rem] text-[var(--text-subtle)] tabular-nums">
          {answered} of {challenge.tasks.length} answered
        </p>
      </div>

      <div className="space-y-5">
        {challenge.tasks.map((task, index) => (
          <TaskCard
            key={task.id}
            task={task}
            index={index}
            total={challenge.tasks.length}
            challengeId={challenge.id}
            choiceId={answers[task.id]?.choiceId ?? null}
            hintLevel={answers[task.id]?.hintLevel ?? 0}
            hints={answers[task.id]?.hints ?? []}
            disabled={phase === 'submitting'}
            onChoose={(choiceId) =>
              setAnswers((prev) => ({
                ...prev,
                [task.id]: {
                  choiceId,
                  hintLevel: prev[task.id]?.hintLevel ?? 0,
                  hints: prev[task.id]?.hints ?? [],
                },
              }))
            }
            onHint={(level, text) =>
              setAnswers((prev) => ({
                ...prev,
                [task.id]: {
                  choiceId: prev[task.id]?.choiceId ?? null,
                  hintLevel: level,
                  hints: [...(prev[task.id]?.hints ?? []), text],
                },
              }))
            }
          />
        ))}
      </div>

      {error ? (
        <p role="alert" className="mt-5 flex items-start gap-2 text-[0.85rem] text-[var(--incorrect)]">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Button size="lg" onClick={() => void submit(false)} disabled={phase === 'submitting'}>
          {phase === 'submitting' ? (
            <>
              <Loader2 size={15} className="animate-spin" aria-hidden />
              Grading…
            </>
          ) : (
            'Submit for debrief'
          )}
        </Button>
        {answered < challenge.tasks.length ? (
          <p className="text-[0.8rem] text-[var(--text-subtle)]">
            {challenge.tasks.length - answered} unanswered — they score zero.
          </p>
        ) : null}
      </div>
    </div>
  );
}
