import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MAX_FREE_TEXT, modelFor } from '@/lib/ai/config';
import { cacheKey, readCache, writeCache } from '@/lib/ai/cache';
import { guardAiRequest } from '@/lib/ai/guard';
import { complete } from '@/lib/ai/client';
import { buildDebriefPrompt } from '@/lib/ai/prompt';
import { getChallenge } from '@/lib/content/loader';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * POST /api/ai/debrief — Forge Mode debrief commentary (§F7).
 *
 * Compares the learner's decisions with the reference architecture. The score
 * is already decided and is supplied to the model; it must not re-grade.
 */
const requestSchema = z
  .object({
    challengeId: z.string().min(1).max(120),
    decisions: z
      .array(
        z
          .object({
            taskId: z.string().min(1).max(120),
            chosenOptionId: z.string().min(1).max(60),
          })
          .strict(),
      )
      .max(12),
    score: z.number().int().min(0),
    maxScore: z.number().int().min(1),
    hintsUsed: z.number().int().min(0).max(50),
    note: z.string().max(MAX_FREE_TEXT).optional(),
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
    return NextResponse.json({ error: 'Invalid request.', details: parsed.error.flatten() }, { status: 400 });
  }

  const challenge = getChallenge(parsed.data.challengeId);
  if (!challenge) return NextResponse.json({ error: 'Unknown challenge.' }, { status: 404 });

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const guard = await guardAiRequest('debrief', { supabase, user });
  if (!guard.ok) return NextResponse.json(guard.body, { status: guard.status });

  // Resolve the decisions against the authored reference, server-side.
  const decisions = parsed.data.decisions.flatMap((d) => {
    const task = challenge.tasks.find((t) => t.id === d.taskId);
    if (!task) return [];
    const chosen = task.options.find((o) => o.id === d.chosenOptionId);
    const reference = task.options.find((o) => o.correct);
    return [
      {
        question: task.prompt,
        chose: chosen?.text ?? '(no answer)',
        reference: reference?.text ?? '(see the reference architecture)',
        matched: chosen?.correct ?? false,
      },
    ];
  });

  const key = cacheKey([
    'debrief',
    challenge.id,
    decisions.map((d) => `${d.question}|${d.chose}`).join('~'),
    parsed.data.note ?? '',
  ]);
  const hit = await readCache<{ text: string }>(guard.supabase, key);
  if (hit) return NextResponse.json({ text: hit.payload.text, cached: true });

  const prompt = buildDebriefPrompt({
    challengeTitle: challenge.title,
    decisions,
    score: parsed.data.score,
    maxScore: parsed.data.maxScore,
    hintsUsed: parsed.data.hintsUsed,
    ...(parsed.data.note ? { learnerNote: parsed.data.note } : {}),
  });

  try {
    const result = await complete(modelFor('debrief'), prompt, 700);
    await writeCache(guard.supabase, key, { text: result.text });
    await guard.supabase.rpc('record_ai_call', {
      p_route: 'debrief',
      p_input_hash: key,
      p_tokens_in: result.tokensIn,
      p_tokens_out: result.tokensOut,
    });
    return NextResponse.json({ text: result.text, cached: false });
  } catch {
    // The side-by-side diff is rendered from the same data without the model.
    return NextResponse.json(
      {
        error: 'The commentary could not be generated. The decision comparison below is complete without it.',
        reason: 'provider-error',
      },
      { status: 503 },
    );
  }
}
