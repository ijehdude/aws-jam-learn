import { describe, expect, it } from 'vitest';
import {
  ANCHOR_COUNT,
  CORRECT_OWN_MODULE,
  CORRECT_SAME_DOMAIN,
  INCORRECT_OWN_MODULE,
  PLACEMENT_LENGTH,
  READY_THRESHOLD,
  applyOutcome,
  initialPlacementState,
  isComplete,
  progress,
  recommend,
  selectNextModule,
  toMasteryRows,
  type ModuleInfo,
} from '@/lib/placement';
import { SEED_SCORE } from '@/lib/mastery';

const MODULES: ModuleInfo[] = [
  { slug: 'fundamentals', number: 1, title: 'Architecting Fundamentals Review', domains: ['resilient', 'performant'] },
  { slug: 'account-security', number: 2, title: 'Account Security', domains: ['secure'] },
  { slug: 'networking-1', number: 3, title: 'Networking, Part 1', domains: ['secure', 'resilient'] },
  { slug: 'compute', number: 4, title: 'Compute', domains: ['performant', 'cost'] },
  { slug: 'storage', number: 5, title: 'Storage', domains: ['cost', 'performant'] },
];

const SLUGS = MODULES.map((m) => m.slug);

describe('initialPlacementState', () => {
  it('seeds every module at 50 with no probes', () => {
    const state = initialPlacementState(SLUGS);
    expect(Object.values(state.scores)).toEqual(SLUGS.map(() => SEED_SCORE));
    expect(Object.values(state.probes).every((p) => p === 0)).toBe(true);
    expect(state.asked).toEqual([]);
  });
});

describe('applyOutcome', () => {
  it('moves the item\'s own module most and same-domain modules a little', () => {
    const state = applyOutcome(
      initialPlacementState(SLUGS),
      { itemId: 'i1', module: 'networking-1', domain: 'secure', correct: true },
      MODULES,
    );
    expect(state.scores['networking-1']).toBe(SEED_SCORE + CORRECT_OWN_MODULE);
    // account-security also teaches `secure`.
    expect(state.scores['account-security']).toBe(SEED_SCORE + CORRECT_SAME_DOMAIN);
    // compute does not.
    expect(state.scores.compute).toBe(SEED_SCORE);
  });

  it('penalises harder than it rewards', () => {
    const state = applyOutcome(
      initialPlacementState(SLUGS),
      { itemId: 'i1', module: 'compute', domain: 'cost', correct: false },
      MODULES,
    );
    expect(state.scores.compute).toBe(SEED_SCORE + INCORRECT_OWN_MODULE);
    expect(state.scores.storage).toBe(SEED_SCORE - 5);
    expect(Math.abs(INCORRECT_OWN_MODULE)).toBeGreaterThan(CORRECT_OWN_MODULE);
  });

  it('clamps to 0 and 100', () => {
    let state = initialPlacementState(SLUGS);
    for (let i = 0; i < 20; i += 1) {
      state = applyOutcome(state, { itemId: `i${i}`, module: 'compute', domain: 'cost', correct: true }, MODULES);
    }
    expect(state.scores.compute).toBe(100);

    let low = initialPlacementState(SLUGS);
    for (let i = 0; i < 20; i += 1) {
      low = applyOutcome(low, { itemId: `j${i}`, module: 'compute', domain: 'cost', correct: false }, MODULES);
    }
    expect(low.scores.compute).toBe(0);
  });

  it('counts probes and records the item', () => {
    const state = applyOutcome(
      initialPlacementState(SLUGS),
      { itemId: 'i1', module: 'storage', domain: 'cost', correct: true },
      MODULES,
    );
    expect(state.probes.storage).toBe(1);
    expect(state.asked).toEqual(['i1']);
  });

  it('ignores an outcome for a module not in the run', () => {
    const state = applyOutcome(
      initialPlacementState(['compute']),
      { itemId: 'i1', module: 'databases', domain: 'resilient', correct: true },
      MODULES,
    );
    expect(state.scores.compute).toBe(SEED_SCORE);
    expect(state.probes.databases).toBe(1);
  });
});

describe('selectNextModule', () => {
  it('spreads across modules before drilling in', () => {
    let state = initialPlacementState(SLUGS);
    const picked: string[] = [];
    for (let i = 0; i < SLUGS.length; i += 1) {
      const next = selectNextModule(state, MODULES)!;
      picked.push(next);
      state = applyOutcome(state, { itemId: `i${i}`, module: next, domain: 'secure', correct: true }, MODULES);
    }
    // Every module probed once before any is probed twice.
    expect(new Set(picked).size).toBe(SLUGS.length);
  });

  it('prefers the module closest to 50 once probe counts are level', () => {
    const state = initialPlacementState(SLUGS);
    state.probes = Object.fromEntries(SLUGS.map((s) => [s, 1]));
    state.scores = {
      fundamentals: 90,
      'account-security': 52,
      'networking-1': 20,
      compute: 70,
      storage: 30,
    };
    expect(selectNextModule(state, MODULES)).toBe('account-security');
  });

  it('breaks a full tie by curriculum order, so selection is deterministic', () => {
    const state = initialPlacementState(SLUGS);
    expect(selectNextModule(state, MODULES)).toBe('fundamentals');
    expect(selectNextModule(state, MODULES)).toBe('fundamentals');
  });

  it('returns null when nothing is eligible', () => {
    expect(selectNextModule(initialPlacementState([]), MODULES)).toBeNull();
    expect(selectNextModule(initialPlacementState(SLUGS), [])).toBeNull();
  });
});

describe('length', () => {
  it('runs to twenty items with five anchors', () => {
    expect(ANCHOR_COUNT).toBe(5);
    expect(PLACEMENT_LENGTH).toBe(20);

    let state = initialPlacementState(SLUGS);
    expect(isComplete(state)).toBe(false);
    expect(progress(state)).toBe(0);

    for (let i = 0; i < PLACEMENT_LENGTH; i += 1) {
      state = applyOutcome(state, { itemId: `i${i}`, module: 'compute', domain: 'cost', correct: true }, MODULES);
    }
    expect(isComplete(state)).toBe(true);
    expect(progress(state)).toBe(1);
  });
});

describe('recommend', () => {
  it('sends a strong learner past what they know', () => {
    const state = initialPlacementState(SLUGS);
    state.scores = {
      fundamentals: 92,
      'account-security': 88,
      'networking-1': 30,
      compute: 80,
      storage: 75,
    };
    const result = recommend(state, MODULES);
    expect(result.startAt).toBe('networking-1');
    expect(result.gaps).toEqual(['networking-1']);
    expect(result.strengths).toContain('fundamentals');
    expect(result.summary).toMatch(/You can skim/);
    expect(result.summary).toContain('Networking, Part 1');
  });

  it('sends a beginner to the beginning', () => {
    const state = initialPlacementState(SLUGS);
    state.scores = { fundamentals: 25, 'account-security': 30, 'networking-1': 28, compute: 32, storage: 35 };
    const result = recommend(state, MODULES);
    expect(result.startAt).toBe('fundamentals');
    expect(result.strengths).toEqual([]);
    expect(result.summary).toMatch(/Start at the beginning/);
  });

  it('tells someone who is solid everywhere that they are', () => {
    const state = initialPlacementState(SLUGS);
    state.scores = Object.fromEntries(SLUGS.map((s) => [s, 90]));
    const result = recommend(state, MODULES);
    expect(result.gaps).toEqual([]);
    expect(result.summary).toMatch(/solid across everything/);
  });

  it('keeps curriculum order between modules of similar strength', () => {
    const state = initialPlacementState(SLUGS);
    state.scores = { fundamentals: 44, 'account-security': 40, 'networking-1': 42, compute: 90, storage: 92 };
    // All three weak modules are within 10 points, so they stay in order.
    expect(recommend(state, MODULES).order.slice(0, 3)).toEqual([
      'fundamentals',
      'account-security',
      'networking-1',
    ]);
  });

  it('handles an empty run', () => {
    const result = recommend(initialPlacementState([]), MODULES);
    expect(result.startAt).toBeNull();
    expect(result.summary).toMatch(/Nothing to place against/);
  });

  it('uses the ready threshold to split strengths from gaps', () => {
    const state = initialPlacementState(SLUGS);
    state.scores = Object.fromEntries(SLUGS.map((s, i) => [s, i === 0 ? READY_THRESHOLD : READY_THRESHOLD - 1]));
    const result = recommend(state, MODULES);
    expect(result.strengths).toEqual(['fundamentals']);
    expect(result.gaps).toHaveLength(4);
  });
});

describe('toMasteryRows', () => {
  it('emits one row per module plus a mean per domain', () => {
    const state = initialPlacementState(SLUGS);
    state.scores = { fundamentals: 80, 'account-security': 60, 'networking-1': 40, compute: 20, storage: 100 };
    state.probes = { fundamentals: 4, 'account-security': 4, 'networking-1': 4, compute: 4, storage: 4 };

    const rows = toMasteryRows(state, MODULES);
    const modules = rows.filter((r) => r.scope === 'module');
    const domains = rows.filter((r) => r.scope === 'domain');

    expect(modules).toHaveLength(5);
    expect(modules.find((r) => r.key === 'compute')).toMatchObject({ score: 20, attempts: 4 });

    // `secure` is taught by account-security (60) and networking-1 (40).
    expect(domains.find((r) => r.key === 'secure')!.score).toBe(50);
    // `cost` is taught by compute (20) and storage (100).
    expect(domains.find((r) => r.key === 'cost')!.score).toBe(60);
    expect(domains.every((r) => r.attempts === 0)).toBe(true);
  });

  it('skips modules that were never part of the run', () => {
    const rows = toMasteryRows(initialPlacementState(['compute']), MODULES);
    expect(rows.filter((r) => r.scope === 'module')).toHaveLength(1);
  });
});
