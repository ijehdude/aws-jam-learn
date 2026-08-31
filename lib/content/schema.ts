import { z } from 'zod';

/**
 * Authoritative content schemas (PRD §8). Every file under /content is parsed
 * through these before it is allowed anywhere near a page or an API route.
 */

export const DOMAIN_IDS = ['secure', 'resilient', 'performant', 'cost'] as const;
export const domainId = z.enum(DOMAIN_IDS);
export type DomainId = z.infer<typeof domainId>;

export const difficulty = z.enum(['easy', 'medium', 'hard']);
export type Difficulty = z.infer<typeof difficulty>;

export const ITEM_TYPES = ['mcq', 'multi', 'scenario', 'tradeoff', 'ordering', 'hotspot', 'fill'] as const;
export const itemType = z.enum(ITEM_TYPES);
export type ItemType = z.infer<typeof itemType>;

/** The constraint a `tradeoff` item is decided by. */
export const priority = z.enum(['cost', 'latency', 'rpo', 'rto', 'blast-radius', 'operational-effort']);

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be kebab-case');

/* ─────────────────────────── module.yaml ─────────────────────────── */

export const moduleMetaSchema = z
  .object({
    slug,
    number: z.number().int().min(0).max(15),
    title: z.string().min(1),
    frame: z.string().min(1),
    estimatedMinutes: z.number().int().positive(),
    objectives: z.array(z.string().min(1)).min(1),
    domains: z.array(domainId).min(1),
    concepts: z.array(slug).min(1),
    prerequisites: z.array(slug).default([]),
  })
  .strict();
export type ModuleMeta = z.infer<typeof moduleMetaSchema>;

/* ──────────────────────── assessment items ───────────────────────── */

const optionSchema = z
  .object({
    id: z.string().min(1),
    text: z.string().min(1),
    correct: z.boolean().default(false),
    why: z.string().min(1),
    /**
     * REQUIRED on every incorrect option (PRD §4 beat 3, enforced by the
     * content lint). "Under what different constraint would this wrong
     * answer have been right?" — this field is the product.
     */
    constraint_flip: z.string().min(1).optional(),
  })
  .strict();
export type ItemOption = z.infer<typeof optionSchema>;

const referenceSchema = z
  .object({ label: z.string().min(1), url: z.string().url() })
  .strict();

/* ── `ordering` — arrange steps into the one sequence that is correct ── */

const orderingStepSchema = z
  .object({
    id: z.string().min(1),
    text: z.string().min(1),
    /** Why this step sits where it does. Shown in the feedback walkthrough. */
    why: z.string().min(1),
  })
  .strict();
export type OrderingStep = z.infer<typeof orderingStepSchema>;

/* ── `hotspot` — click the flawed component in a rendered diagram ── */

const hotspotRegionSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    /** Clickable box, in the target diagram's own viewBox units. */
    x: z.number(),
    y: z.number(),
    w: z.number().positive(),
    h: z.number().positive(),
    correct: z.boolean().default(false),
    why: z.string().min(1),
    constraint_flip: z.string().min(1).optional(),
  })
  .strict();
export type HotspotRegion = z.infer<typeof hotspotRegionSchema>;

/* ── `fill` — type an exact value: CIDR maths, RPO/RTO, port numbers ── */

const fillAnswerSchema = z
  .object({
    /** Every spelling that counts as correct. Compared after normalisation. */
    accept: z.array(z.string().min(1)).min(1),
    /** Shown under the input before the learner answers, e.g. "a /24 prefix". */
    placeholder: z.string().min(1).optional(),
    /** Near-misses worth catching by name, with their own correction. */
    nearMisses: z
      .array(
        z
          .object({
            value: z.string().min(1),
            why: z.string().min(1),
            constraint_flip: z.string().min(1).optional(),
          })
          .strict(),
      )
      .default([]),
  })
  .strict();
export type FillAnswer = z.infer<typeof fillAnswerSchema>;

export const itemSchema = z
  .object({
    id: z.string().min(1),
    type: itemType,
    module: slug,
    domain: domainId,
    concepts: z.array(slug).min(1),
    difficulty,
    priority: priority.optional(),
    stem: z.string().min(1),

    /** `mcq` | `multi` | `scenario` | `tradeoff` */
    options: z.array(optionSchema).min(2).optional(),

    /** `ordering` — listed in the correct sequence. */
    steps: z.array(orderingStepSchema).min(3).optional(),

    /** `hotspot` — the diagram to render, plus its clickable regions. */
    diagram: slug.optional(),
    regions: z.array(hotspotRegionSchema).min(2).optional(),

    /** `fill` */
    answer: fillAnswerSchema.optional(),
    /** `fill` — a short unit or format hint rendered beside the input. */
    unit: z.string().min(1).optional(),

    explanation: z.string().min(1),

    /**
     * Item-level constraint flip. Required by the content lint on item types
     * that have no distractor options to hang one off — `ordering`, `hotspot`
     * and `fill`. Beat 3 of the loop applies to every item type, not just the
     * ones that happen to have four options.
     */
    constraint_flip: z.string().min(1).optional(),

    reference: z.array(referenceSchema).default([]),
    variants: z.number().int().min(0).max(5).default(0),
  })
  .strict();
export type Item = z.infer<typeof itemSchema>;

/**
 * What the client is allowed to see before it submits (AD1 / §9).
 * `correct`, `why`, `constraint_flip` and `explanation` are stripped.
 */
export type PublicItemOption = { id: string; text: string };
export type PublicOrderingStep = { id: string; text: string };
export type PublicHotspotRegion = { id: string; label: string; x: number; y: number; w: number; h: number };

export type PublicItem = {
  id: string;
  type: ItemType;
  module: string;
  domain: DomainId;
  concepts: string[];
  difficulty: Difficulty;
  priority?: z.infer<typeof priority>;
  stem: string;
  options?: PublicItemOption[];
  /** Shuffled — the authored order is the answer key. */
  steps?: PublicOrderingStep[];
  diagram?: string;
  regions?: PublicHotspotRegion[];
  placeholder?: string;
  unit?: string;
};

/**
 * Deterministic shuffle. `ordering` items must not ship in their answer order,
 * but the arrangement has to be stable across a re-render and across the server
 * and client, so it is seeded from the item id rather than Math.random.
 */
function seededShuffle<T>(input: T[], seed: string): T[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  const out = [...input];
  for (let i = out.length - 1; i > 0; i -= 1) {
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    const j = hash % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Options are shuffled on the way to the client, deterministically per item.
 *
 * Authors naturally write the correct answer first and then invent
 * distractors, which left the entire Phase 1 bank with its answer at position
 * `a` — a learner could have scored 100% by always picking the first option.
 * Shuffling at serve time fixes the whole bank at once and keeps every future
 * item honest without asking authors to remember. Ids are preserved, so
 * grading and the answer key are untouched; the UI numbers options by their
 * display position rather than by id, so nothing on screen contradicts itself.
 */
export function toPublicItem(item: Item): PublicItem {
  const pub: PublicItem = {
    id: item.id,
    type: item.type,
    module: item.module,
    domain: item.domain,
    concepts: item.concepts,
    difficulty: item.difficulty,
    stem: item.stem,
  };
  if (item.priority) pub.priority = item.priority;
  if (item.options) {
    pub.options = seededShuffle(
      item.options.map((o) => ({ id: o.id, text: o.text })),
      `${item.id}:options`,
    );
  }
  if (item.steps) {
    pub.steps = seededShuffle(
      item.steps.map((s) => ({ id: s.id, text: s.text })),
      item.id,
    );
  }
  if (item.diagram) pub.diagram = item.diagram;
  if (item.regions) {
    pub.regions = item.regions.map((r) => ({ id: r.id, label: r.label, x: r.x, y: r.y, w: r.w, h: r.h }));
  }
  if (item.answer?.placeholder) pub.placeholder = item.answer.placeholder;
  if (item.unit) pub.unit = item.unit;
  return pub;
}

/* ────────────────────────── checkpoint.yaml ──────────────────────── */

export const checkpointSchema = z
  .object({
    module: slug,
    title: z.string().min(1),
    passScore: z.number().int().min(0).max(100).default(70),
    items: z.array(z.string().min(1)).min(1),
  })
  .strict();
export type Checkpoint = z.infer<typeof checkpointSchema>;

/* ───────────────────────────── lab.yaml ──────────────────────────── */

const labStepBase = { id: z.string().min(1), title: z.string().min(1) };

const instructionStep = z
  .object({ ...labStepBase, kind: z.literal('instruction'), body: z.string().min(1), expected: z.string().min(1) })
  .strict();

const choiceStep = z
  .object({
    ...labStepBase,
    kind: z.literal('choice'),
    body: z.string().min(1),
    options: z
      .array(
        z
          .object({
            id: z.string().min(1),
            text: z.string().min(1),
            correct: z.boolean().default(false),
            correction: z.string().min(1),
          })
          .strict(),
      )
      .min(2),
  })
  .strict();

const inspectStep = z
  .object({
    ...labStepBase,
    kind: z.literal('inspect'),
    body: z.string().min(1),
    artifact: z.object({ lang: z.enum(['json', 'yaml', 'bash', 'text']), content: z.string().min(1) }).strict(),
    question: z.string().min(1),
    options: z
      .array(
        z
          .object({
            id: z.string().min(1),
            text: z.string().min(1),
            correct: z.boolean().default(false),
            correction: z.string().min(1),
          })
          .strict(),
      )
      .min(2),
  })
  .strict();

/** A `build` step hands control to one of the three purpose-built canvases (F4). */
const buildStep = z
  .object({
    ...labStepBase,
    kind: z.literal('build'),
    body: z.string().min(1),
    canvas: z.enum(['vpc-designer', 'tier-builder', 'event-pipeline']),
    target: z.record(z.unknown()),
  })
  .strict();

const takeawayStep = z
  .object({
    ...labStepBase,
    kind: z.literal('takeaway'),
    body: z.string().min(1),
    snippet: z.object({ lang: z.enum(['yaml', 'json', 'bash']), filename: z.string().min(1), content: z.string().min(1) }).strict(),
  })
  .strict();

export const labStepSchema = z.discriminatedUnion('kind', [
  instructionStep,
  choiceStep,
  inspectStep,
  buildStep,
  takeawayStep,
]);
export type LabStep = z.infer<typeof labStepSchema>;

export const labSchema = z
  .object({
    module: slug,
    title: z.string().min(1),
    intro: z.string().min(1),
    estimatedMinutes: z.number().int().positive(),
    steps: z.array(labStepSchema).min(1),
  })
  .strict();
export type Lab = z.infer<typeof labSchema>;

/* ─────────────────────── concepts & services ─────────────────────── */

// PRD-AMBIGUITY: §8 lint rule 2 requires a "concept registry" but never says
// where it lives. Simplest option: one file next to services.yaml.
export const conceptSchema = z
  .object({
    id: slug,
    label: z.string().min(1),
    blurb: z.string().min(1),
    service: slug.optional(),
  })
  .strict();
export const conceptRegistrySchema = z.object({ concepts: z.array(conceptSchema).min(1) }).strict();
export type Concept = z.infer<typeof conceptSchema>;

export const serviceSchema = z
  .object({
    slug,
    name: z.string().min(1),
    oneLiner: z.string().min(1),
    chooseWhen: z.array(z.string().min(1)).min(1),
    avoidWhen: z.array(z.string().min(1)).min(1),
    concepts: z.array(slug).min(1),
  })
  .strict();
export const serviceRegistrySchema = z.object({ services: z.array(serviceSchema).min(1) }).strict();
export type Service = z.infer<typeof serviceSchema>;

/* ───────────────────────── lesson frontmatter ────────────────────── */

export const lessonFrontmatterSchema = z
  .object({
    slug,
    title: z.string().min(1),
    summary: z.string().min(1),
    estimatedMinutes: z.number().int().positive(),
    concepts: z.array(slug).min(1),
  })
  .strict();
export type LessonFrontmatter = z.infer<typeof lessonFrontmatterSchema>;

/* ────────────────────── forge challenges (§F5) ───────────────────── */

const challengeOptionSchema = z
  .object({
    id: z.string().min(1),
    text: z.string().min(1),
    correct: z.boolean().default(false),
    why: z.string().min(1),
    constraint_flip: z.string().min(1).optional(),
  })
  .strict();

/**
 * Hints cost points: the first is -10%, the second -25%, and revealing the
 * solution scores nothing but still teaches (§F5). The penalties live in
 * lib/forge so the scoring stays a pure function.
 */
const challengeHintSchema = z
  .object({
    text: z.string().min(1),
  })
  .strict();

export const challengeTaskSchema = z
  .object({
    id: z.string().min(1),
    prompt: z.string().min(1),
    /** Evidence the learner is given for this task — logs, config, a table. */
    artifact: z
      .object({
        label: z.string().min(1),
        lang: z.enum(['json', 'yaml', 'bash', 'text']),
        content: z.string().min(1),
      })
      .strict()
      .optional(),
    options: z.array(challengeOptionSchema).min(2),
    points: z.number().int().min(1).default(10),
    hints: z.array(challengeHintSchema).max(2).default([]),
    /** Shown after the task is answered, whatever the answer was. */
    debrief: z.string().min(1),
  })
  .strict();
export type ChallengeTask = z.infer<typeof challengeTaskSchema>;

export const challengeSchema = z
  .object({
    id: slug,
    title: z.string().min(1),
    domain: domainId,
    difficulty,
    /** The situation, in the second person. Not a definition. */
    brief: z.string().min(1),
    timeLimitSeconds: z.number().int().min(60).max(7200).default(1500),
    concepts: z.array(slug).min(1),
    modules: z.array(slug).min(1),
    tasks: z.array(challengeTaskSchema).min(3).max(5),
    /** The reference architecture, for the side-by-side debrief diff. */
    reference: z
      .object({
        summary: z.string().min(1),
        decisions: z.array(z.object({ label: z.string().min(1), choice: z.string().min(1) }).strict()).min(1),
      })
      .strict(),
    reference_links: z.array(referenceSchema).default([]),
  })
  .strict();
export type Challenge = z.infer<typeof challengeSchema>;

/** What the client may see before it answers — no keys, no hints unbought. */
export type PublicChallengeTask = {
  id: string;
  prompt: string;
  artifact?: { label: string; lang: 'json' | 'yaml' | 'bash' | 'text'; content: string };
  options: { id: string; text: string }[];
  points: number;
  hintCount: number;
};

export type PublicChallenge = {
  id: string;
  title: string;
  domain: DomainId;
  difficulty: Difficulty;
  brief: string;
  timeLimitSeconds: number;
  concepts: string[];
  modules: string[];
  maxPoints: number;
  tasks: PublicChallengeTask[];
};

export function toPublicChallenge(challenge: Challenge): PublicChallenge {
  return {
    id: challenge.id,
    title: challenge.title,
    domain: challenge.domain,
    difficulty: challenge.difficulty,
    brief: challenge.brief,
    timeLimitSeconds: challenge.timeLimitSeconds,
    concepts: challenge.concepts,
    modules: challenge.modules,
    maxPoints: challenge.tasks.reduce((sum, t) => sum + t.points, 0),
    tasks: challenge.tasks.map((task) => ({
      id: task.id,
      prompt: task.prompt,
      ...(task.artifact ? { artifact: task.artifact } : {}),
      options: seededShuffle(
        task.options.map((o) => ({ id: o.id, text: o.text })),
        `${challenge.id}:${task.id}`,
      ),
      points: task.points,
      hintCount: task.hints.length,
    })),
  };
}

/* ─────────────────────── placement diagnostic ────────────────────── */

export const placementConfigSchema = z
  .object({
    length: z.number().int().min(5).max(60).default(20),
    anchors: z
      .array(
        z
          .object({
            id: z.string().min(1),
            probes: z.union([domainId, z.literal('general')]),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
export type PlacementConfig = z.infer<typeof placementConfigSchema>;

/* ──────────────────────── curriculum manifest ────────────────────── */

export const curriculumModuleSchema = z
  .object({
    slug,
    number: z.number().int().min(0).max(15),
    title: z.string().min(1),
    kind: z.enum(['orientation', 'teaching', 'capstone', 'forge']),
    status: z.enum(['authored', 'planned']),
    phase: z.number().int().min(1).max(5),
    blurb: z.string().min(1),
  })
  .strict();
export type CurriculumModule = z.infer<typeof curriculumModuleSchema>;

export const curriculumSchema = z
  .object({
    domains: z
      .array(
        z.object({ id: domainId, name: z.string().min(1), weight: z.number().positive() }).strict(),
      )
      .length(4),
    modules: z.array(curriculumModuleSchema).min(1),
  })
  .strict();
export type Curriculum = z.infer<typeof curriculumSchema>;
