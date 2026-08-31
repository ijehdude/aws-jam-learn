import { describe, expect, it } from 'vitest';
import {
  INTERVALS_DAYS,
  SECONDS_PER_REVIEW_ITEM,
  SESSION_CAP,
  estimatedMinutes,
  isCleanCorrect,
  isDue,
  nextInterval,
  schedule,
  scheduleFor,
  selectDue,
  shouldEnqueue,
  type ReviewState,
} from '@/lib/srs';

const DAY = 86_400_000;
const NOW = new Date(Date.UTC(2026, 5, 1, 12, 0, 0));
const daysFrom = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY);

const state = (overrides: Partial<ReviewState> = {}): ReviewState => ({
  itemId: 'net1-cidr-usable-01',
  dueAt: NOW,
  intervalD: 1,
  lapses: 0,
  ...overrides,
});

describe('isCleanCorrect / shouldEnqueue', () => {
  it.each([
    [{ correct: true, usedHint: false }, true, false],
    [{ correct: true, usedHint: true }, false, true],
    [{ correct: false, usedHint: false }, false, true],
    [{ correct: false, usedHint: true }, false, true],
  ])('%o', (graded, clean, enqueue) => {
    expect(isCleanCorrect(graded)).toBe(clean);
    expect(shouldEnqueue(graded)).toBe(enqueue);
  });
});

describe('nextInterval', () => {
  it('walks the published ladder', () => {
    expect(nextInterval(1)).toBe(3);
    expect(nextInterval(3)).toBe(7);
    expect(nextInterval(7)).toBe(16);
    expect(nextInterval(16)).toBe(35);
  });

  it('caps at the last rung', () => {
    expect(nextInterval(35)).toBe(35);
  });

  it('snaps an off-ladder interval up to the next rung', () => {
    expect(nextInterval(4)).toBe(7);
    expect(nextInterval(0)).toBe(1);
    expect(nextInterval(99)).toBe(35);
  });

  it('exposes the ladder the PRD specifies', () => {
    expect([...INTERVALS_DAYS]).toEqual([1, 3, 7, 16, 35]);
  });
});

describe('schedule', () => {
  it('does not queue an item answered cleanly for the first time', () => {
    expect(schedule(null, { correct: true, usedHint: false }, NOW)).toBeNull();
  });

  it('queues a missed item at one day and counts the lapse', () => {
    const next = schedule(null, { correct: false, usedHint: false }, NOW);
    expect(next).not.toBeNull();
    expect(next!.intervalD).toBe(1);
    expect(next!.lapses).toBe(1);
    expect(daysFrom(NOW, next!.dueAt)).toBe(1);
  });

  it('queues a correct-after-hint item without counting a lapse', () => {
    const next = schedule(null, { correct: true, usedHint: true }, NOW);
    expect(next!.intervalD).toBe(1);
    expect(next!.lapses).toBe(0);
  });

  it('advances the interval on a clean correct', () => {
    const next = schedule(state({ intervalD: 3 }), { correct: true, usedHint: false }, NOW);
    expect(next!.intervalD).toBe(7);
    expect(daysFrom(NOW, next!.dueAt)).toBe(7);
    expect(next!.lapses).toBe(0);
  });

  it('resets to one day and increments lapses on a miss', () => {
    const next = schedule(state({ intervalD: 16, lapses: 2 }), { correct: false, usedHint: false }, NOW);
    expect(next!.intervalD).toBe(1);
    expect(next!.lapses).toBe(3);
    expect(daysFrom(NOW, next!.dueAt)).toBe(1);
  });

  it('resets a queued item on a hinted correct without counting a lapse', () => {
    const next = schedule(state({ intervalD: 16, lapses: 2 }), { correct: true, usedHint: true }, NOW);
    expect(next!.intervalD).toBe(1);
    expect(next!.lapses).toBe(2);
  });

  it('climbs the whole ladder over five clean correct answers', () => {
    let current = schedule(null, { correct: false, usedHint: false }, NOW);
    const seen: number[] = [current!.intervalD];
    for (let i = 0; i < 5; i += 1) {
      current = schedule(current, { correct: true, usedHint: false }, NOW);
      seen.push(current!.intervalD);
    }
    expect(seen).toEqual([1, 3, 7, 16, 35, 35]);
  });
});

describe('scheduleFor', () => {
  it('keeps the item id attached', () => {
    expect(scheduleFor('abc', null, { correct: false, usedHint: false }, NOW)!.itemId).toBe('abc');
  });

  it('returns null when the item does not belong in the queue', () => {
    expect(scheduleFor('abc', null, { correct: true, usedHint: false }, NOW)).toBeNull();
  });
});

describe('selectDue', () => {
  const rows: ReviewState[] = [
    state({ itemId: 'a', dueAt: new Date(NOW.getTime() - 3 * DAY) }),
    state({ itemId: 'b', dueAt: new Date(NOW.getTime() - 1 * DAY) }),
    state({ itemId: 'c', dueAt: new Date(NOW.getTime() + 1 * DAY) }),
  ];

  it('returns only due rows, oldest first', () => {
    expect(selectDue(rows, NOW).map((r) => r.itemId)).toEqual(['a', 'b']);
  });

  it('treats an exactly-now due date as due', () => {
    expect(isDue(state({ dueAt: NOW }), NOW)).toBe(true);
    expect(isDue(state({ dueAt: new Date(NOW.getTime() + 1) }), NOW)).toBe(false);
  });

  it('caps a session at twenty items by default', () => {
    const many = Array.from({ length: 40 }, (_, i) =>
      state({ itemId: `i${i}`, dueAt: new Date(NOW.getTime() - i * 1000) }),
    );
    expect(selectDue(many, NOW)).toHaveLength(SESSION_CAP);
    expect(selectDue(many, NOW, 5)).toHaveLength(5);
  });
});

describe('estimatedMinutes', () => {
  it('never promises less than a minute for a non-empty queue', () => {
    expect(estimatedMinutes(1)).toBe(1);
  });

  it('scales with the per-item planning number', () => {
    expect(estimatedMinutes(20)).toBe(Math.round((20 * SECONDS_PER_REVIEW_ITEM) / 60));
  });
});
