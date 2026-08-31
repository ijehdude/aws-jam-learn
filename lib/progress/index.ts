/**
 * Progress data layer. Server-side; every read and write is scoped to the
 * caller's own rows by RLS, and every function degrades to an empty result
 * when Supabase is not configured or the visitor is signed out.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { DomainId } from '@/lib/content/schema';
import { SEED_SCORE, applyDecay } from '@/lib/mastery';
import { estimatedMinutes, type ReviewState } from '@/lib/srs';

export type MasteryScope = 'module' | 'domain' | 'concept';

export interface MasteryRow {
  scope: MasteryScope;
  key: string;
  score: number;
  attempts: number;
  updatedAt: Date;
}

export type MasteryMap = Map<string, MasteryRow>;

export function masteryKey(scope: MasteryScope, key: string): string {
  return `${scope}:${key}`;
}

export async function getMastery(supabase: SupabaseClient, userId: string): Promise<MasteryMap> {
  const { data, error } = await supabase
    .from('mastery')
    .select('scope,key,score,attempts,updated_at')
    .eq('user_id', userId);
  const map: MasteryMap = new Map();
  if (error || !data) return map;
  for (const row of data) {
    map.set(masteryKey(row.scope as MasteryScope, row.key), {
      scope: row.scope as MasteryScope,
      key: row.key,
      score: Number(row.score),
      attempts: row.attempts,
      updatedAt: new Date(row.updated_at),
    });
  }
  return map;
}

/** Score with inactivity decay applied, or the seed value when unseen. */
export function scoreFor(map: MasteryMap, scope: MasteryScope, key: string, now: Date): number {
  const row = map.get(masteryKey(scope, key));
  if (!row) return SEED_SCORE;
  return applyDecay(row.score, row.updatedAt, now);
}

export function attemptsFor(map: MasteryMap, scope: MasteryScope, key: string): number {
  return map.get(masteryKey(scope, key))?.attempts ?? 0;
}

export function domainScores(map: MasteryMap, now: Date): Record<DomainId, number> {
  return {
    secure: scoreFor(map, 'domain', 'secure', now),
    resilient: scoreFor(map, 'domain', 'resilient', now),
    performant: scoreFor(map, 'domain', 'performant', now),
    cost: scoreFor(map, 'domain', 'cost', now),
  };
}

/* ─────────────────────────── review queue ────────────────────────── */

export interface DueSummary {
  count: number;
  minutes: number;
}

export async function getDueSummary(
  supabase: SupabaseClient,
  userId: string,
  now: Date,
): Promise<DueSummary> {
  const { count, error } = await supabase
    .from('review_queue')
    .select('item_id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .lte('due_at', now.toISOString());
  const total = error ? 0 : (count ?? 0);
  return { count: total, minutes: total === 0 ? 0 : estimatedMinutes(total) };
}

export async function getReviewState(
  supabase: SupabaseClient,
  userId: string,
  itemId: string,
): Promise<ReviewState | null> {
  const { data, error } = await supabase
    .from('review_queue')
    .select('due_at,interval_d,lapses')
    .eq('user_id', userId)
    .eq('item_id', itemId)
    .maybeSingle();
  if (error || !data) return null;
  return { itemId, dueAt: new Date(data.due_at), intervalD: data.interval_d, lapses: data.lapses };
}

/* ────────────────────────── lesson progress ──────────────────────── */

export type LessonStatus = 'unread' | 'in_progress' | 'complete';

export async function getLessonProgress(
  supabase: SupabaseClient,
  userId: string,
  moduleSlug: string,
): Promise<Map<string, { status: LessonStatus; scrollPct: number }>> {
  const { data, error } = await supabase
    .from('lesson_progress')
    .select('lesson_slug,status,scroll_pct')
    .eq('user_id', userId)
    .eq('module_slug', moduleSlug);
  const map = new Map<string, { status: LessonStatus; scrollPct: number }>();
  if (error || !data) return map;
  for (const row of data) {
    map.set(row.lesson_slug, { status: row.status as LessonStatus, scrollPct: row.scroll_pct });
  }
  return map;
}

export async function upsertLessonProgress(
  supabase: SupabaseClient,
  userId: string,
  moduleSlug: string,
  lessonSlug: string,
  status: LessonStatus,
  scrollPct: number,
): Promise<void> {
  await supabase.from('lesson_progress').upsert(
    {
      user_id: userId,
      module_slug: moduleSlug,
      lesson_slug: lessonSlug,
      status,
      scroll_pct: Math.max(0, Math.min(100, Math.round(scrollPct))),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,module_slug,lesson_slug' },
  );
}

/* ──────────────────────────── lab progress ───────────────────────── */

export interface LabProgress {
  stepIndex: number;
  canvasState: unknown;
  completedAt: Date | null;
}

export async function getLabProgress(
  supabase: SupabaseClient,
  userId: string,
  moduleSlug: string,
): Promise<LabProgress | null> {
  const { data, error } = await supabase
    .from('lab_progress')
    .select('step_index,canvas_state,completed_at')
    .eq('user_id', userId)
    .eq('module_slug', moduleSlug)
    .maybeSingle();
  if (error || !data) return null;
  return {
    stepIndex: data.step_index,
    canvasState: data.canvas_state,
    completedAt: data.completed_at ? new Date(data.completed_at) : null,
  };
}

export async function saveLabProgress(
  supabase: SupabaseClient,
  userId: string,
  moduleSlug: string,
  stepIndex: number,
  canvasState: unknown,
  completed: boolean,
): Promise<void> {
  await supabase.from('lab_progress').upsert(
    {
      user_id: userId,
      module_slug: moduleSlug,
      step_index: stepIndex,
      canvas_state: canvasState ?? null,
      completed_at: completed ? new Date().toISOString() : null,
    },
    { onConflict: 'user_id,module_slug' },
  );
}

/* ──────────────────────────── checkpoints ────────────────────────── */

export async function getCheckpointBest(
  supabase: SupabaseClient,
  userId: string,
  itemIds: string[],
): Promise<{ attempted: number; correct: number } | null> {
  if (itemIds.length === 0) return null;
  const { data, error } = await supabase
    .from('attempts')
    .select('item_id,correct,created_at')
    .eq('user_id', userId)
    .eq('context', 'checkpoint')
    .in('item_id', itemIds)
    .order('created_at', { ascending: false });
  if (error || !data || data.length === 0) return null;

  // Most recent attempt per item.
  const latest = new Map<string, boolean>();
  for (const row of data) if (!latest.has(row.item_id)) latest.set(row.item_id, row.correct);
  return {
    attempted: latest.size,
    correct: [...latest.values()].filter(Boolean).length,
  };
}

/* ──────────────────────── dashboard aggregates ───────────────────── */

export interface ConceptMiss {
  concept: string;
  attempts: number;
  misses: number;
  missRate: number;
}

export interface ActivityDay {
  /** ISO date, YYYY-MM-DD, in the viewer's local zone. */
  date: string;
  count: number;
}

export interface ModuleProgressRow {
  moduleSlug: string;
  lessonsComplete: number;
  labComplete: boolean;
  checkpointPct: number | null;
}

const ACTIVITY_WEEKS = 12;

function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * One read of the attempt log serves both the weakest-concepts list and the
 * activity heatmap. Concept tags come from /content rather than the `items`
 * mirror, so the dashboard cannot drift from what the lessons actually teach.
 */
export async function getAttemptAnalytics(
  supabase: SupabaseClient,
  userId: string,
  conceptsForItem: (itemId: string) => string[],
  now: Date,
): Promise<{ weakestConcepts: ConceptMiss[]; activity: ActivityDay[]; totalAttempts: number }> {
  const since = new Date(now.getTime() - ACTIVITY_WEEKS * 7 * 86_400_000);

  const { data, error } = await supabase
    .from('attempts')
    .select('item_id,correct,created_at')
    .eq('user_id', userId)
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: false })
    .limit(2000);

  if (error || !data) return { weakestConcepts: [], activity: [], totalAttempts: 0 };

  const byConcept = new Map<string, { attempts: number; misses: number }>();
  const byDay = new Map<string, number>();

  for (const row of data) {
    for (const concept of conceptsForItem(row.item_id)) {
      const entry = byConcept.get(concept) ?? { attempts: 0, misses: 0 };
      entry.attempts += 1;
      if (!row.correct) entry.misses += 1;
      byConcept.set(concept, entry);
    }
    const key = localDateKey(new Date(row.created_at));
    byDay.set(key, (byDay.get(key) ?? 0) + 1);
  }

  const weakestConcepts = [...byConcept.entries()]
    // Below three attempts a miss rate is noise, not a signal.
    .filter(([, v]) => v.attempts >= 3 && v.misses > 0)
    .map(([concept, v]) => ({ concept, attempts: v.attempts, misses: v.misses, missRate: v.misses / v.attempts }))
    .sort((a, b) => b.missRate - a.missRate || b.attempts - a.attempts)
    .slice(0, 5);

  const activity: ActivityDay[] = [];
  for (let i = ACTIVITY_WEEKS * 7 - 1; i >= 0; i -= 1) {
    const day = new Date(now.getTime() - i * 86_400_000);
    const key = localDateKey(day);
    activity.push({ date: key, count: byDay.get(key) ?? 0 });
  }

  return { weakestConcepts, activity, totalAttempts: data.length };
}

/** Per-module completion for the dashboard grid. */
export async function getModuleProgress(
  supabase: SupabaseClient,
  userId: string,
  checkpoints: Map<string, string[]>,
): Promise<Map<string, ModuleProgressRow>> {
  const out = new Map<string, ModuleProgressRow>();

  const [lessons, labs, attempts] = await Promise.all([
    supabase.from('lesson_progress').select('module_slug,status').eq('user_id', userId),
    supabase.from('lab_progress').select('module_slug,completed_at').eq('user_id', userId),
    supabase
      .from('attempts')
      .select('item_id,correct,created_at')
      .eq('user_id', userId)
      .eq('context', 'checkpoint')
      .order('created_at', { ascending: false })
      .limit(1000),
  ]);

  const lessonCounts = new Map<string, number>();
  for (const row of lessons.data ?? []) {
    if (row.status !== 'complete') continue;
    lessonCounts.set(row.module_slug, (lessonCounts.get(row.module_slug) ?? 0) + 1);
  }

  const labDone = new Set((labs.data ?? []).filter((r) => r.completed_at).map((r) => r.module_slug));

  // Most recent attempt per item, then score each module's checkpoint.
  const latest = new Map<string, boolean>();
  for (const row of attempts.data ?? []) if (!latest.has(row.item_id)) latest.set(row.item_id, row.correct);

  for (const [moduleSlug, itemIds] of checkpoints) {
    const answered = itemIds.filter((id) => latest.has(id));
    out.set(moduleSlug, {
      moduleSlug,
      lessonsComplete: lessonCounts.get(moduleSlug) ?? 0,
      labComplete: labDone.has(moduleSlug),
      checkpointPct:
        answered.length === 0
          ? null
          : Math.round((answered.filter((id) => latest.get(id)).length / itemIds.length) * 100),
    });
  }

  for (const [slug, count] of lessonCounts) {
    if (!out.has(slug)) {
      out.set(slug, { moduleSlug: slug, lessonsComplete: count, labComplete: labDone.has(slug), checkpointPct: null });
    }
  }

  return out;
}
