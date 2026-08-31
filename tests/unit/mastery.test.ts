import { describe, expect, it } from 'vitest';
import {
  BANDS,
  DECAY_FLOOR,
  DIFFICULTY_WEIGHT,
  DOMAIN_LABELS,
  DOMAIN_WEIGHTS,
  MASTERY_MAX,
  MASTERY_MIN,
  SEED_SCORE,
  alphaFor,
  applyDecay,
  band,
  bandBlurb,
  clamp,
  nextMastery,
  outcomeValue,
  readiness,
  verdict,
} from '@/lib/mastery';

const DAY = 86_400_000;
const at = (days: number) => new Date(Date.UTC(2026, 0, 1) + days * DAY);

describe('clamp', () => {
  it.each([
    [-10, MASTERY_MIN],
    [0, 0],
    [50, 50],
    [100, 100],
    [140, MASTERY_MAX],
  ])('clamps %d to %d', (input, expected) => {
    expect(clamp(input)).toBe(expected);
  });
});

describe('band', () => {
  it.each([
    [0, 'Fragile'],
    [39, 'Fragile'],
    [40, 'Developing'],
    [64, 'Developing'],
    [65, 'Solid'],
    [84, 'Solid'],
    [85, 'Sharp'],
    [100, 'Sharp'],
    [140, 'Sharp'],
    [-5, 'Fragile'],
  ])('scores %d as %s', (score, expected) => {
    expect(band(score)).toBe(expected);
  });

  it('exposes a blurb for every band', () => {
    for (const entry of BANDS) expect(bandBlurb(entry.min)).toBe(entry.blurb);
  });
});

describe('outcomeValue', () => {
  it.each([
    [{ correct: true, usedHint: false }, 1],
    [{ correct: true, usedHint: true }, 0.6],
    [{ correct: false, usedHint: false }, 0],
    [{ correct: false, usedHint: true }, 0],
  ])('maps %o to %d', (graded, expected) => {
    expect(outcomeValue(graded)).toBe(expected);
  });
});

describe('alphaFor', () => {
  it('uses 0.18 for the first ten attempts and 0.08 after', () => {
    expect(alphaFor(0)).toBe(0.18);
    expect(alphaFor(9)).toBe(0.18);
    expect(alphaFor(10)).toBe(0.08);
    expect(alphaFor(400)).toBe(0.08);
  });
});

describe('nextMastery', () => {
  it('moves toward the difficulty weight on a clean correct', () => {
    const next = nextMastery({
      previous: 50,
      priorAttempts: 0,
      difficulty: 'medium',
      correct: true,
      usedHint: false,
    });
    expect(next).toBeCloseTo(50 + 0.18 * (DIFFICULTY_WEIGHT.medium - 50), 6);
    expect(next).toBeGreaterThan(50);
  });

  it('moves down on an incorrect answer — evidence cuts both ways', () => {
    const next = nextMastery({
      previous: 50,
      priorAttempts: 0,
      difficulty: 'hard',
      correct: false,
      usedHint: false,
    });
    expect(next).toBeCloseTo(41, 6);
    expect(next).toBeLessThan(50);
  });

  it('gives a correct-after-hint partial credit', () => {
    const clean = nextMastery({ previous: 50, priorAttempts: 0, difficulty: 'hard', correct: true, usedHint: false });
    const hinted = nextMastery({ previous: 50, priorAttempts: 0, difficulty: 'hard', correct: true, usedHint: true });
    expect(hinted).toBeLessThan(clean);
    expect(hinted).toBeGreaterThan(50);
  });

  it('slows down after ten attempts', () => {
    const early = nextMastery({ previous: 50, priorAttempts: 3, difficulty: 'easy', correct: true, usedHint: false });
    const late = nextMastery({ previous: 50, priorAttempts: 30, difficulty: 'easy', correct: true, usedHint: false });
    expect(late - 50).toBeLessThan(early - 50);
  });

  it('stays inside 0 and 100', () => {
    expect(nextMastery({ previous: 0, priorAttempts: 0, difficulty: 'easy', correct: false, usedHint: false })).toBe(0);
    expect(
      nextMastery({ previous: 100, priorAttempts: 0, difficulty: 'hard', correct: true, usedHint: false }),
    ).toBeLessThanOrEqual(100);
  });

  it('converges on the difficulty weight under repeated clean correct answers', () => {
    let score = 50;
    for (let i = 0; i < 200; i += 1) {
      score = nextMastery({ previous: score, priorAttempts: i, difficulty: 'medium', correct: true, usedHint: false });
    }
    expect(score).toBeCloseTo(DIFFICULTY_WEIGHT.medium, 1);
  });
});

describe('applyDecay', () => {
  it('does nothing inside one period', () => {
    expect(applyDecay(80, at(0), at(6))).toBe(80);
  });

  it('removes one point per whole week', () => {
    expect(applyDecay(80, at(0), at(7))).toBe(79);
    expect(applyDecay(80, at(0), at(21))).toBe(77);
  });

  it('floors at 20 and never lifts a score already below it', () => {
    expect(applyDecay(22, at(0), at(700))).toBe(DECAY_FLOOR);
    expect(applyDecay(12, at(0), at(700))).toBe(12);
    expect(applyDecay(DECAY_FLOOR, at(0), at(700))).toBe(DECAY_FLOOR);
  });

  it('clamps an out-of-range stored score', () => {
    expect(applyDecay(140, at(0), at(0))).toBe(100);
  });
});

describe('readiness', () => {
  it('weights the four domains to the published split', () => {
    expect(readiness({ secure: 100, resilient: 100, performant: 100, cost: 100 })).toBe(100);
    expect(readiness({ secure: 100, resilient: 0, performant: 0, cost: 0 })).toBeCloseTo(
      DOMAIN_WEIGHTS.secure * 100,
      6,
    );
  });

  it('seeds a missing domain at 50', () => {
    expect(readiness({})).toBe(SEED_SCORE);
  });
});

describe('verdict', () => {
  it('names the strongest and weakest domains in plain language', () => {
    const text = verdict({ secure: 70, resilient: 88, performant: 60, cost: 30 });
    expect(text).toBe('Sharp on resilience, fragile on cost optimisation.');
  });

  it('handles an even profile without inventing a gap', () => {
    expect(verdict({ secure: 70, resilient: 70, performant: 70, cost: 70 })).toBe(
      'Evenly solid across all four domains.',
    );
  });

  it('seeds an unseen domain rather than treating it as zero', () => {
    expect(verdict({ secure: 90 })).toBe('Sharp on security, developing on cost optimisation.');
  });

  it('labels every domain', () => {
    expect(Object.keys(DOMAIN_LABELS).sort()).toEqual(Object.keys(DOMAIN_WEIGHTS).sort());
  });
});

/**
 * Phase 2 acceptance (§14): "dashboard verdict text reads correctly for a
 * synthetic strong-resilience, weak-cost profile."
 */
describe('Phase 2 acceptance — the dashboard verdict', () => {
  const strongResilienceWeakCost = { secure: 62, resilient: 88, performant: 58, cost: 31 };

  it('names resilience as the strength and cost optimisation as the gap', () => {
    expect(verdict(strongResilienceWeakCost)).toBe('Sharp on resilience, fragile on cost optimisation.');
  });

  it('bands each domain the way the bars will render them', () => {
    expect(band(strongResilienceWeakCost.resilient)).toBe('Sharp');
    expect(band(strongResilienceWeakCost.secure)).toBe('Developing');
    expect(band(strongResilienceWeakCost.performant)).toBe('Developing');
    expect(band(strongResilienceWeakCost.cost)).toBe('Fragile');
  });

  it('weights the readiness ring by the SAA-C03 split rather than averaging', () => {
    const weighted = readiness(strongResilienceWeakCost);
    const plainMean = (62 + 88 + 58 + 31) / 4;
    expect(weighted).not.toBeCloseTo(plainMean, 1);
    // secure carries the most weight (0.30), so the result sits nearer it.
    expect(weighted).toBeCloseTo(62 * 0.3 + 88 * 0.26 + 58 * 0.24 + 31 * 0.2, 6);
    expect(band(weighted)).toBe('Developing');
  });

  it('flips the sentence when the profile is inverted', () => {
    expect(verdict({ secure: 30, resilient: 32, performant: 40, cost: 90 })).toBe(
      'Sharp on cost optimisation, fragile on security.',
    );
  });
});
