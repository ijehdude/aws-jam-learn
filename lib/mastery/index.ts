/**
 * Mastery scoring (PRD §F6). Pure: no I/O, no clock reads, no randomness.
 * Callers pass `now` in explicitly.
 */
import type { DomainId, Difficulty } from '@/lib/content/schema';

export const DIFFICULTY_WEIGHT: Record<Difficulty, number> = { easy: 70, medium: 85, hard: 100 };

/** SAA-C03 domain weighting, used for the readiness ring (§F8.1). */
export const DOMAIN_WEIGHTS: Record<DomainId, number> = {
  secure: 0.3,
  resilient: 0.26,
  performant: 0.24,
  cost: 0.2,
};

export const DOMAIN_LABELS: Record<DomainId, string> = {
  secure: 'Design Secure Architectures',
  resilient: 'Design Resilient Architectures',
  performant: 'Design High-Performing Architectures',
  cost: 'Design Cost-Optimized Architectures',
};

export const MASTERY_MIN = 0;
export const MASTERY_MAX = 100;
export const DECAY_FLOOR = 20;
export const DECAY_PERIOD_DAYS = 7;
export const SEED_SCORE = 50;

export type Band = 'Fragile' | 'Developing' | 'Solid' | 'Sharp';

export const BANDS: ReadonlyArray<{ band: Band; min: number; max: number; blurb: string }> = [
  { band: 'Fragile', min: 0, max: 39, blurb: 'Needs a first pass, not a review.' },
  { band: 'Developing', min: 40, max: 64, blurb: 'The shape is there; the edges are not.' },
  { band: 'Solid', min: 65, max: 84, blurb: 'Reliable under normal constraints.' },
  { band: 'Sharp', min: 85, max: 100, blurb: 'Holds up under awkward constraints.' },
];

export function clamp(score: number): number {
  return Math.min(MASTERY_MAX, Math.max(MASTERY_MIN, score));
}

export function band(score: number): Band {
  const clamped = clamp(score);
  if (clamped >= 85) return 'Sharp';
  if (clamped >= 65) return 'Solid';
  if (clamped >= 40) return 'Developing';
  return 'Fragile';
}

export function bandBlurb(score: number): string {
  const name = band(score);
  return BANDS.find((b) => b.band === name)!.blurb;
}

/** outcome = 1 (correct, no hint) | 0.6 (correct after hint) | 0 (incorrect) */
export function outcomeValue(graded: { correct: boolean; usedHint: boolean }): number {
  if (!graded.correct) return 0;
  return graded.usedHint ? 0.6 : 1;
}

/** α = 0.18 for the first 10 attempts, 0.08 thereafter. */
export function alphaFor(priorAttempts: number): number {
  return priorAttempts < 10 ? 0.18 : 0.08;
}

export interface MasteryInput {
  previous: number;
  priorAttempts: number;
  difficulty: Difficulty;
  correct: boolean;
  usedHint: boolean;
}

/**
 * PRD-AMBIGUITY: §F6 prints the update as
 *   mastery_new = mastery_old + α * (outcome * difficultyWeight - mastery_old/100)
 * Taken literally the two terms are on different scales (0–100 against 0–1), so
 * an incorrect answer moves the score by α * -0.5 ≈ -0.09 points and mastery
 * only ever ratchets upward — which contradicts G3 ("scores that move with
 * evidence") and the Phase 2 acceptance test that wants a weak-cost profile to
 * read as weak. We implement the dimensionally consistent EWMA the formula is
 * plainly reaching for (`- mastery_old`), which is also the standard form.
 * Flagged to the owner as a spec deviation rather than a silent fix.
 */
export function nextMastery(input: MasteryInput): number {
  const alpha = alphaFor(input.priorAttempts);
  const target = outcomeValue(input) * DIFFICULTY_WEIGHT[input.difficulty];
  return clamp(input.previous + alpha * (target - input.previous));
}

const MS_PER_DAY = 86_400_000;

/** 1 point per 7 whole days of inactivity, floored at 20. Never raises a score. */
export function applyDecay(score: number, lastUpdatedAt: Date, now: Date): number {
  const days = Math.floor((now.getTime() - lastUpdatedAt.getTime()) / MS_PER_DAY);
  if (days < DECAY_PERIOD_DAYS) return clamp(score);
  const penalty = Math.floor(days / DECAY_PERIOD_DAYS);
  const decayed = clamp(score) - penalty;
  if (clamp(score) <= DECAY_FLOOR) return clamp(score);
  return Math.max(DECAY_FLOOR, decayed);
}

/** Weighted readiness across the four domains. Missing domains seed at 50. */
export function readiness(domainScores: Partial<Record<DomainId, number>>): number {
  let total = 0;
  for (const [domain, weight] of Object.entries(DOMAIN_WEIGHTS) as [DomainId, number][]) {
    total += clamp(domainScores[domain] ?? SEED_SCORE) * weight;
  }
  return Math.round(total * 100) / 100;
}

/**
 * Plain-language verdict for the dashboard, e.g.
 * "Solid on resilience, fragile on cost optimisation."
 */
const SHORT_DOMAIN: Record<DomainId, string> = {
  secure: 'security',
  resilient: 'resilience',
  performant: 'performance',
  cost: 'cost optimisation',
};

export function verdict(domainScores: Partial<Record<DomainId, number>>): string {
  const entries = (Object.keys(DOMAIN_WEIGHTS) as DomainId[]).map((d) => ({
    domain: d,
    score: clamp(domainScores[d] ?? SEED_SCORE),
  }));
  const sorted = [...entries].sort((a, b) => b.score - a.score);
  const best = sorted[0]!;
  const worst = sorted[sorted.length - 1]!;
  if (best.score === worst.score) {
    return `Evenly ${band(best.score).toLowerCase()} across all four domains.`;
  }
  return `${band(best.score)} on ${SHORT_DOMAIN[best.domain]}, ${band(
    worst.score,
  ).toLowerCase()} on ${SHORT_DOMAIN[worst.domain]}.`;
}
