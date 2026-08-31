import { NextResponse } from 'next/server';
import { z } from 'zod';
import { contentHash, getItem, getLesson, getLessons } from '@/lib/content/loader';
import { grade } from '@/lib/grading';
import { MAX_FREE_TEXT, modelFor } from '@/lib/ai/config';
import { cacheKey, readCache, writeCache } from '@/lib/ai/cache';
import { guardAiRequest } from '@/lib/ai/guard';
import { complete } from '@/lib/ai/client';
import { buildExplainPrompt } from '@/lib/ai/prompt';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * POST /api/ai/explain — "explain this differently" (§F7).
 *
 * Grounded in the seeded item and the lesson that teaches it, and instructed
 * not to contradict the seeded explanation. Cached by
 * (item, chosen option, content hash) so an edit to the item orphans the cache.
 */
const requestSchema = z
  .object({
    itemId: z.string().min(1).max(120),
    chosenOptionId: z.string().min(1).max(60).optional(),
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

  const item = getItem(parsed.data.itemId);
  if (!item) return NextResponse.json({ error: 'Unknown item.' }, { status: 404 });

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const guard = await guardAiRequest('explain', { supabase, user });
  if (!guard.ok) return NextResponse.json(guard.body, { status: guard.status });

  const correct = (item.options ?? []).find((o) => o.correct);
  const chosen = parsed.data.chosenOptionId
    ? (item.options ?? []).find((o) => o.id === parsed.data.chosenOptionId)
    : undefined;

  // A note changes the answer, so it participates in the key. Without one the
  // cache is shared across every learner who picked the same option.
  const key = cacheKey([
    'explain',
    item.id,
    parsed.data.chosenOptionId ?? 'none',
    contentHash(item),
    parsed.data.note ?? '',
  ]);

  const hit = await readCache<{ text: string }>(guard.supabase, key);
  if (hit) {
    return NextResponse.json({ text: hit.payload.text, cached: true, ageSeconds: hit.ageSeconds });
  }

  // Ground it in the lesson that introduces the item's first concept.
  const lessons = getLessons(item.module);
  const lesson =
    lessons.find((l) => l.frontmatter.concepts.some((c) => item.concepts.includes(c))) ?? lessons[0];

  const prompt = buildExplainPrompt({
    stem: item.stem,
    chosenText: chosen?.text ?? null,
    correctText: correct?.text ?? '(see the seeded explanation)',
    wasCorrect: chosen?.correct ?? false,
    seededExplanation: item.explanation,
    seededWhy: correct?.why ?? item.explanation,
    ...(chosen && !chosen.correct && chosen.constraint_flip
      ? { constraintFlip: chosen.constraint_flip }
      : {}),
    ...(lesson ? { lessonExcerpt: lesson.source } : {}),
    ...(parsed.data.note ? { learnerNote: parsed.data.note } : {}),
  });

  try {
    const result = await complete(modelFor('explain'), prompt, 600);
    await writeCache(guard.supabase, key, { text: result.text });
    const { data: interactionId } = await guard.supabase.rpc('record_ai_call', {
      p_route: 'explain',
      p_input_hash: key,
      p_tokens_in: result.tokensIn,
      p_tokens_out: result.tokensOut,
    });
    void interactionId;
    return NextResponse.json({ text: result.text, cached: false });
  } catch {
    // The provider failing must not look like the app failing.
    return NextResponse.json(
      {
        error:
          'The AI explanation could not be generated. The seeded explanation above is the authoritative one.',
        reason: 'provider-error',
      },
      { status: 503 },
    );
  }
}
