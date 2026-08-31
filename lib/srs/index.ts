/**
 * Spaced repetition — SM-2 lite (PRD §F6). Pure: no I/O, `now` is injected.
 */

export const INTERVALS_DAYS = [1, 3, 7, 16, 35] as const;
export const SESSION_CAP = 20;
/** Rough planning number used for the "~M min" estimate on the home screen. */
export const SECONDS_PER_REVIEW_ITEM = 45;

const MS_PER_DAY = 86_400_000;

export interface ReviewState {
  itemId: string;
  dueAt: Date;
  intervalD: number;
  lapses: number;
}

export interface GradedOutcome {
  correct: boolean;
  usedHint: boolean;
}

/** A clean correct is the only outcome that advances an interval. */
export function isCleanCorrect(graded: GradedOutcome): boolean {
  return graded.correct && !graded.usedHint;
}

/** Every incorrect item, and every correct-with-hint item, enters the queue. */
export function shouldEnqueue(graded: GradedOutcome): boolean {
  return !isCleanCorrect(graded);
}

export function nextInterval(currentIntervalD: number): number {
  const idx = INTERVALS_DAYS.indexOf(currentIntervalD as (typeof INTERVALS_DAYS)[number]);
  if (idx === -1) {
    // Interval not on the ladder (hand-edited or migrated row): step to the
    // first ladder value strictly greater than it, else cap at the last.
    const next = INTERVALS_DAYS.find((i) => i > currentIntervalD);
    return next ?? INTERVALS_DAYS[INTERVALS_DAYS.length - 1]!;
  }
  return INTERVALS_DAYS[Math.min(idx + 1, INTERVALS_DAYS.length - 1)]!;
}

function due(now: Date, intervalD: number): Date {
  return new Date(now.getTime() + intervalD * MS_PER_DAY);
}

/**
 * Returns the row the review queue should hold after this attempt, or `null`
 * when the item should not be (or should no longer be) tracked.
 *
 * PRD-AMBIGUITY: §F6 says "a miss resets to 1d" but does not say what a
 * correct-with-hint does to an item already on the ladder. Simplest rule that
 * matches the spirit (only unaided recall counts as progress): anything that
 * is not a clean correct resets the interval to 1d; `lapses` increments only
 * on an actually incorrect answer.
 */
export function schedule(
  current: ReviewState | null,
  graded: GradedOutcome,
  now: Date,
): ReviewState | null {
  if (!current) {
    if (!shouldEnqueue(graded)) return null;
    return { itemId: '', dueAt: due(now, 1), intervalD: 1, lapses: graded.correct ? 0 : 1 };
  }

  if (isCleanCorrect(graded)) {
    const interval = nextInterval(current.intervalD);
    return { ...current, intervalD: interval, dueAt: due(now, interval) };
  }

  return {
    ...current,
    intervalD: 1,
    dueAt: due(now, 1),
    lapses: current.lapses + (graded.correct ? 0 : 1),
  };
}

/** Convenience wrapper that keeps the item id attached. */
export function scheduleFor(
  itemId: string,
  current: ReviewState | null,
  graded: GradedOutcome,
  now: Date,
): ReviewState | null {
  const next = schedule(current, graded, now);
  return next ? { ...next, itemId } : null;
}

export function isDue(state: ReviewState, now: Date): boolean {
  return state.dueAt.getTime() <= now.getTime();
}

/** Due items, oldest-due first, capped at 20 per session. */
export function selectDue(states: ReviewState[], now: Date, cap: number = SESSION_CAP): ReviewState[] {
  return states
    .filter((s) => isDue(s, now))
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
    .slice(0, cap);
}

export function estimatedMinutes(count: number): number {
  return Math.max(1, Math.round((count * SECONDS_PER_REVIEW_ITEM) / 60));
}
