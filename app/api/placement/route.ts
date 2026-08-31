import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getCurriculumModules,
  getItem,
  getModuleMeta,
  getPlacementConfig,
  getPlacementPool,
} from '@/lib/content/loader';
import { toPublicItem, type DomainId } from '@/lib/content/schema';
import { grade } from '@/lib/grading';
import {
  applyOutcome,
  initialPlacementState,
  isComplete,
  recommend,
  selectNextModule,
  toMasteryRows,
  type ModuleInfo,
  type PlacementState,
} from '@/lib/placement';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * Placement diagnostic (§F1). Stateless and server-authoritative.
 *
 * The client posts every response it has given so far; the server grades them
 * all with the pure grader, rebuilds the placement state deterministically,
 * and returns either the next item or the finished recommendation. Nothing the
 * client sends can move a score on its own, and no answer key is ever
 * returned mid-run.
 */

const requestSchema = z
  .object({
    responses: z
      .array(
        z
          .object({
            itemId: z.string().min(1).max(120),
            response: z.union([
              z.object({ choice: z.string().min(1).max(60) }).strict(),
              z.object({ choices: z.array(z.string().min(1).max(60)).max(12) }).strict(),
            ]),
          })
          .strict(),
      )
      .max(60)
      .default([]),
    /** Persist the result as the learner's starting mastery (§F1 step 5). */
    finish: z.boolean().default(false),
  })
  .strict();

function placementModules(): ModuleInfo[] {
  const pool = getPlacementPool();
  return getCurriculumModules()
    .filter((m) => pool.has(m.slug))
    .map((m) => ({
      slug: m.slug,
      number: m.number,
      title: m.title,
      domains: getModuleMeta(m.slug).domains as DomainId[],
    }));
}

/** Rebuilds placement state from the responses given so far. */
function rebuild(
  responses: { itemId: string; response: unknown }[],
  modules: ModuleInfo[],
): { state: PlacementState; invalid: string[] } {
  let state = initialPlacementState(modules.map((m) => m.slug));
  const invalid: string[] = [];

  for (const entry of responses) {
    const item = getItem(entry.itemId);
    if (!item) {
      invalid.push(entry.itemId);
      continue;
    }
    let correct = false;
    try {
      correct = grade(item, entry.response).correct;
    } catch {
      // A malformed response counts as a miss rather than aborting the run —
      // the diagnostic is a recommendation, not an exam.
      correct = false;
    }
    state = applyOutcome(state, { itemId: item.id, module: item.module, domain: item.domain, correct }, modules);
  }

  return { state, invalid };
}

/** Picks the next unseen item from the most uncertain module. */
function nextItem(state: PlacementState, modules: ModuleInfo[]) {
  const config = getPlacementConfig();
  const pool = getPlacementPool();
  const seen = new Set(state.asked);

  // The first five are fixed anchors — one per domain plus one general.
  const anchor = config.anchors[state.asked.length];
  if (anchor) {
    const item = getItem(anchor.id);
    if (item && !seen.has(item.id)) return item;
  }

  // Then: most uncertain, least probed module that still has an unseen item.
  const candidates = [...modules];
  while (candidates.length > 0) {
    const slug = selectNextModule(state, candidates);
    if (!slug) break;
    const unseen = (pool.get(slug) ?? []).filter((i) => !seen.has(i.id));
    if (unseen.length > 0) {
      // Prefer medium difficulty — an easy or hard item is a weaker signal.
      return unseen.find((i) => i.difficulty === 'medium') ?? unseen[0]!;
    }
    candidates.splice(candidates.findIndex((m) => m.slug === slug), 1);
  }

  return null;
}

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

  const modules = placementModules();
  if (modules.length === 0) {
    return NextResponse.json({ error: 'No modules are available to place against yet.' }, { status: 503 });
  }

  const config = getPlacementConfig();
  const { state } = rebuild(parsed.data.responses, modules);
  const done = isComplete(state, config.length);

  if (!done && !parsed.data.finish) {
    const item = nextItem(state, modules);
    if (item) {
      return NextResponse.json({
        complete: false,
        asked: state.asked.length,
        total: config.length,
        item: toPublicItem(item),
      });
    }
    // Ran out of items before reaching the target length — finish early rather
    // than repeat questions the learner has already answered.
  }

  const recommendation = recommend(state, modules);
  const rows = toMasteryRows(state, modules);

  let persisted = false;
  if (parsed.data.finish) {
    const supabase = await getServerSupabase();
    const user = supabase ? (await supabase.auth.getUser()).data.user : null;
    if (supabase && user) {
      const { error } = await supabase.from('mastery').upsert(
        rows.map((row) => ({
          user_id: user.id,
          scope: row.scope,
          key: row.key,
          score: row.score,
          attempts: row.attempts,
          updated_at: new Date().toISOString(),
        })),
        { onConflict: 'user_id,scope,key' },
      );
      persisted = !error;
      if (persisted) {
        await supabase
          .from('profiles')
          .update({ onboarded_at: new Date().toISOString() })
          .eq('id', user.id);
      }
    }
  }

  return NextResponse.json({
    complete: true,
    asked: state.asked.length,
    total: config.length,
    scores: state.scores,
    recommendation,
    persisted,
  });
}
