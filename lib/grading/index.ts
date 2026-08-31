/**
 * Item grading (PRD §F3, AD1/AD3). Pure: no I/O, no network, no clock.
 * The server is the only place these ever run — answer keys never ship.
 */
import type { Item, ItemOption, ItemType } from '@/lib/content/schema';

export class UnsupportedItemTypeError extends Error {
  readonly itemType: ItemType;
  constructor(itemType: ItemType) {
    super(`No grader implemented for item type "${itemType}"`);
    this.name = 'UnsupportedItemTypeError';
    this.itemType = itemType;
  }
}

export class MalformedResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MalformedResponseError';
  }
}

/** Response shapes, discriminated by item type. */
export type SingleChoiceResponse = { choice: string };
export type MultiChoiceResponse = { choices: string[] };
export type OrderingResponse = { order: string[] };
export type FillResponse = { text: string };
export type ItemResponse =
  | SingleChoiceResponse
  | MultiChoiceResponse
  | OrderingResponse
  | FillResponse;

export interface GradeResult {
  correct: boolean;
  /** Ids the learner picked, normalised and de-duplicated. */
  selected: string[];
  /** The full answer key for this item. */
  correctIds: string[];
  /** `ordering` — the sequence submitted, and the one that was right. */
  submittedOrder?: string[];
  correctOrder?: string[];
  /** `fill` — what was typed, after normalisation. */
  submittedText?: string;
}

/* ─────────────────────────── option helpers ──────────────────────── */

export function requireOptions(item: Item): ItemOption[] {
  if (!item.options || item.options.length === 0) {
    throw new MalformedResponseError(`Item "${item.id}" has no options to grade against`);
  }
  return item.options;
}

export function requireRegions(item: Item) {
  if (!item.regions || item.regions.length === 0) {
    throw new MalformedResponseError(`Item "${item.id}" has no regions`);
  }
  return item.regions;
}

export function correctIdsOf(item: Item): string[] {
  return requireOptions(item)
    .filter((o) => o.correct)
    .map((o) => o.id);
}

function assertKnownIds(item: Item, ids: string[]): void {
  const known = new Set(requireOptions(item).map((o) => o.id));
  for (const id of ids) {
    if (!known.has(id)) {
      throw new MalformedResponseError(`Option "${id}" does not exist on item "${item.id}"`);
    }
  }
}

/* ────────────────────────────── graders ──────────────────────────── */

export function gradeSingleChoice(item: Item, response: unknown): GradeResult {
  if (typeof response !== 'object' || response === null || !('choice' in response)) {
    throw new MalformedResponseError(`Expected { choice } for item "${item.id}"`);
  }
  const choice = (response as SingleChoiceResponse).choice;
  if (typeof choice !== 'string' || choice.length === 0) {
    throw new MalformedResponseError(`Expected a non-empty string choice for item "${item.id}"`);
  }
  assertKnownIds(item, [choice]);
  const correctIds = correctIdsOf(item);
  return { correct: correctIds.length === 1 && correctIds[0] === choice, selected: [choice], correctIds };
}

export function gradeMultiChoice(item: Item, response: unknown): GradeResult {
  if (typeof response !== 'object' || response === null || !('choices' in response)) {
    throw new MalformedResponseError(`Expected { choices } for item "${item.id}"`);
  }
  const raw = (response as MultiChoiceResponse).choices;
  if (!Array.isArray(raw) || raw.some((c) => typeof c !== 'string')) {
    throw new MalformedResponseError(`Expected a string array of choices for item "${item.id}"`);
  }
  const selected = [...new Set(raw)].sort();
  assertKnownIds(item, selected);
  const correctIds = correctIdsOf(item).sort();
  const correct =
    selected.length === correctIds.length && selected.every((id, i) => id === correctIds[i]);
  return { correct, selected, correctIds };
}

export function gradeOrdering(item: Item, response: unknown): GradeResult {
  const steps = item.steps;
  if (!steps || steps.length === 0) {
    throw new MalformedResponseError(`Item "${item.id}" has no steps to order`);
  }
  if (typeof response !== 'object' || response === null || !('order' in response)) {
    throw new MalformedResponseError(`Expected { order } for item "${item.id}"`);
  }
  const raw = (response as OrderingResponse).order;
  if (!Array.isArray(raw) || raw.some((id) => typeof id !== 'string')) {
    throw new MalformedResponseError(`Expected a string array of step ids for item "${item.id}"`);
  }

  const known = new Set(steps.map((s) => s.id));
  for (const id of raw) {
    if (!known.has(id)) throw new MalformedResponseError(`Step "${id}" does not exist on item "${item.id}"`);
  }
  if (new Set(raw).size !== raw.length) {
    throw new MalformedResponseError(`Item "${item.id}" received a step id twice`);
  }
  if (raw.length !== steps.length) {
    throw new MalformedResponseError(
      `Item "${item.id}" expects all ${steps.length} steps to be placed, got ${raw.length}`,
    );
  }

  // The authored order IS the answer key.
  const correctOrder = steps.map((s) => s.id);
  const correct = raw.every((id, i) => id === correctOrder[i]);
  return { correct, selected: raw, correctIds: correctOrder, submittedOrder: raw, correctOrder };
}

export function gradeHotspot(item: Item, response: unknown): GradeResult {
  const regions = item.regions;
  if (!regions || regions.length === 0) {
    throw new MalformedResponseError(`Item "${item.id}" has no regions to click`);
  }
  if (typeof response !== 'object' || response === null || !('choice' in response)) {
    throw new MalformedResponseError(`Expected { choice } for item "${item.id}"`);
  }
  const choice = (response as SingleChoiceResponse).choice;
  if (typeof choice !== 'string' || choice.length === 0) {
    throw new MalformedResponseError(`Expected a non-empty region id for item "${item.id}"`);
  }
  if (!regions.some((r) => r.id === choice)) {
    throw new MalformedResponseError(`Region "${choice}" does not exist on item "${item.id}"`);
  }
  const correctIds = regions.filter((r) => r.correct).map((r) => r.id);
  return { correct: correctIds.includes(choice), selected: [choice], correctIds };
}

/**
 * Normalisation for typed answers. Deliberately forgiving about presentation
 * — case, surrounding whitespace, thousands separators, a trailing full stop —
 * and strict about the value itself. "251", " 251 " and "251." all pass;
 * "250" does not.
 */
export function normaliseFill(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[,_]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\.$/, '')
    .trim();
}

export function gradeFill(item: Item, response: unknown): GradeResult {
  const answer = item.answer;
  if (!answer) throw new MalformedResponseError(`Item "${item.id}" has no answer key`);
  if (typeof response !== 'object' || response === null || !('text' in response)) {
    throw new MalformedResponseError(`Expected { text } for item "${item.id}"`);
  }
  const text = (response as FillResponse).text;
  if (typeof text !== 'string') {
    throw new MalformedResponseError(`Expected a string for item "${item.id}"`);
  }

  const submitted = normaliseFill(text);
  const accepted = answer.accept.map(normaliseFill);
  const correct = accepted.includes(submitted);
  return {
    correct,
    selected: [submitted],
    correctIds: answer.accept,
    submittedText: submitted,
  };
}

/**
 * All seven item types (§F3). `scenario` is single-choice with a longer stem,
 * so it shares the `mcq` grader; `hotspot` is single-choice over diagram
 * regions rather than text options.
 */
const GRADERS: Record<ItemType, (item: Item, response: unknown) => GradeResult> = {
  mcq: gradeSingleChoice,
  scenario: gradeSingleChoice,
  tradeoff: gradeSingleChoice,
  multi: gradeMultiChoice,
  ordering: gradeOrdering,
  hotspot: gradeHotspot,
  fill: gradeFill,
};

type Grader = (item: Item, response: unknown) => GradeResult;

/**
 * The cast is deliberate. Every declared ItemType has a grader, but items
 * arrive from YAML and a future schema change could add a type before its
 * grader lands — that must surface as a clear 501, not a crash.
 */
export function grade(item: Item, response: unknown): GradeResult {
  const grader = (GRADERS as Partial<Record<ItemType, Grader>>)[item.type];
  if (!grader) throw new UnsupportedItemTypeError(item.type);
  return grader(item, response);
}

export function isGradable(type: ItemType): boolean {
  return (GRADERS as Partial<Record<ItemType, Grader>>)[type] !== undefined;
}

/* ───────────────────────────── feedback ──────────────────────────── */

export interface OptionFeedback {
  id: string;
  text: string;
  correct: boolean;
  selected: boolean;
  why: string;
  /** Present on every incorrect option — the constraint-flip (§F3). */
  constraintFlip?: string;
}

/** `ordering` — where each step actually belonged, and where it was placed. */
export interface StepFeedback {
  id: string;
  text: string;
  why: string;
  /** 0-based position in the correct sequence. */
  correctIndex: number;
  /** Where the learner put it, or -1 if unplaced. */
  submittedIndex: number;
  inPlace: boolean;
}

/** `fill` — what was typed, what would have been accepted. */
export interface FillFeedback {
  submitted: string;
  accepted: string[];
  /** Set when the answer matched a near-miss the author anticipated. */
  nearMiss?: { value: string; why: string; constraintFlip?: string };
}

export interface Feedback {
  correct: boolean;
  selected: string[];
  correctIds: string[];
  explanation: string;
  /**
   * Item-level constraint flip, carried by the item types that have no
   * distractor options to hang one off — `ordering`, `hotspot`, `fill`.
   */
  constraintFlip?: string;
  options: OptionFeedback[];
  steps?: StepFeedback[];
  fill?: FillFeedback;
  reference: { label: string; url: string }[];
}

/**
 * Assembles the three-block feedback contract: why this is right, why each
 * distractor loses, and when the distractor would have won.
 * Never returns a bare "Correct!".
 */
export function buildFeedback(item: Item, result: GradeResult): Feedback {
  const selected = new Set(result.selected);

  const feedback: Feedback = {
    correct: result.correct,
    selected: result.selected,
    correctIds: result.correctIds,
    explanation: item.explanation,
    options: [],
    reference: item.reference,
  };
  if (item.constraint_flip) feedback.constraintFlip = item.constraint_flip;

  if (item.type === 'ordering') {
    const steps = item.steps;
    const submitted = result.submittedOrder;
    // grade() guarantees both; assert rather than fall back silently, so a
    // mismatched item/result pair is loud instead of quietly wrong.
    if (!steps || !submitted) {
      throw new MalformedResponseError(`Cannot build ordering feedback for "${item.id}"`);
    }
    feedback.steps = steps.map((step, correctIndex) => ({
      id: step.id,
      text: step.text,
      why: step.why,
      correctIndex,
      submittedIndex: submitted.indexOf(step.id),
      inPlace: submitted.indexOf(step.id) === correctIndex,
    }));
    return feedback;
  }

  if (item.type === 'fill') {
    const answer = item.answer;
    const submitted = result.submittedText;
    if (!answer || submitted === undefined) {
      throw new MalformedResponseError(`Cannot build fill feedback for "${item.id}"`);
    }
    const nearMiss = answer.nearMisses.find((n) => normaliseFill(n.value) === submitted);
    feedback.fill = {
      submitted,
      accepted: answer.accept,
      ...(nearMiss
        ? {
            nearMiss: {
              value: nearMiss.value,
              why: nearMiss.why,
              ...(nearMiss.constraint_flip ? { constraintFlip: nearMiss.constraint_flip } : {}),
            },
          }
        : {}),
    };
    return feedback;
  }

  // `hotspot` regions behave exactly like options once they are on screen.
  const choices: ItemOption[] =
    item.type === 'hotspot'
      ? requireRegions(item).map((r) => ({
          id: r.id,
          text: r.label,
          correct: r.correct,
          why: r.why,
          ...(r.constraint_flip ? { constraint_flip: r.constraint_flip } : {}),
        }))
      : requireOptions(item);

  feedback.options = choices.map((o) => {
    const fb: OptionFeedback = {
      id: o.id,
      text: o.text,
      correct: o.correct,
      selected: selected.has(o.id),
      why: o.why,
    };
    if (o.constraint_flip) fb.constraintFlip = o.constraint_flip;
    return fb;
  });

  return feedback;
}
