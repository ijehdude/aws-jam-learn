import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getConceptIndex, getCurriculumModules, getItemConcepts } from '@/lib/content/loader';
import { MAX_FREE_TEXT, modelFor } from '@/lib/ai/config';
import { cacheKey, readCache, writeCache } from '@/lib/ai/cache';
import { guardAiRequest } from '@/lib/ai/guard';
import { complete } from '@/lib/ai/client';
import { buildCoachPrompt } from '@/lib/ai/prompt';
import { computeCoachFindings } from '@/lib/ai/findings';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * POST /api/ai/coach — "why am I stuck?" (§F7).
 *
 * The deterministic layer computes the findings first; the model only narrates
 * them. It never sees the raw attempt log and cannot invent a weakness.
 */
const requestSchema = z.object({ note: z.string().max(MAX_FREE_TEXT).optional() }).strict();

export async function POST(request: Request) {
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // An empty body is fine here.
  }

  const parsed = requestSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const guard = await guardAiRequest('coach', { supabase, user });
  if (!guard.ok) return NextResponse.json(guard.body, { status: guard.status });

  const itemConcepts = getItemConcepts();
  const conceptLabels = getConceptIndex();

  const findings = await computeCoachFindings(
    guard.supabase,
    guard.user.id,
    {
      modules: getCurriculumModules()
        .filter((m) => m.status === 'authored')
        .map((m) => ({ slug: m.slug, title: m.title })),
      conceptsForItem: (itemId) => itemConcepts.get(itemId) ?? [],
      conceptLabel: (concept) => conceptLabels.get(concept)?.label ?? concept,
    },
    new Date(),
  );

  // Not enough evidence is a deterministic answer, not a model one.
  if (findings.totalAttempts < 10) {
    return NextResponse.json({
      text: `There are only ${findings.totalAttempts} attempts to go on, which is not enough to say anything useful about where you are stuck. Work through a module's drill and checkpoint, then come back — the read gets honest at around thirty items.`,
      findings,
      cached: false,
      deterministic: true,
    });
  }

  // Cache on the findings themselves: the same picture gets the same narration.
  const key = cacheKey(['coach', guard.user.id, JSON.stringify(findings), parsed.data.note ?? '']);
  const hit = await readCache<{ text: string }>(guard.supabase, key);
  if (hit) return NextResponse.json({ text: hit.payload.text, findings, cached: true });

  const prompt = buildCoachPrompt({
    findings,
    ...(parsed.data.note ? { learnerNote: parsed.data.note } : {}),
  });

  try {
    const result = await complete(modelFor('coach'), prompt, 500);
    await writeCache(guard.supabase, key, { text: result.text });
    await guard.supabase.rpc('record_ai_call', {
      p_route: 'coach',
      p_input_hash: key,
      p_tokens_in: result.tokensIn,
      p_tokens_out: result.tokensOut,
    });
    return NextResponse.json({ text: result.text, findings, cached: false });
  } catch {
    // Degrade to the computed findings, which are the substance anyway.
    return NextResponse.json({
      text: null,
      findings,
      error: 'The narrative could not be generated, but the analysis below is complete.',
      reason: 'provider-error',
    });
  }
}
