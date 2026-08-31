import { NextResponse } from 'next/server';
import { z } from 'zod';
import { contentHash, getItem } from '@/lib/content/loader';
import { modelFor } from '@/lib/ai/config';
import { cacheKey, readCache, writeCache } from '@/lib/ai/cache';
import { guardAiRequest } from '@/lib/ai/guard';
import { complete } from '@/lib/ai/client';
import { buildVariantPrompt } from '@/lib/ai/prompt';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * POST /api/ai/variant — a practice variant of a seeded item (§F7).
 *
 * Marked ai_generated, never used in placement or in ranked Forge scoring.
 * The seeded item remains the source of truth for correctness; this only
 * changes the surface so a review re-reasons rather than recalling a position.
 */
const requestSchema = z.object({ itemId: z.string().min(1).max(120) }).strict();

const variantSchema = z.object({
  stem: z.string().min(20).max(1200),
  options: z
    .array(
      z.object({
        text: z.string().min(1).max(400),
        correct: z.boolean(),
        why: z.string().min(1).max(800),
        constraintFlip: z.string().max(800).optional(),
      }),
    )
    .min(2)
    .max(6),
  explanation: z.string().min(1).max(1200),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const item = getItem(parsed.data.itemId);
  if (!item) return NextResponse.json({ error: 'Unknown item.' }, { status: 404 });

  // The author decides whether an item may be varied at all, and how many.
  if (item.variants === 0) {
    return NextResponse.json(
      { error: 'This item is not marked for variants.', reason: 'not-permitted' },
      { status: 400 },
    );
  }
  if (!item.options) {
    return NextResponse.json(
      { error: 'Only option-based items can be varied.', reason: 'unsupported-type' },
      { status: 400 },
    );
  }

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const guard = await guardAiRequest('variant', { supabase, user });
  if (!guard.ok) return NextResponse.json(guard.body, { status: guard.status });

  const key = cacheKey(['variant', item.id, contentHash(item)]);
  const hit = await readCache<z.infer<typeof variantSchema>>(guard.supabase, key);
  if (hit) return NextResponse.json({ variant: hit.payload, cached: true, aiGenerated: true });

  const prompt = buildVariantPrompt({
    stem: item.stem,
    options: item.options.map((o) => ({ id: o.id, text: o.text, correct: o.correct })),
    concepts: item.concepts,
    difficulty: item.difficulty,
  });

  try {
    const result = await complete(modelFor('variant'), prompt, 900);

    // The model was asked for JSON. If it did not comply, fail rather than
    // showing a learner something that has not been validated.
    const jsonStart = result.text.indexOf('{');
    const jsonEnd = result.text.lastIndexOf('}');
    if (jsonStart === -1 || jsonEnd === -1) throw new Error('no JSON in response');
    const candidate = variantSchema.safeParse(JSON.parse(result.text.slice(jsonStart, jsonEnd + 1)));
    if (!candidate.success) throw new Error('variant failed validation');
    if (candidate.data.options.filter((o) => o.correct).length !== 1) {
      throw new Error('variant does not have exactly one correct option');
    }

    await writeCache(guard.supabase, key, candidate.data);
    await guard.supabase.rpc('record_ai_call', {
      p_route: 'variant',
      p_input_hash: key,
      p_tokens_in: result.tokensIn,
      p_tokens_out: result.tokensOut,
    });

    return NextResponse.json({ variant: candidate.data, cached: false, aiGenerated: true });
  } catch {
    return NextResponse.json(
      { error: 'Could not generate a usable variant. The original item is unchanged.', reason: 'provider-error' },
      { status: 503 },
    );
  }
}
