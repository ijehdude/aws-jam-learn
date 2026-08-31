import { describe, expect, it } from 'vitest';
import type { Item } from '@/lib/content/schema';
import {
  MalformedResponseError,
  UnsupportedItemTypeError,
  buildFeedback,
  correctIdsOf,
  grade,
  gradeMultiChoice,
  gradeSingleChoice,
  isGradable,
  normaliseFill,
  requireOptions,
} from '@/lib/grading';

const base: Omit<Item, 'type' | 'options'> = {
  id: 'test-01',
  module: 'networking-1',
  domain: 'secure',
  concepts: ['nacl'],
  difficulty: 'medium',
  stem: 'A stem.',
  explanation: 'Because scope and semantics decide the layer.',
  reference: [{ label: 'VPC network ACLs', url: 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html' }],
  variants: 0,
};

const mcq: Item = {
  ...base,
  type: 'mcq',
  options: [
    { id: 'a', text: 'NACL', correct: true, why: 'Subnet-scoped and supports deny.' },
    { id: 'b', text: 'Security group', correct: false, why: 'Allow-only.', constraint_flip: 'If you were permitting rather than blocking.' },
    { id: 'c', text: 'Route table', correct: false, why: 'Destinations, not sources.', constraint_flip: 'If you were blocking an outbound destination.' },
    { id: 'd', text: 'WAF', correct: false, why: 'Attaches to an ALB, not a subnet.', constraint_flip: 'If an ALB sat in front of it.' },
  ],
};

const multi: Item = {
  ...base,
  id: 'test-multi',
  type: 'multi',
  stem: 'Select the TWO true statements.',
  options: [
    { id: 'a', text: 'Ordered rules', correct: true, why: 'True of NACLs.' },
    { id: 'b', text: 'Explicit deny', correct: true, why: 'True of NACLs.' },
    { id: 'c', text: 'Stateful', correct: false, why: 'That is a security group.', constraint_flip: 'If the question asked about security groups.' },
  ],
};

const tradeoff: Item = { ...mcq, id: 'test-tradeoff', type: 'tradeoff', priority: 'cost' };
const scenario: Item = { ...mcq, id: 'test-scenario', type: 'scenario' };
const noOptions: Item = { ...base, id: 'test-bare', type: 'mcq' };

describe('requireOptions / correctIdsOf', () => {
  it('returns the option list', () => {
    expect(requireOptions(mcq)).toHaveLength(4);
    expect(correctIdsOf(mcq)).toEqual(['a']);
    expect(correctIdsOf(multi).sort()).toEqual(['a', 'b']);
  });

  it('throws when an item has no options to grade against', () => {
    expect(() => requireOptions(noOptions)).toThrow(MalformedResponseError);
    expect(() => requireOptions({ ...noOptions, options: [] } as Item)).toThrow(MalformedResponseError);
  });
});

describe('gradeSingleChoice', () => {
  it('accepts the correct option', () => {
    expect(gradeSingleChoice(mcq, { choice: 'a' })).toEqual({ correct: true, selected: ['a'], correctIds: ['a'] });
  });

  it('rejects a distractor', () => {
    expect(gradeSingleChoice(mcq, { choice: 'c' }).correct).toBe(false);
  });

  it('rejects a malformed payload', () => {
    expect(() => gradeSingleChoice(mcq, null)).toThrow(MalformedResponseError);
    expect(() => gradeSingleChoice(mcq, {})).toThrow(MalformedResponseError);
    expect(() => gradeSingleChoice(mcq, { choice: '' })).toThrow(MalformedResponseError);
    expect(() => gradeSingleChoice(mcq, { choice: 7 })).toThrow(MalformedResponseError);
  });

  it('rejects an option id that does not exist on the item', () => {
    expect(() => gradeSingleChoice(mcq, { choice: 'z' })).toThrow(/does not exist/);
  });

  it('is false when the item somehow has no single correct option', () => {
    const twoCorrect: Item = {
      ...mcq,
      options: mcq.options!.map((o) => ({ ...o, correct: o.id === 'a' || o.id === 'b' })),
    };
    expect(gradeSingleChoice(twoCorrect, { choice: 'a' }).correct).toBe(false);
  });
});

describe('gradeMultiChoice', () => {
  it('requires the exact set', () => {
    expect(gradeMultiChoice(multi, { choices: ['a', 'b'] }).correct).toBe(true);
    expect(gradeMultiChoice(multi, { choices: ['b', 'a'] }).correct).toBe(true);
    expect(gradeMultiChoice(multi, { choices: ['a'] }).correct).toBe(false);
    expect(gradeMultiChoice(multi, { choices: ['a', 'b', 'c'] }).correct).toBe(false);
    expect(gradeMultiChoice(multi, { choices: [] }).correct).toBe(false);
  });

  it('de-duplicates before comparing', () => {
    const result = gradeMultiChoice(multi, { choices: ['a', 'a', 'b'] });
    expect(result.selected).toEqual(['a', 'b']);
    expect(result.correct).toBe(true);
  });

  it('rejects a malformed payload', () => {
    expect(() => gradeMultiChoice(multi, null)).toThrow(MalformedResponseError);
    expect(() => gradeMultiChoice(multi, {})).toThrow(MalformedResponseError);
    expect(() => gradeMultiChoice(multi, { choices: 'a' })).toThrow(MalformedResponseError);
    expect(() => gradeMultiChoice(multi, { choices: [1] })).toThrow(MalformedResponseError);
    expect(() => gradeMultiChoice(multi, { choices: ['zz'] })).toThrow(/does not exist/);
  });
});

describe('grade', () => {
  it('routes the Phase 1 item types', () => {
    expect(grade(mcq, { choice: 'a' }).correct).toBe(true);
    expect(grade(tradeoff, { choice: 'a' }).correct).toBe(true);
    expect(grade(scenario, { choice: 'a' }).correct).toBe(true);
    expect(grade(multi, { choices: ['a', 'b'] }).correct).toBe(true);
  });

  it('carries the item type on the error', () => {
    try {
      grade({ ...mcq, type: 'sortable' as unknown as Item['type'] }, { choice: 'a' });
      expect.unreachable('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(UnsupportedItemTypeError);
      expect((error as UnsupportedItemTypeError).itemType).toBe('sortable');
    }
  });
});

describe('buildFeedback', () => {
  it('renders all three blocks and never a bare "Correct!"', () => {
    const feedback = buildFeedback(mcq, grade(mcq, { choice: 'c' }));

    expect(feedback.correct).toBe(false);
    expect(feedback.explanation).toBe(base.explanation);

    const distractors = feedback.options.filter((o) => !o.correct);
    expect(distractors).toHaveLength(3);
    // Block 2: why each distractor loses. Block 3: when it would have won.
    for (const option of distractors) {
      expect(option.why.length).toBeGreaterThan(0);
      expect(option.constraintFlip).toBeTruthy();
    }
    expect(feedback.options.find((o) => o.id === 'c')!.selected).toBe(true);
    expect(feedback.options.find((o) => o.id === 'a')!.correct).toBe(true);
    expect(feedback.reference).toEqual(base.reference);
  });

  it('still explains a correct answer', () => {
    const feedback = buildFeedback(mcq, grade(mcq, { choice: 'a' }));
    expect(feedback.correct).toBe(true);
    expect(feedback.options.filter((o) => o.constraintFlip)).toHaveLength(3);
  });

  it('omits constraintFlip on a correct option', () => {
    const feedback = buildFeedback(multi, grade(multi, { choices: ['a', 'b'] }));
    expect(feedback.options.find((o) => o.id === 'a')!.constraintFlip).toBeUndefined();
  });
});

/* ───────────────────── Phase 2 item types ───────────────────── */

const ordering: Item = {
  ...base,
  id: 'test-ordering',
  type: 'ordering',
  stem: 'Arrange the policy evaluation steps.',
  constraint_flip:
    'If an explicit allow could override an explicit deny, the order would not matter — which is exactly why it cannot.',
  steps: [
    { id: 's1', text: 'Evaluate explicit deny', why: 'An explicit deny ends evaluation immediately.' },
    { id: 's2', text: 'Evaluate SCPs', why: 'Organizations boundaries are applied before identity policies.' },
    { id: 's3', text: 'Evaluate identity policies', why: 'Only reached when nothing above has denied.' },
  ],
};

const hotspot: Item = {
  ...base,
  id: 'test-hotspot',
  type: 'hotspot',
  stem: 'Click the component that breaks this design.',
  diagram: 'multi-tier-vpc',
  constraint_flip: 'In a development VPC a single shared NAT gateway is the sensible default.',
  regions: [
    { id: 'nat', label: 'NAT gateway in the private subnet', x: 10, y: 10, w: 40, h: 20, correct: true, why: 'It has no route to the internet gateway.' },
    { id: 'igw', label: 'Internet gateway', x: 60, y: 10, w: 40, h: 20, correct: false, why: 'One per VPC is correct.', constraint_flip: 'If it were missing entirely, this would be the fault.' },
  ],
};

const fill: Item = {
  ...base,
  id: 'test-fill',
  type: 'fill',
  stem: 'How many usable addresses does a /26 subnet provide?',
  unit: 'addresses',
  constraint_flip: 'On an on-premises VLAN the answer would be 62 — AWS reserves three more.',
  answer: {
    accept: ['59'],
    placeholder: 'a whole number',
    nearMisses: [
      { value: '62', why: 'That is the on-premises answer: 64 minus network and broadcast.', constraint_flip: 'Correct on your own switching gear, where AWS takes nothing.' },
      { value: '64', why: 'That is the block size, before any reservations.' },
    ],
  },
};

describe('gradeOrdering', () => {
  it('accepts the authored sequence', () => {
    const result = grade(ordering, { order: ['s1', 's2', 's3'] });
    expect(result.correct).toBe(true);
    expect(result.correctOrder).toEqual(['s1', 's2', 's3']);
  });

  it('rejects any other sequence', () => {
    expect(grade(ordering, { order: ['s2', 's1', 's3'] }).correct).toBe(false);
  });

  it('rejects malformed input', () => {
    expect(() => grade(ordering, {})).toThrow(MalformedResponseError);
    expect(() => grade(ordering, { order: 's1' })).toThrow(MalformedResponseError);
    expect(() => grade(ordering, { order: [1, 2, 3] })).toThrow(MalformedResponseError);
    expect(() => grade(ordering, { order: ['s1', 's9', 's3'] })).toThrow(/does not exist/);
    expect(() => grade(ordering, { order: ['s1', 's1', 's3'] })).toThrow(/twice/);
    expect(() => grade(ordering, { order: ['s1', 's2'] })).toThrow(/expects all 3 steps/);
    expect(() => grade({ ...ordering, steps: undefined }, { order: [] })).toThrow(/no steps to order/);
  });

  it('reports where every step actually belonged', () => {
    const feedback = buildFeedback(ordering, grade(ordering, { order: ['s3', 's2', 's1'] }));
    expect(feedback.steps).toHaveLength(3);
    expect(feedback.steps![0]).toMatchObject({ id: 's1', correctIndex: 0, submittedIndex: 2, inPlace: false });
    expect(feedback.steps![1]).toMatchObject({ id: 's2', correctIndex: 1, submittedIndex: 1, inPlace: true });
    // Beat 3 applies to ordering too, via the item-level flip.
    expect(feedback.constraintFlip).toMatch(/explicit allow could override/);
  });
});

describe('gradeHotspot', () => {
  it('accepts the flawed component', () => {
    expect(grade(hotspot, { choice: 'nat' }).correct).toBe(true);
  });

  it('rejects a healthy component', () => {
    expect(grade(hotspot, { choice: 'igw' }).correct).toBe(false);
  });

  it('rejects malformed input', () => {
    expect(() => grade(hotspot, {})).toThrow(MalformedResponseError);
    expect(() => grade(hotspot, { choice: '' })).toThrow(MalformedResponseError);
    expect(() => grade(hotspot, { choice: 7 })).toThrow(MalformedResponseError);
    expect(() => grade(hotspot, { choice: 'ghost' })).toThrow(/does not exist/);
    expect(() => grade({ ...hotspot, regions: undefined }, { choice: 'nat' })).toThrow(/no regions/);
  });

  it('renders regions through the same three-block contract as options', () => {
    const feedback = buildFeedback(hotspot, grade(hotspot, { choice: 'igw' }));
    expect(feedback.options).toHaveLength(2);
    const wrong = feedback.options.find((o) => o.id === 'igw')!;
    expect(wrong.selected).toBe(true);
    expect(wrong.constraintFlip).toBeTruthy();
  });
});

describe('gradeFill', () => {
  it('accepts the exact value', () => {
    expect(grade(fill, { text: '59' }).correct).toBe(true);
  });

  it('is forgiving about presentation and strict about the value', () => {
    for (const text of ['59', ' 59 ', '59.', '\t59\n']) {
      expect(grade(fill, { text }).correct, text).toBe(true);
    }
    for (const text of ['58', '60', '', 'fifty-nine']) {
      expect(grade(fill, { text }).correct, text).toBe(false);
    }
  });

  it('strips thousands separators before comparing', () => {
    const big: Item = { ...fill, id: 'test-fill-big', answer: { accept: ['65536'], nearMisses: [] } };
    expect(grade(big, { text: '65,536' }).correct).toBe(true);
    expect(grade(big, { text: '65_536' }).correct).toBe(true);
  });

  it('matches case-insensitively', () => {
    const words: Item = { ...fill, id: 'test-fill-words', answer: { accept: ['Multi-AZ'], nearMisses: [] } };
    expect(grade(words, { text: 'multi-az' }).correct).toBe(true);
  });

  it('rejects malformed input', () => {
    expect(() => grade(fill, {})).toThrow(MalformedResponseError);
    expect(() => grade(fill, { text: 12 })).toThrow(MalformedResponseError);
    expect(() => grade({ ...fill, answer: undefined }, { text: '59' })).toThrow(/no answer key/);
  });

  it('names the near-miss the author anticipated', () => {
    const feedback = buildFeedback(fill, grade(fill, { text: '62' }));
    expect(feedback.fill?.nearMiss?.why).toMatch(/on-premises answer/);
    expect(feedback.fill?.nearMiss?.constraintFlip).toMatch(/your own switching gear/);
  });

  it('omits the near-miss block for an unanticipated answer', () => {
    const feedback = buildFeedback(fill, grade(fill, { text: '17' }));
    expect(feedback.fill?.nearMiss).toBeUndefined();
    expect(feedback.fill?.accepted).toEqual(['59']);
  });

  it('carries a near-miss with no constraint flip', () => {
    const feedback = buildFeedback(fill, grade(fill, { text: '64' }));
    expect(feedback.fill?.nearMiss?.value).toBe('64');
    expect(feedback.fill?.nearMiss?.constraintFlip).toBeUndefined();
  });

  it('normalises whitespace runs', () => {
    expect(normaliseFill('  Multi   AZ  ')).toBe('multi az');
  });
});

describe('grade — registry', () => {
  it('has a grader for every declared item type', () => {
    for (const type of ['mcq', 'multi', 'scenario', 'tradeoff', 'ordering', 'hotspot', 'fill'] as const) {
      expect(isGradable(type)).toBe(true);
    }
  });

  it('surfaces an unknown type as UnsupportedItemTypeError rather than crashing', () => {
    const bogus = { ...mcq, type: 'diagram-drag' as unknown as Item['type'] };
    expect(() => grade(bogus, { choice: 'a' })).toThrow(UnsupportedItemTypeError);
    expect(isGradable('diagram-drag' as unknown as Item['type'])).toBe(false);
  });
});

describe('buildFeedback — invariants', () => {
  it('refuses to build ordering feedback from a mismatched result', () => {
    const result = grade(ordering, { order: ['s1', 's2', 's3'] });
    expect(() => buildFeedback({ ...ordering, steps: undefined }, result)).toThrow(MalformedResponseError);
    expect(() => buildFeedback(ordering, { ...result, submittedOrder: undefined })).toThrow(
      MalformedResponseError,
    );
  });

  it('refuses to build fill feedback from a mismatched result', () => {
    const result = grade(fill, { text: '59' });
    expect(() => buildFeedback({ ...fill, answer: undefined }, result)).toThrow(MalformedResponseError);
    expect(() => buildFeedback(fill, { ...result, submittedText: undefined })).toThrow(
      MalformedResponseError,
    );
  });

  it('refuses to build hotspot feedback without regions', () => {
    const result = grade(hotspot, { choice: 'nat' });
    expect(() => buildFeedback({ ...hotspot, regions: undefined }, result)).toThrow(/no regions/);
  });
});
