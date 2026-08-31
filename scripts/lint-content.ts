/**
 * Content lint (PRD §8). Runs in CI and blocks `pnpm build`.
 *
 * Rule 1 is the one that matters: every incorrect option must carry a
 * `constraint_flip`. That single field is what turns a question bank into
 * architecture training, so a missing one fails the build.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DIAGRAM_IDS } from '../content/diagrams/index';
import {
  getAuthoredModuleSlugs,
  getChallenges,
  getCheckpoint,
  getConcepts,
  getCurriculumModules,
  getItemsForModule,
  getLab,
  getLessons,
  getModuleMeta,
  getPlacementConfig,
  getServices,
} from '../lib/content/loader';
import { DOMAIN_IDS } from '../lib/content/schema';

interface Problem {
  rule: number;
  where: string;
  message: string;
}

const errors: Problem[] = [];
const warnings: Problem[] = [];

function fail(rule: number, where: string, message: string) {
  errors.push({ rule, where, message });
}
function warn(rule: number, where: string, message: string) {
  warnings.push({ rule, where, message });
}

const AUTHORED = getAuthoredModuleSlugs();
const CONCEPT_IDS = new Set(getConcepts().map((c) => c.id));
const DOMAINS = new Set<string>(DOMAIN_IDS);
const MODULE_SLUGS = new Set(getCurriculumModules().map((m) => m.slug));

/**
 * Prose that names an option by position — "option (a)", "answer b". Options
 * are shuffled per learner at serve time, so any such reference is wrong on
 * screen. The letter must be parenthesised or followed by punctuation, or
 * ordinary English ("answer a question") trips it.
 */
const LETTER_REFERENCE_RE =
  /\b(?:option|answer|choice)\s+\([a-e]\)|\b(?:option|answer|choice)\s+[a-e](?=\s*[),.;:]|\s*$)|\([a-e]\)\s+(?:is|would|adds|removes|works|fails|keeps|treats|misses)/i;

/* ── rules 1, 2, 4, 5, 6 — assessment items ─────────────────────────── */

const seenItemIds = new Map<string, string>();

for (const moduleSlug of AUTHORED) {
  const items = getItemsForModule(moduleSlug);

  for (const item of items) {
    const where = `content/items/${moduleSlug}.yaml → ${item.id}`;

    // 5. No duplicate item ids. Ids are immutable once merged.
    const previous = seenItemIds.get(item.id);
    if (previous) fail(5, where, `duplicate item id, already defined in ${previous}`);
    seenItemIds.set(item.id, where);

    // 2. module / domain / concepts must all resolve.
    if (!MODULE_SLUGS.has(item.module)) fail(2, where, `unknown module "${item.module}"`);
    if (item.module !== moduleSlug) {
      fail(2, where, `item declares module "${item.module}" but lives in ${moduleSlug}.yaml`);
    }
    if (!DOMAINS.has(item.domain)) fail(2, where, `unknown domain "${item.domain}"`);
    for (const concept of item.concepts) {
      if (!CONCEPT_IDS.has(concept)) {
        fail(2, where, `concept "${concept}" is not in content/reference/concepts.yaml`);
      }
    }

    // 1. Every incorrect option carries a non-empty constraint_flip.
    for (const option of item.options ?? []) {
      if (option.correct) continue;
      if (!option.constraint_flip || option.constraint_flip.trim().length === 0) {
        fail(
          1,
          where,
          `option "${option.id}" is incorrect but has no constraint_flip. Every distractor must answer: under what different constraint would this have been right?`,
        );
      }
    }
    for (const region of item.regions ?? []) {
      if (region.correct) continue;
      if (!region.constraint_flip || region.constraint_flip.trim().length === 0) {
        fail(1, where, `hotspot region "${region.id}" is incorrect but has no constraint_flip`);
      }
    }

    // 1b. Item types with no distractor options must carry the flip at item
    // level. Beat 3 applies to every item type, not only the ones with four
    // options — an ordering item that never says "when would a different
    // sequence be right?" is a memorisation exercise.
    if (['ordering', 'fill'].includes(item.type)) {
      if (!item.constraint_flip || item.constraint_flip.trim().length === 0) {
        fail(
          1,
          where,
          `${item.type} items must carry an item-level constraint_flip — under what different constraint would a different answer have been right?`,
        );
      }
    }

    // 4. Canonical references point at AWS docs only.
    for (const ref of item.reference) {
      let host = '';
      try {
        host = new URL(ref.url).hostname;
      } catch {
        fail(4, where, `reference url "${ref.url}" is not a valid URL`);
        continue;
      }
      if (host !== 'docs.aws.amazon.com') {
        fail(4, where, `reference "${ref.url}" is not on docs.aws.amazon.com`);
      }
    }

    // 6. Shape rules per item type.
    const options = item.options ?? [];
    const correctCount = options.filter((o) => o.correct).length;

    if (item.type === 'mcq') {
      if (options.length !== 4) fail(6, where, `mcq must have exactly 4 options, found ${options.length}`);
      if (correctCount !== 1) fail(6, where, `mcq must have exactly 1 correct option, found ${correctCount}`);
    }
    if (item.type === 'multi') {
      if (correctCount < 2) fail(6, where, `multi must have at least 2 correct options, found ${correctCount}`);
      const statesN = /\b(TWO|THREE|FOUR|two|three|four|\d+)\b/.test(item.stem);
      if (!statesN) fail(6, where, 'multi must state how many options to select in the stem');
    }
    if ((item.type === 'scenario' || item.type === 'tradeoff') && correctCount !== 1) {
      fail(6, where, `${item.type} must have exactly 1 correct option, found ${correctCount}`);
    }
    if (item.type === 'tradeoff' && !item.priority) {
      fail(6, where, 'tradeoff items must declare the `priority` that decides them');
    }
    if (options.length > 0 && new Set(options.map((o) => o.id)).size !== options.length) {
      fail(6, where, 'option ids must be unique within an item');
    }

    // 6c. Options are shuffled at serve time (toPublicItem), so any prose that
    // names a position is guaranteed to be wrong on screen. See
    // LETTER_REFERENCE_RE for why the pattern is as narrow as it is.
    const prose = [
      item.explanation,
      item.constraint_flip ?? '',
      ...(item.options ?? []).flatMap((o) => [o.why, o.constraint_flip ?? '']),
      ...(item.regions ?? []).flatMap((r) => [r.why, r.constraint_flip ?? '']),
      ...(item.steps ?? []).map((st) => st.why),
    ].join(' \n ');
    if (LETTER_REFERENCE_RE.test(prose)) {
      fail(
        6,
        where,
        'item prose refers to an option by letter or position. Options are shuffled when served, so name the option by its content instead.',
      );
    }

    // 6b. Shape rules for the Phase 2 item types.
    if (item.type === 'ordering') {
      if (!item.steps || item.steps.length < 3) {
        fail(6, where, 'ordering items need at least 3 steps, listed in the correct sequence');
      }
      if (item.steps && new Set(item.steps.map((s) => s.id)).size !== item.steps.length) {
        fail(6, where, 'step ids must be unique within an item');
      }
      if (item.options) fail(6, where, 'ordering items must not declare options');
    }

    if (item.type === 'hotspot') {
      if (!item.diagram) fail(6, where, 'hotspot items must name a diagram');
      else if (!DIAGRAM_IDS.includes(item.diagram)) {
        fail(7, where, `diagram "${item.diagram}" is not registered in content/diagrams/index.ts`);
      }
      const regions = item.regions ?? [];
      if (regions.length < 2) fail(6, where, 'hotspot items need at least 2 regions');
      if (regions.filter((r) => r.correct).length !== 1) {
        fail(6, where, 'hotspot items must have exactly 1 correct region');
      }
      if (new Set(regions.map((r) => r.id)).size !== regions.length) {
        fail(6, where, 'region ids must be unique within an item');
      }
      // Regions are positioned as percentages of the diagram box.
      for (const region of regions) {
        if (region.x < 0 || region.y < 0 || region.x + region.w > 100 || region.y + region.h > 100) {
          fail(6, where, `region "${region.id}" falls outside the diagram (values are percentages, 0-100)`);
        }
      }
    }

    if (item.type === 'fill') {
      if (!item.answer) fail(6, where, 'fill items must declare an answer');
      else {
        if (item.answer.accept.length === 0) fail(6, where, 'fill items need at least one accepted value');
        const accepted = new Set(item.answer.accept.map((a) => a.trim().toLowerCase()));
        for (const near of item.answer.nearMisses) {
          if (accepted.has(near.value.trim().toLowerCase())) {
            fail(6, where, `near-miss "${near.value}" is also listed as an accepted answer`);
          }
        }
      }
      if (item.options) fail(6, where, 'fill items must not declare options');
    }

    if (['mcq', 'multi', 'scenario', 'tradeoff'].includes(item.type) && !item.options) {
      fail(6, where, `${item.type} items must declare options`);
    }
  }
}

/* ── rule 3 — module completeness ───────────────────────────────────── */

const MIN_LESSONS = 6;
const MIN_ITEMS = 12;
const MIN_CHECKPOINT_ITEMS = 10;

for (const module of getCurriculumModules()) {
  if (module.status !== 'authored') continue;
  const where = `module ${module.slug}`;

  // Module 15 (forge) is validated against the challenge schema instead.
  if (module.kind === 'forge') continue;

  const lessons = getLessons(module.slug);
  const items = getItemsForModule(module.slug);
  const lab = getLab(module.slug);
  const checkpoint = getCheckpoint(module.slug);

  if (module.kind === 'teaching') {
    getModuleMeta(module.slug); // throws with a precise message if malformed
    if (lessons.length < MIN_LESSONS) fail(3, where, `needs ≥${MIN_LESSONS} lessons, has ${lessons.length}`);
    if (items.length < MIN_ITEMS) fail(3, where, `needs ≥${MIN_ITEMS} items, has ${items.length}`);
    if (!lab) fail(3, where, 'needs a lab.yaml');
    if (!checkpoint) {
      fail(3, where, 'needs a checkpoint.yaml');
    } else if (checkpoint.items.length < MIN_CHECKPOINT_ITEMS) {
      fail(3, where, `checkpoint needs ≥${MIN_CHECKPOINT_ITEMS} items, has ${checkpoint.items.length}`);
    }
  }

  // Module 14 (capstone) requires a multi-stage lab and no lessons.
  if (module.kind === 'capstone') {
    if (lessons.length > 0) fail(3, where, 'the capstone must have no lessons');
    if (!lab || lab.steps.filter((s) => s.kind === 'build').length < 2) {
      fail(3, where, 'the capstone lab must be multi-stage (≥2 build steps)');
    }
  }

  // Module 0 (orientation) is exempt from the lesson/checkpoint minimums.

  // Checkpoint items must exist.
  if (checkpoint) {
    const ids = new Set(items.map((i) => i.id));
    for (const id of checkpoint.items) {
      if (!ids.has(id)) fail(3, `${where} checkpoint`, `references unknown item "${id}"`);
    }
  }

  // Module-level concept tags must resolve too.
  if (module.kind === 'teaching') {
    for (const concept of getModuleMeta(module.slug).concepts) {
      if (!CONCEPT_IDS.has(concept)) fail(2, where, `module concept "${concept}" is not registered`);
    }
  }
}

/* ── rules 7, 8 — lesson MDX ────────────────────────────────────────── */

const DIAGRAM_RE = /<Diagram\s+[^>]*id=["']([^"']+)["']/g;
const MAX_PARAGRAPH_WORDS = 60;

for (const moduleSlug of AUTHORED) {
  for (const lesson of getLessons(moduleSlug)) {
    const where = `content/modules/*-${moduleSlug}/lessons/${lesson.frontmatter.slug}.mdx`;

    // 7. Every referenced diagram exists in the manifest.
    for (const match of lesson.source.matchAll(DIAGRAM_RE)) {
      const id = match[1]!;
      if (!DIAGRAM_IDS.includes(id)) {
        fail(7, where, `<Diagram id="${id}" /> is not registered in content/diagrams/index.ts`);
      }
    }

    // Lesson concept tags must resolve.
    for (const concept of lesson.frontmatter.concepts) {
      if (!CONCEPT_IDS.has(concept)) fail(2, where, `concept "${concept}" is not registered`);
    }

    // 9. Unescaped ${...} inside a Snippet template literal is evaluated as a
    // JavaScript interpolation by MDX, which fails the build with a confusing
    // ReferenceError. CloudFormation's !Sub syntax hits this constantly.
    const CODE_PROP_RE = /code=\{`([\s\S]*?)`\}/g;
    for (const match of lesson.source.matchAll(CODE_PROP_RE)) {
      const body = match[1]!;
      const unescaped = /(^|[^\\])\$\{/.exec(body);
      if (unescaped) {
        const near = body.slice(Math.max(0, unescaped.index - 30), unescaped.index + 40).replace(/\n/g, ' ');
        fail(
          9,
          where,
          `unescaped \${'$'}{...} inside a Snippet code template literal — MDX evaluates it as an interpolation. Escape it as \\\${'$'}{...}. Near: "…${'$'}{near}…"`,
        );
      }
    }

    // 8. Reading-level check — advisory only.
    const prose = lesson.source
      .replace(/^```[\s\S]*?^```/gm, '')
      .replace(/<[^>]+>/g, '')
      .replace(/^\s*(?:[-*|]|\d+\.)\s.*$/gm, '');
    for (const paragraph of prose.split(/\n{2,}/)) {
      const words = paragraph.trim().split(/\s+/).filter(Boolean);
      if (words.length > MAX_PARAGRAPH_WORDS) {
        warn(8, where, `paragraph of ${words.length} words: "${words.slice(0, 9).join(' ')}…"`);
      }
    }
  }
}

/* ── placement anchors ──────────────────────────────────────────────── */

const placement = getPlacementConfig();
const seenAnchors = new Set<string>();
for (const anchor of placement.anchors) {
  const where = `content/placement.yaml → ${anchor.id}`;
  const location = seenItemIds.get(anchor.id);
  if (!location) {
    fail(2, where, 'anchor references an item that does not exist in an authored module');
    continue;
  }
  if (seenAnchors.has(anchor.id)) fail(5, where, 'anchor listed twice');
  seenAnchors.add(anchor.id);
}
if (placement.anchors.length < 5) {
  warn(3, 'content/placement.yaml', `only ${placement.anchors.length} anchors — §F1 specifies 5`);
}

/* ── service registry sanity ────────────────────────────────────────── */

for (const service of getServices()) {
  for (const concept of service.concepts) {
    if (!CONCEPT_IDS.has(concept)) {
      fail(2, `content/reference/services.yaml → ${service.slug}`, `concept "${concept}" is not registered`);
    }
  }
}


/* ── rule 10 — forge challenges (§F5) ───────────────────────────────── */

const FORGE_MODULE = getCurriculumModules().find((m) => m.kind === 'forge');
const MIN_CHALLENGES_PER_DOMAIN = 3;

if (FORGE_MODULE?.status === 'authored') {
  const challenges = getChallenges();
  const perDomain = new Map<string, number>();
  const seenChallengeIds = new Set<string>();

  for (const challenge of challenges) {
    const where = `forge challenge ${challenge.id}`;

    if (seenChallengeIds.has(challenge.id)) fail(5, where, 'duplicate challenge id');
    seenChallengeIds.add(challenge.id);
    perDomain.set(challenge.domain, (perDomain.get(challenge.domain) ?? 0) + 1);

    for (const concept of challenge.concepts) {
      if (!CONCEPT_IDS.has(concept)) fail(2, where, `concept "${concept}" is not registered`);
    }
    for (const module of challenge.modules) {
      if (!MODULE_SLUGS.has(module)) fail(2, where, `references unknown module "${module}"`);
    }

    // The debrief diff pairs decisions with tasks positionally, so the two
    // lists must be the same length or the diff silently drops a row.
    if (challenge.reference.decisions.length !== challenge.tasks.length) {
      fail(
        3,
        where,
        `reference has ${challenge.reference.decisions.length} decisions for ${challenge.tasks.length} tasks — the debrief diff pairs them positionally`,
      );
    }

    const seenTaskIds = new Set<string>();
    for (const task of challenge.tasks) {
      const taskWhere = `${where} → ${task.id}`;
      if (seenTaskIds.has(task.id)) fail(5, taskWhere, 'duplicate task id');
      seenTaskIds.add(task.id);

      const correct = task.options.filter((o) => o.correct);
      if (correct.length !== 1) {
        fail(6, taskWhere, `needs exactly one correct option, has ${correct.length}`);
      }

      // Rule 1, applied to Forge: every wrong option must say under what
      // different constraint it would have been right.
      for (const option of task.options) {
        if (!option.correct && !option.constraint_flip) {
          fail(1, `${taskWhere} → option ${option.id}`, 'incorrect option has no constraint_flip');
        }
        if (option.correct && option.constraint_flip) {
          fail(1, `${taskWhere} → option ${option.id}`, 'the correct option must not carry a constraint_flip');
        }
      }

      // Options are shuffled at serve time, so prose may not name one by
      // letter (same reasoning as rule 6c for items).
      const prose = [task.prompt, task.debrief, ...task.hints.map((h) => h.text)].join(' ');
      if (LETTER_REFERENCE_RE.test(prose)) {
        fail(6, taskWhere, 'prose names an option by letter, but options are shuffled per learner');
      }

      if (task.hints.length === 0) {
        warn(3, taskWhere, 'no hints — the hint ladder is the main scoring lever in Forge');
      }
    }
  }

  for (const domain of DOMAIN_IDS) {
    const count = perDomain.get(domain) ?? 0;
    if (count < MIN_CHALLENGES_PER_DOMAIN) {
      fail(3, `forge domain ${domain}`, `needs ≥${MIN_CHALLENGES_PER_DOMAIN} challenges, has ${count}`);
    }
  }
}

/* ── report ─────────────────────────────────────────────────────────── */

const planned = getCurriculumModules().filter((m) => m.status === 'planned');

console.log(`\ncontent lint — ${AUTHORED.length} authored module(s), ${seenItemIds.size} items\n`);

if (warnings.length > 0) {
  console.log(`  ${warnings.length} advisory warning(s):`);
  for (const w of warnings.slice(0, 12)) console.log(`    [rule ${w.rule}] ${w.where}\n      ${w.message}`);
  if (warnings.length > 12) console.log(`    …and ${warnings.length - 12} more`);
  console.log('');
}

if (planned.length > 0) {
  console.log(`  ${planned.length} module(s) not yet authored:`);
  for (const m of planned) console.log(`    ${String(m.number).padStart(2, '0')} ${m.slug} (phase ${m.phase})`);
  console.log('');
}

if (errors.length > 0) {
  console.error(`  ${errors.length} error(s):\n`);
  for (const e of errors) console.error(`    [rule ${e.rule}] ${e.where}\n      ${e.message}\n`);
  console.error('content lint failed.\n');
  process.exit(1);
}

console.log('  content lint passed.\n');

// Keep the linter honest about its own inputs.
if (!fs.existsSync(path.join(process.cwd(), 'content', 'curriculum.yaml'))) {
  console.error('content/curriculum.yaml is missing.');
  process.exit(1);
}
