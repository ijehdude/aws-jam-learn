import { describe, expect, it } from 'vitest';
import type { Challenge } from '@/lib/content/schema';
import {
  HINT_MULTIPLIER,
  MAX_HINT_LEVEL,
  MEDAL_THRESHOLDS,
  TIME_BONUS_CEILING,
  UnknownTaskError,
  decisionDiff,
  findTask,
  formatClock,
  gradeTask,
  hintAt,
  isHintLevel,
  medalFor,
  nextRung,
  remainingSeconds,
  scoreRun,
  scoreTask,
  timeBonus,
  type TaskOutcome,
} from '@/lib/forge';

function challenge(overrides: Partial<Challenge> = {}): Challenge {
  return {
    id: 'test-challenge',
    title: 'Test',
    domain: 'secure',
    difficulty: 'medium',
    brief: 'A situation.',
    timeLimitSeconds: 600,
    concepts: ['vpc'],
    modules: ['networking-1'],
    reference: {
      summary: 'Reference summary.',
      decisions: [
        { label: 'First', choice: 'Do the right thing' },
        { label: 'Second', choice: 'Then the other right thing' },
      ],
    },
    reference_links: [],
    tasks: [
      {
        id: 't1',
        prompt: 'First question?',
        options: [
          { id: 'a', text: 'Right', correct: true, why: 'Because.' },
          { id: 'b', text: 'Wrong', correct: false, why: 'No.', constraint_flip: 'Unless X.' },
        ],
        points: 10,
        hints: [{ text: 'Hint one.' }, { text: 'Hint two.' }],
        debrief: 'Debrief one.',
      },
      {
        id: 't2',
        prompt: 'Second question?',
        options: [
          { id: 'a', text: 'Also right', correct: true, why: 'Yes.' },
          { id: 'b', text: 'Also wrong', correct: false, why: 'No.', constraint_flip: 'Unless Y.' },
        ],
        points: 20,
        hints: [],
        debrief: 'Debrief two.',
      },
    ],
    ...overrides,
  } as Challenge;
}

describe('scoreTask', () => {
  it('awards nothing for an incorrect answer whatever the hint level', () => {
    for (let level = 0; level <= MAX_HINT_LEVEL; level += 1) {
      expect(scoreTask(10, false, level as 0)).toBe(0);
    }
  });

  it('awards full points with no hints', () => {
    expect(scoreTask(10, true, 0)).toBe(10);
  });

  it('applies the -10% and -25% ladder, and zeroes a revealed solution', () => {
    expect(scoreTask(100, true, 1)).toBe(90);
    expect(scoreTask(100, true, 2)).toBe(75);
    expect(scoreTask(100, true, 3)).toBe(0);
  });

  it('rounds to a whole number', () => {
    expect(scoreTask(15, true, 1)).toBe(14); // 13.5 → 14
    expect(Number.isInteger(scoreTask(7, true, 2))).toBe(true);
  });

  it('exposes a monotonically decreasing multiplier ladder', () => {
    for (let i = 1; i < HINT_MULTIPLIER.length; i += 1) {
      expect(HINT_MULTIPLIER[i]!).toBeLessThan(HINT_MULTIPLIER[i - 1]!);
    }
  });
});

describe('isHintLevel', () => {
  it('accepts the four defined levels and nothing else', () => {
    expect([0, 1, 2, 3].every(isHintLevel)).toBe(true);
    expect(isHintLevel(-1)).toBe(false);
    expect(isHintLevel(4)).toBe(false);
    expect(isHintLevel(1.5)).toBe(false);
  });
});

describe('nextRung', () => {
  it('walks the authored hints then offers the reveal', () => {
    expect(nextRung(0, 2)).toBe(1);
    expect(nextRung(1, 2)).toBe(2);
    expect(nextRung(2, 2)).toBe(3);
  });

  it('jumps straight to the reveal when a task has one hint', () => {
    expect(nextRung(0, 1)).toBe(1);
    expect(nextRung(1, 1)).toBe(3);
  });

  it('offers only the reveal when a task has no hints', () => {
    expect(nextRung(0, 0)).toBe(3);
  });

  it('is spent once the solution has been revealed', () => {
    expect(nextRung(3, 2)).toBeNull();
  });
});

describe('timeBonus', () => {
  it('is zero when nothing was earned', () => {
    expect(timeBonus(0, 10, 600)).toBe(0);
  });

  it('is zero when the clock ran out', () => {
    expect(timeBonus(100, 600, 600)).toBe(0);
    expect(timeBonus(100, 900, 600)).toBe(0);
  });

  it('is zero for a nonsensical limit', () => {
    expect(timeBonus(100, 10, 0)).toBe(0);
  });

  it('approaches the ceiling as elapsed time approaches zero', () => {
    expect(timeBonus(100, 0, 600)).toBe(Math.round(100 * TIME_BONUS_CEILING));
  });

  it('scales with the fraction of time left', () => {
    expect(timeBonus(100, 300, 600)).toBe(8); // half the time left → half the ceiling
  });

  it('treats negative elapsed time as zero', () => {
    expect(timeBonus(100, -50, 600)).toBe(15);
  });
});

describe('medalFor', () => {
  it('maps percentages onto the ladder', () => {
    expect(medalFor(100)).toBe('gold');
    expect(medalFor(MEDAL_THRESHOLDS.gold)).toBe('gold');
    expect(medalFor(MEDAL_THRESHOLDS.gold - 1)).toBe('silver');
    expect(medalFor(MEDAL_THRESHOLDS.silver)).toBe('silver');
    expect(medalFor(MEDAL_THRESHOLDS.silver - 1)).toBe('bronze');
    expect(medalFor(MEDAL_THRESHOLDS.bronze)).toBe('bronze');
    expect(medalFor(MEDAL_THRESHOLDS.bronze - 1)).toBe('none');
    expect(medalFor(0)).toBe('none');
  });
});

describe('scoreRun', () => {
  const perfect: TaskOutcome[] = [
    { taskId: 't1', correct: true, points: 10, hintLevel: 0 },
    { taskId: 't2', correct: true, points: 20, hintLevel: 0 },
  ];

  it('sums earned points and reports the parts', () => {
    const run = scoreRun(perfect, 300, 600);
    expect(run.earned).toBe(30);
    expect(run.max).toBe(30);
    expect(run.correctCount).toBe(2);
    expect(run.hintsUsed).toBe(0);
    expect(run.bonus).toBeGreaterThan(0);
  });

  it('caps the reported percentage at 100 even with a bonus', () => {
    expect(scoreRun(perfect, 0, 600).percent).toBe(100);
  });

  it('counts hints across tasks', () => {
    const run = scoreRun(
      [
        { taskId: 't1', correct: true, points: 10, hintLevel: 1 },
        { taskId: 't2', correct: true, points: 20, hintLevel: 2 },
      ],
      600,
      600,
    );
    expect(run.hintsUsed).toBe(3);
    expect(run.earned).toBe(9 + 15);
    expect(run.bonus).toBe(0);
    expect(run.total).toBe(24);
  });

  it('reports zero for an empty run rather than dividing by zero', () => {
    const run = scoreRun([], 60, 600);
    expect(run.percent).toBe(0);
    expect(run.medal).toBe('none');
    expect(run.max).toBe(0);
  });

  it('gives no medal to a run that answered nothing correctly', () => {
    const run = scoreRun(
      [
        { taskId: 't1', correct: false, points: 10, hintLevel: 0 },
        { taskId: 't2', correct: false, points: 20, hintLevel: 0 },
      ],
      120,
      600,
    );
    expect(run.total).toBe(0);
    expect(run.medal).toBe('none');
    expect(run.correctCount).toBe(0);
  });
});

describe('gradeTask', () => {
  it('grades a correct choice and discloses the answer', () => {
    const verdict = gradeTask(challenge(), 't1', 'a');
    expect(verdict.correct).toBe(true);
    expect(verdict.answer.id).toBe('a');
    expect(verdict.chosen.constraintFlip).toBeUndefined();
    expect(verdict.debrief).toBe('Debrief one.');
  });

  it('returns the constraint flip for an incorrect choice', () => {
    const verdict = gradeTask(challenge(), 't1', 'b');
    expect(verdict.correct).toBe(false);
    expect(verdict.chosen.constraintFlip).toBe('Unless X.');
    expect(verdict.answer.id).toBe('a');
  });

  it('throws on an unknown task', () => {
    expect(() => gradeTask(challenge(), 'nope', 'a')).toThrow(UnknownTaskError);
  });

  it('throws on an unknown option', () => {
    expect(() => gradeTask(challenge(), 't1', 'zzz')).toThrow(UnknownTaskError);
  });

  it('throws when no option is marked correct', () => {
    const broken = challenge();
    broken.tasks[0]!.options = broken.tasks[0]!.options.map((o) => ({ ...o, correct: false }));
    expect(() => gradeTask(broken, 't1', 'a')).toThrow(/no-correct-option/);
  });
});

describe('findTask', () => {
  it('returns the task with its answer key intact', () => {
    expect(findTask(challenge(), 't2').points).toBe(20);
  });
});

describe('hintAt', () => {
  it('returns hints one at a time, in order', () => {
    expect(hintAt(challenge(), 't1', 1)).toBe('Hint one.');
    expect(hintAt(challenge(), 't1', 2)).toBe('Hint two.');
  });

  it('returns null outside the available range', () => {
    expect(hintAt(challenge(), 't1', 0)).toBeNull();
    expect(hintAt(challenge(), 't1', 3)).toBeNull();
    expect(hintAt(challenge(), 't2', 1)).toBeNull();
  });
});

describe('decisionDiff', () => {
  it('pairs reference decisions with the learner answers positionally', () => {
    const rows = decisionDiff(challenge(), [
      { taskId: 't1', choiceId: 'a' },
      { taskId: 't2', choiceId: 'b' },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ label: 'First', yours: 'Right', matched: true });
    expect(rows[1]).toMatchObject({ label: 'Second', yours: 'Also wrong', matched: false });
  });

  it('shows an unanswered task as an unmade decision', () => {
    const rows = decisionDiff(challenge(), [{ taskId: 't1', choiceId: 'a' }]);
    expect(rows[1]!.yours).toBeNull();
    expect(rows[1]!.matched).toBe(false);
  });

  it('survives a reference with more decisions than tasks', () => {
    const c = challenge();
    c.reference.decisions.push({ label: 'Third', choice: 'Extra' });
    const rows = decisionDiff(c, []);
    expect(rows).toHaveLength(3);
    expect(rows[2]!.yours).toBeNull();
  });
});

describe('the clock', () => {
  it('floors remaining time at zero', () => {
    expect(remainingSeconds(600, 900)).toBe(0);
    expect(remainingSeconds(600, 100)).toBe(500);
    expect(remainingSeconds(600, -10)).toBe(600);
  });

  it('formats as m:ss', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(9)).toBe('0:09');
    expect(formatClock(90)).toBe('1:30');
    expect(formatClock(1500)).toBe('25:00');
    expect(formatClock(-5)).toBe('0:00');
  });
});
