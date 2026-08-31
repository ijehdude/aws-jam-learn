/**
 * Placement diagnostic (PRD §F1). Pure: no I/O, no randomness, no clock.
 *
 * "Adaptive-lite" is implemented exactly as specified — no IRT, no latent
 * trait model. Five fixed anchors, then fifteen items drawn from whichever
 * module the answers so far leave most uncertain.
 *
 * The output is a *recommendation*, never a gate. Nothing in CloudForge is
 * locked behind a score (§3).
 */
import type { DomainId } from '@/lib/content/schema';
import { SEED_SCORE, clamp } from '@/lib/mastery';

export const ANCHOR_COUNT = 5;
export const PLACEMENT_LENGTH = 20;

/** Score movement, per §F1 step 3. */
export const CORRECT_OWN_MODULE = 12;
export const CORRECT_SAME_DOMAIN = 4;
export const INCORRECT_OWN_MODULE = -15;
export const INCORRECT_SAME_DOMAIN = -5;

/** Below this band the module is worth recommending as a starting point. */
export const READY_THRESHOLD = 65;

export interface PlacementState {
  /** Module slug → 0-100, all seeded at 50. */
  scores: Record<string, number>;
  /** Module slug → how many items from it have been asked. */
  probes: Record<string, number>;
  /** Item ids already asked, in order. */
  asked: string[];
}

export interface ModuleInfo {
  slug: string;
  number: number;
  title: string;
  domains: DomainId[];
}

export function initialPlacementState(modules: readonly string[]): PlacementState {
  const scores: Record<string, number> = {};
  const probes: Record<string, number> = {};
  for (const slug of modules) {
    scores[slug] = SEED_SCORE;
    probes[slug] = 0;
  }
  return { scores, probes, asked: [] };
}

export interface PlacementOutcome {
  itemId: string;
  /** The module the item belongs to. */
  module: string;
  domain: DomainId;
  correct: boolean;
}

/**
 * Applies one answer. The item's own module moves most; other modules that
 * share its domain move a little, because evidence about "designing secure
 * architectures" is partial evidence about every module that teaches it.
 */
export function applyOutcome(
  state: PlacementState,
  outcome: PlacementOutcome,
  modules: readonly ModuleInfo[],
): PlacementState {
  const own = outcome.correct ? CORRECT_OWN_MODULE : INCORRECT_OWN_MODULE;
  const neighbour = outcome.correct ? CORRECT_SAME_DOMAIN : INCORRECT_SAME_DOMAIN;

  const scores = { ...state.scores };
  for (const module of modules) {
    if (scores[module.slug] === undefined) continue;
    if (module.slug === outcome.module) {
      scores[module.slug] = clamp(scores[module.slug]! + own);
    } else if (module.domains.includes(outcome.domain)) {
      scores[module.slug] = clamp(scores[module.slug]! + neighbour);
    }
  }

  const probes = { ...state.probes };
  probes[outcome.module] = (probes[outcome.module] ?? 0) + 1;

  return { scores, probes, asked: [...state.asked, outcome.itemId] };
}

/**
 * §F1 step 4 — pick the module whose score is closest to 50 (the most
 * uncertain) and that has been probed fewest times. Probe count is the primary
 * key so the diagnostic spreads out before it drills in; distance from 50
 * breaks the tie; module number breaks that, so selection is deterministic.
 */
export function selectNextModule(state: PlacementState, candidates: readonly ModuleInfo[]): string | null {
  const eligible = candidates.filter((m) => state.scores[m.slug] !== undefined);
  if (eligible.length === 0) return null;

  let best: ModuleInfo | null = null;
  let bestKey: [number, number, number] = [Infinity, Infinity, Infinity];

  for (const module of eligible) {
    const probes = state.probes[module.slug] ?? 0;
    const uncertainty = Math.abs((state.scores[module.slug] ?? SEED_SCORE) - SEED_SCORE);
    const key: [number, number, number] = [probes, uncertainty, module.number];
    if (key[0] < bestKey[0] || (key[0] === bestKey[0] && (key[1] < bestKey[1] || (key[1] === bestKey[1] && key[2] < bestKey[2])))) {
      best = module;
      bestKey = key;
    }
  }

  return best?.slug ?? null;
}

export function isComplete(state: PlacementState, length: number = PLACEMENT_LENGTH): boolean {
  return state.asked.length >= length;
}

export function progress(state: PlacementState, length: number = PLACEMENT_LENGTH): number {
  return Math.min(1, state.asked.length / length);
}

/* ───────────────────────────── the result ────────────────────────── */

export interface PlacementRecommendation {
  /** Ordered "recommended for you" — weakest and earliest first. */
  order: string[];
  /** The single module to open first. */
  startAt: string | null;
  /** Modules already at or above the ready threshold. */
  strengths: string[];
  /** Modules below it, weakest first. */
  gaps: string[];
  /** One sentence a human would actually say. */
  summary: string;
}

export function recommend(state: PlacementState, modules: readonly ModuleInfo[]): PlacementRecommendation {
  const scored = modules
    .filter((m) => state.scores[m.slug] !== undefined)
    .map((m) => ({ ...m, score: state.scores[m.slug]! }));

  if (scored.length === 0) {
    return { order: [], startAt: null, strengths: [], gaps: [], summary: 'Nothing to place against yet.' };
  }

  const gaps = scored.filter((m) => m.score < READY_THRESHOLD).sort((a, b) => a.score - b.score || a.number - b.number);
  const strengths = scored.filter((m) => m.score >= READY_THRESHOLD).sort((a, b) => b.score - a.score);

  /**
   * Ordering rule: weakest first, but a module you are weak on is worth less
   * if its prerequisite is also weak — so within the gaps we keep curriculum
   * order for anything within 10 points of each other.
   */
  const order = [...scored]
    .sort((a, b) => {
      if (Math.abs(a.score - b.score) <= 10) return a.number - b.number;
      return a.score - b.score;
    })
    .map((m) => m.slug);

  const startAt = gaps[0]?.slug ?? order[0] ?? null;

  let summary: string;
  if (gaps.length === 0) {
    summary = 'You are solid across everything we probed — start anywhere, or go straight to the hard drills.';
  } else if (strengths.length === 0) {
    summary = `Start at the beginning. ${gaps[0]!.title} is the weakest of what we probed.`;
  } else {
    const named = strengths.slice(0, 2).map((m) => m.title);
    summary = `You can skim ${named.join(' and ')}. Start with ${gaps[0]!.title} — that is where the gap is.`;
  }

  return { order, startAt, strengths: strengths.map((m) => m.slug), gaps: gaps.map((m) => m.slug), summary };
}

/** §F1 step 5 — persist the scores as the learner's initial mastery rows. */
export function toMasteryRows(
  state: PlacementState,
  modules: readonly ModuleInfo[],
): { scope: 'module' | 'domain'; key: string; score: number; attempts: number }[] {
  const rows: { scope: 'module' | 'domain'; key: string; score: number; attempts: number }[] = [];

  for (const module of modules) {
    const score = state.scores[module.slug];
    if (score === undefined) continue;
    rows.push({
      scope: 'module',
      key: module.slug,
      score: Math.round(score * 100) / 100,
      attempts: state.probes[module.slug] ?? 0,
    });
  }

  // A domain score is the mean of the modules that teach it, so the dashboard
  // has something honest to show before any drill has been run.
  const byDomain = new Map<DomainId, number[]>();
  for (const module of modules) {
    const score = state.scores[module.slug];
    if (score === undefined) continue;
    for (const domain of module.domains) {
      byDomain.set(domain, [...(byDomain.get(domain) ?? []), score]);
    }
  }
  for (const [domain, scores] of byDomain) {
    const mean = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    rows.push({ scope: 'domain', key: domain, score: Math.round(mean * 100) / 100, attempts: 0 });
  }

  return rows;
}
