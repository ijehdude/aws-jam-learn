import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getItem } from '@/lib/content/loader';
import {
  MalformedResponseError,
  UnsupportedItemTypeError,
  buildFeedback,
  grade,
} from '@/lib/grading';
import { nextMastery } from '@/lib/mastery';
import { scheduleFor } from '@/lib/srs';
import { attemptsFor, getMastery, getReviewState, scoreFor, type MasteryScope } from '@/lib/progress';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * AD1 — grading is server-side, always.
 *
 * The client posts a response; the server loads the answer key from /content,
 * grades it with a pure grader, updates mastery and the review queue in one
 * transaction (AD4), and returns the feedback payload. Answer keys never enter
 * a client bundle and mastery cannot be tampered with from the browser.
 */

const requestSchema = z
  .object({
    itemId: z.string().min(1).max(120),
    context: z.enum(['placement', 'drill', 'checkpoint', 'review', 'inline', 'forge']),
    response: z.union([
      z.object({ choice: z.string().min(1).max(60) }).strict(),
      z.object({ choices: z.array(z.string().min(1).max(60)).max(12) }).strict(),
      z.object({ order: z.array(z.string().min(1).max(60)).max(12) }).strict(),
      // Free text is capped hard — it is the only learner-authored string that
      // reaches the server on this route (§12).
      z.object({ text: z.string().max(200) }).strict(),
    ]),
    sessionId: z.string().uuid().optional(),
    usedHint: z.boolean().default(false),
    timeMs: z.number().int().min(0).max(3_600_000).optional(),
  })
  .strict();

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request.', details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const input = parsed.data;

  const item = getItem(input.itemId);
  if (!item) {
    return NextResponse.json({ error: `Unknown item "${input.itemId}".` }, { status: 404 });
  }

  let result;
  try {
    result = grade(item, input.response);
  } catch (error) {
    if (error instanceof UnsupportedItemTypeError) {
      return NextResponse.json({ error: error.message }, { status: 501 });
    }
    if (error instanceof MalformedResponseError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }

  const feedback = buildFeedback(item, result);
  const graded = { correct: result.correct, usedHint: input.usedHint };

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  // Signed out (or no Supabase project): still grade and explain, just do not
  // persist. This is what keeps the anonymous trial and local development
  // working without an account.
  if (!supabase || !user) {
    return NextResponse.json({ correct: result.correct, feedback, persisted: false });
  }

  const now = new Date();
  const masteryMap = await getMastery(supabase, user.id);

  const scopes: { scope: MasteryScope; key: string }[] = [
    { scope: 'module', key: item.module },
    { scope: 'domain', key: item.domain },
    ...item.concepts.map((concept) => ({ scope: 'concept' as const, key: concept })),
  ];

  const masteryUpdates = scopes.map(({ scope, key }) => {
    const priorAttempts = attemptsFor(masteryMap, scope, key);
    return {
      scope,
      key,
      score: Number(
        nextMastery({
          previous: scoreFor(masteryMap, scope, key, now),
          priorAttempts,
          difficulty: item.difficulty,
          correct: result.correct,
          usedHint: input.usedHint,
        }).toFixed(2),
      ),
      attempts: priorAttempts + 1,
    };
  });

  const currentReview = await getReviewState(supabase, user.id, item.id);
  const nextReview = scheduleFor(item.id, currentReview, graded, now);

  const { error } = await supabase.rpc('record_attempt', {
    p_item_id: item.id,
    p_session_id: input.sessionId ?? null,
    p_context: input.context,
    p_response: input.response,
    p_correct: result.correct,
    p_used_hint: input.usedHint,
    p_time_ms: input.timeMs ?? null,
    p_ai_generated: false,
    p_mastery: masteryUpdates,
    p_review: nextReview
      ? {
          due_at: nextReview.dueAt.toISOString(),
          interval_d: nextReview.intervalD,
          lapses: nextReview.lapses,
        }
      : null,
  });

  if (error) {
    // The learner still gets their explanation; the write is what failed.
    return NextResponse.json(
      { correct: result.correct, feedback, persisted: false, warning: 'Progress could not be saved.' },
      { status: 200 },
    );
  }

  const moduleUpdate = masteryUpdates.find((m) => m.scope === 'module');
  const domainUpdate = masteryUpdates.find((m) => m.scope === 'domain');

  return NextResponse.json({
    correct: result.correct,
    feedback,
    persisted: true,
    mastery: {
      module: moduleUpdate ? { key: moduleUpdate.key, score: moduleUpdate.score } : null,
      domain: domainUpdate ? { key: domainUpdate.key, score: domainUpdate.score } : null,
    },
    review: nextReview
      ? { dueAt: nextReview.dueAt.toISOString(), intervalD: nextReview.intervalD }
      : null,
  });
}
