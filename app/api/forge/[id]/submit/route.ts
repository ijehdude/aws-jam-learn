import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  MAX_HINT_LEVEL,
  UnknownTaskError,
  decisionDiff,
  gradeTask,
  scoreRun,
  scoreTask,
  type HintLevel,
  type TaskOutcome,
} from '@/lib/forge';
import { getChallenge, maxPointsFor } from '@/lib/content/loader';
import { nextMastery } from '@/lib/mastery';
import { attemptsFor, getMastery, scoreFor, type MasteryScope } from '@/lib/progress';
import { isLeaderboardEnabled } from '@/lib/features';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * POST /api/forge/[id]/submit — grades and finalises a run.
 *
 * AD1: the client sends choices, never verdicts. Every answer is graded here
 * against the authored key, the score is computed by the pure core in
 * lib/forge, and the run is finalised in one idempotent RPC (AD4) — a second
 * submit returns the first submit's score rather than overwriting it.
 */
const requestSchema = z
  .object({
    runId: z.number().int().positive().nullable(),
    mode: z.enum(['practice', 'ranked']),
    elapsedSeconds: z.number().int().min(0).max(7200),
    expired: z.boolean().default(false),
    answers: z
      .array(
        z
          .object({
            taskId: z.string().min(1).max(120),
            choiceId: z.string().min(1).max(60).nullable(),
            hintLevel: z.number().int().min(0).max(MAX_HINT_LEVEL).default(0),
          })
          .strict(),
      )
      .max(8),
  })
  .strict();

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const challenge = getChallenge(id);
  if (!challenge) return NextResponse.json({ error: 'Unknown challenge.' }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.', details: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;

  // One outcome per authored task, in authored order — an unanswered task
  // scores zero rather than being silently dropped from the denominator.
  const answersByTask = new Map(input.answers.map((a) => [a.taskId, a]));
  const verdicts: {
    taskId: string;
    prompt: string;
    correct: boolean;
    awarded: number;
    points: number;
    hintLevel: HintLevel;
    chosen: { id: string; text: string; why: string; constraintFlip?: string } | null;
    answer: { id: string; text: string; why: string };
    debrief: string;
  }[] = [];
  const outcomes: TaskOutcome[] = [];

  for (const task of challenge.tasks) {
    const given = answersByTask.get(task.id);
    const hintLevel = (given?.hintLevel ?? 0) as HintLevel;
    const answer = task.options.find((o) => o.correct);
    if (!answer) {
      return NextResponse.json({ error: 'Challenge is malformed.' }, { status: 500 });
    }

    if (!given || given.choiceId === null) {
      outcomes.push({ taskId: task.id, correct: false, points: task.points, hintLevel });
      verdicts.push({
        taskId: task.id,
        prompt: task.prompt,
        correct: false,
        awarded: 0,
        points: task.points,
        hintLevel,
        chosen: null,
        answer: { id: answer.id, text: answer.text, why: answer.why },
        debrief: task.debrief,
      });
      continue;
    }

    let verdict;
    try {
      verdict = gradeTask(challenge, task.id, given.choiceId);
    } catch (error) {
      if (error instanceof UnknownTaskError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }

    outcomes.push({ taskId: task.id, correct: verdict.correct, points: task.points, hintLevel });
    verdicts.push({
      taskId: task.id,
      prompt: task.prompt,
      correct: verdict.correct,
      awarded: 0, // filled in below, once the pure core has scored the run
      points: task.points,
      hintLevel,
      chosen: verdict.chosen,
      answer: verdict.answer,
      debrief: verdict.debrief,
    });
  }

  // Practice runs are untimed, so they earn no time bonus — passing the limit
  // as the elapsed time is the honest way to express that to the pure core.
  const elapsed = input.mode === 'ranked' ? input.elapsedSeconds : challenge.timeLimitSeconds;
  const run = scoreRun(outcomes, elapsed, challenge.timeLimitSeconds);

  for (const [index, verdict] of verdicts.entries()) {
    const outcome = outcomes[index]!;
    verdict.awarded = scoreTask(outcome.points, outcome.correct, outcome.hintLevel);
  }

  const diff = decisionDiff(
    challenge,
    input.answers.flatMap((a) => (a.choiceId ? [{ taskId: a.taskId, choiceId: a.choiceId }] : [])),
  );

  const payload = {
    challengeId: challenge.id,
    title: challenge.title,
    score: run,
    verdicts,
    diff,
    reference: challenge.reference,
    referenceLinks: challenge.reference_links,
    maxPoints: maxPointsFor(challenge),
  };

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  if (!supabase || !user || input.runId === null) {
    return NextResponse.json({ ...payload, persisted: false, leaderboard: null });
  }

  // A Forge run moves domain and concept mastery like any other assessed work
  // (§F6). One update per task would double-count a challenge against a drill,
  // so the run contributes once, at its own difficulty, and it is written in
  // the same transaction that finalises the run (AD4).
  const now = new Date();
  const masteryMap = await getMastery(supabase, user.id);
  const scopes: { scope: MasteryScope; key: string }[] = [
    { scope: 'domain', key: challenge.domain },
    ...challenge.concepts.map((concept) => ({ scope: 'concept' as const, key: concept })),
  ];
  const updates = scopes.map(({ scope, key }) => {
    const priorAttempts = attemptsFor(masteryMap, scope, key);
    return {
      scope,
      key,
      score: Number(
        nextMastery({
          previous: scoreFor(masteryMap, scope, key, now),
          priorAttempts,
          difficulty: challenge.difficulty,
          // A run counts as correct when it clears the bronze threshold —
          // enough of the decisions were right to call the architecture sound.
          correct: run.medal !== 'none',
          usedHint: run.hintsUsed > 0,
        }).toFixed(2),
      ),
      attempts: priorAttempts + 1,
    };
  });
  const { data: finished, error } = await supabase.rpc('finish_forge_run', {
    p_run_id: input.runId,
    p_score: run.total,
    p_hints_used: run.hintsUsed,
    p_duration_s: elapsed,
    p_decisions: input.answers,
    p_expired: input.expired,
    p_mastery: updates,
  });

  if (error) {
    return NextResponse.json({
      ...payload,
      persisted: false,
      leaderboard: null,
      warning: 'Your run could not be saved, but the debrief below is accurate.',
    });
  }

  const row = Array.isArray(finished) ? finished[0] : null;
  const alreadyFinal = row?.already_final === true;

  let leaderboard: { rank: number; bestScore: number; durationS: number; isYou: boolean }[] | null =
    null;
  if (isLeaderboardEnabled() && input.mode === 'ranked') {
    const { data: board } = await supabase.rpc('forge_leaderboard', {
      p_challenge_id: challenge.id,
      p_limit: 10,
    });
    if (Array.isArray(board)) {
      leaderboard = board.map((r: { rank: number; best_score: number; duration_s: number; is_you: boolean }) => ({
        rank: Number(r.rank),
        bestScore: r.best_score,
        durationS: r.duration_s,
        isYou: r.is_you,
      }));
    }
  }

  return NextResponse.json({
    ...payload,
    persisted: true,
    alreadyFinal,
    ...(alreadyFinal ? { warning: 'This run was already submitted; the recorded score stands.' } : {}),
    leaderboard,
  });
}
