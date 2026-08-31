/**
 * AI layer configuration (PRD §F7, §12).
 *
 * The whole layer is optional. Every helper here answers "is this available?"
 * before anything else happens, because the acceptance criterion for Phase 3
 * is that removing ANTHROPIC_API_KEY leaves the app fully functional with no
 * error states — not degraded-with-a-red-banner, but genuinely fine.
 */

export const AI_ROUTES = ['explain', 'variant', 'coach', 'debrief'] as const;
export type AiRoute = (typeof AI_ROUTES)[number];

/** Per-user rate limits (§12). Sliding windows, counted in Postgres. */
export const RATE_LIMITS: Record<AiRoute, { perHour?: number; perDay?: number }> = {
  explain: { perHour: 30, perDay: 150 },
  variant: { perHour: 20 },
  coach: { perDay: 10 },
  debrief: { perDay: 20 },
};

/** Which model each route uses. Ids come from env, never from code (§F7). */
export function modelFor(route: AiRoute): string {
  const cheap = process.env.AI_MODEL_CHEAP ?? 'claude-haiku-4-5-20251001';
  const primary = process.env.AI_MODEL_PRIMARY ?? 'claude-sonnet-5';
  return route === 'variant' ? cheap : primary;
}

export function dailyTokenBudget(): number {
  const raw = Number.parseInt(process.env.AI_DAILY_TOKEN_BUDGET ?? '', 10);
  return Number.isFinite(raw) && raw > 0 ? raw : 2_000_000;
}

export function isAiConfigured(): boolean {
  return (process.env.ANTHROPIC_API_KEY ?? '').length > 0;
}

/** Free-text from a learner is capped hard before it reaches a prompt (§12). */
export const MAX_FREE_TEXT = 500;

/**
 * The single message shown whenever AI is unavailable — key absent, budget
 * exhausted, rate limit reached, or the provider erroring. It is deliberately
 * unalarming: the seeded content is the product, and the AI layer is a bonus.
 */
export const UNAVAILABLE_MESSAGE =
  'AI help is resting. Everything else — lessons, drills, labs and the review queue — works exactly as normal.';
