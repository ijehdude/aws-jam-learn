/**
 * Content loader (PRD §8). SERVER ONLY — it reads the filesystem, so importing
 * it from a client component is a build error, which is the guard we want:
 * answer keys live in here and must never reach a client bundle.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse as parseYaml } from 'yaml';
import {
  challengeSchema,
  checkpointSchema,
  conceptRegistrySchema,
  curriculumSchema,
  itemSchema,
  labSchema,
  lessonFrontmatterSchema,
  moduleMetaSchema,
  placementConfigSchema,
  serviceRegistrySchema,
  type Challenge,
  type Checkpoint,
  type Concept,
  type Curriculum,
  type CurriculumModule,
  type Item,
  type Lab,
  type LessonFrontmatter,
  type ModuleMeta,
  type PlacementConfig,
  type Service,
} from './schema';

export const CONTENT_ROOT = path.join(process.cwd(), 'content');

/* ───────────────────────────── plumbing ──────────────────────────── */

function readYaml(relPath: string): unknown {
  const abs = path.join(CONTENT_ROOT, relPath);
  return parseYaml(fs.readFileSync(abs, 'utf8'));
}

function exists(relPath: string): boolean {
  return fs.existsSync(path.join(CONTENT_ROOT, relPath));
}

/** Per-process memo. Content is immutable at runtime, so this is safe. */
function memo<T>(fn: () => T): () => T {
  let cached: { value: T } | null = null;
  return () => {
    if (!cached) cached = { value: fn() };
    return cached.value;
  };
}

export class ContentError extends Error {
  constructor(where: string, cause: unknown) {
    super(`Invalid content at ${where}: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'ContentError';
  }
}

/* ──────────────────────────── curriculum ─────────────────────────── */

export const getCurriculum = memo((): Curriculum => {
  try {
    return curriculumSchema.parse(readYaml('curriculum.yaml'));
  } catch (cause) {
    throw new ContentError('content/curriculum.yaml', cause);
  }
});

export function getCurriculumModules(): CurriculumModule[] {
  return [...getCurriculum().modules].sort((a, b) => a.number - b.number);
}

export function getCurriculumModule(slug: string): CurriculumModule | undefined {
  return getCurriculum().modules.find((m) => m.slug === slug);
}

/**
 * Where a module's front door is. Teaching and capstone modules live under
 * /learn; Forge is a mode rather than a reading surface, so its row in the
 * curriculum points at /forge. Every module link in the app goes through here
 * so a new module kind cannot produce a dead link.
 */
export function moduleHref(module: { slug: string; kind: string }): string {
  return module.kind === 'forge' ? '/forge' : `/learn/${module.slug}`;
}

/**
 * Authored modules that have a folder under content/modules — everything the
 * /learn routes can render. Forge is authored and excluded on purpose: its
 * content lives in content/forge and is reached through getChallenges(), so
 * including it here would have /learn/forge attempt to prerender lessons that
 * do not exist.
 */
export function getAuthoredModuleSlugs(): string[] {
  return getCurriculumModules()
    .filter((m) => m.status === 'authored' && m.kind !== 'forge')
    .map((m) => m.slug);
}

/* ─────────────────────────── module folders ──────────────────────── */

/** `networking-1` → `03-networking-1` */
export function moduleDir(slug: string): string {
  const meta = getCurriculumModule(slug);
  if (!meta) throw new ContentError('content/curriculum.yaml', `unknown module slug "${slug}"`);
  return `modules/${String(meta.number).padStart(2, '0')}-${slug}`;
}

export function getModuleMeta(slug: string): ModuleMeta {
  const rel = `${moduleDir(slug)}/module.yaml`;
  try {
    return moduleMetaSchema.parse(readYaml(rel));
  } catch (cause) {
    throw new ContentError(`content/${rel}`, cause);
  }
}

/* ───────────────────────────── lessons ───────────────────────────── */

export interface LessonFile {
  frontmatter: LessonFrontmatter;
  /** Ordinal from the filename prefix, e.g. `02-vpc-anatomy.mdx` → 2. */
  order: number;
  source: string;
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

function splitFrontmatter(raw: string, where: string): { data: unknown; body: string } {
  const match = FRONTMATTER_RE.exec(raw);
  if (!match) throw new ContentError(where, 'missing YAML frontmatter block');
  return { data: parseYaml(match[1]!), body: raw.slice(match[0].length) };
}

export function getLessons(moduleSlug: string): LessonFile[] {
  const dir = `${moduleDir(moduleSlug)}/lessons`;
  if (!exists(dir)) return [];
  const abs = path.join(CONTENT_ROOT, dir);
  return fs
    .readdirSync(abs)
    .filter((f) => f.endsWith('.mdx'))
    .sort()
    .map((file) => {
      const where = `content/${dir}/${file}`;
      const raw = fs.readFileSync(path.join(abs, file), 'utf8');
      const { data, body } = splitFrontmatter(raw, where);
      let frontmatter: LessonFrontmatter;
      try {
        frontmatter = lessonFrontmatterSchema.parse(data);
      } catch (cause) {
        throw new ContentError(where, cause);
      }
      const order = Number.parseInt(file.slice(0, 2), 10);
      if (Number.isNaN(order)) throw new ContentError(where, 'filename must start with a 2-digit order prefix');
      if (`${frontmatter.slug}.mdx` !== file.slice(3)) {
        throw new ContentError(where, `frontmatter slug "${frontmatter.slug}" does not match filename`);
      }
      return { frontmatter, order, source: body };
    });
}

export function getLesson(moduleSlug: string, lessonSlug: string): LessonFile | undefined {
  return getLessons(moduleSlug).find((l) => l.frontmatter.slug === lessonSlug);
}

/* ────────────────────────────── items ────────────────────────────── */

export function contentHash(item: Item): string {
  return crypto.createHash('sha256').update(JSON.stringify(item)).digest('hex').slice(0, 16);
}

export function getItemsForModule(moduleSlug: string): Item[] {
  const rel = `items/${moduleSlug}.yaml`;
  if (!exists(rel)) return [];
  const raw = readYaml(rel);
  if (!Array.isArray(raw)) throw new ContentError(`content/${rel}`, 'expected a top-level list of items');
  return raw.map((entry, i) => {
    try {
      return itemSchema.parse(entry);
    } catch (cause) {
      throw new ContentError(`content/${rel}[${i}]`, cause);
    }
  });
}

export const getAllItems = memo((): Item[] =>
  getAuthoredModuleSlugs().flatMap((slug) => getItemsForModule(slug)),
);

export const getItemIndex = memo((): Map<string, Item> => {
  const index = new Map<string, Item>();
  for (const item of getAllItems()) index.set(item.id, item);
  return index;
});

/** Server-only. Returns the item *with* its answer key. */
export function getItem(itemId: string): Item | undefined {
  return getItemIndex().get(itemId);
}

/* ──────────────────────── checkpoints & labs ─────────────────────── */

export function getCheckpoint(moduleSlug: string): Checkpoint | undefined {
  const rel = `${moduleDir(moduleSlug)}/checkpoint.yaml`;
  if (!exists(rel)) return undefined;
  try {
    return checkpointSchema.parse(readYaml(rel));
  } catch (cause) {
    throw new ContentError(`content/${rel}`, cause);
  }
}

export function getLab(moduleSlug: string): Lab | undefined {
  const rel = `${moduleDir(moduleSlug)}/lab.yaml`;
  if (!exists(rel)) return undefined;
  try {
    return labSchema.parse(readYaml(rel));
  } catch (cause) {
    throw new ContentError(`content/${rel}`, cause);
  }
}

/* ──────────────────── concepts, services, registries ─────────────── */

export const getConcepts = memo((): Concept[] => {
  try {
    return conceptRegistrySchema.parse(readYaml('reference/concepts.yaml')).concepts;
  } catch (cause) {
    throw new ContentError('content/reference/concepts.yaml', cause);
  }
});

export const getConceptIndex = memo((): Map<string, Concept> => {
  const index = new Map<string, Concept>();
  for (const c of getConcepts()) index.set(c.id, c);
  return index;
});

export const getPlacementConfig = memo((): PlacementConfig => {
  try {
    return placementConfigSchema.parse(readYaml('placement.yaml'));
  } catch (cause) {
    throw new ContentError('content/placement.yaml', cause);
  }
});

/** Every item in an authored module, grouped by module — the placement pool. */
export function getPlacementPool(): Map<string, Item[]> {
  const pool = new Map<string, Item[]>();
  for (const slug of getAuthoredModuleSlugs()) {
    const items = getItemsForModule(slug).filter(
      (item) => item.type === 'mcq' || item.type === 'scenario' || item.type === 'tradeoff',
    );
    if (items.length > 0) pool.set(slug, items);
  }
  return pool;
}

/** Concept id → the lesson section that teaches it. Used by the dashboard. */
export const getConceptLessonIndex = memo((): Map<string, { moduleSlug: string; lessonSlug: string }> => {
  const index = new Map<string, { moduleSlug: string; lessonSlug: string }>();
  for (const moduleSlug of getAuthoredModuleSlugs()) {
    for (const lesson of getLessons(moduleSlug)) {
      for (const concept of lesson.frontmatter.concepts) {
        // First lesson that teaches it wins — that is where it is introduced.
        if (!index.has(concept)) index.set(concept, { moduleSlug, lessonSlug: lesson.frontmatter.slug });
      }
    }
  }
  return index;
});

/** Item id → its concept tags, read from /content rather than the DB mirror. */
export const getItemConcepts = memo((): Map<string, string[]> => {
  const index = new Map<string, string[]>();
  for (const item of getAllItems()) index.set(item.id, item.concepts);
  return index;
});

/** Module slug → its checkpoint's item ids. */
export const getCheckpointIndex = memo((): Map<string, string[]> => {
  const index = new Map<string, string[]>();
  for (const slug of getAuthoredModuleSlugs()) {
    const checkpoint = getCheckpoint(slug);
    if (checkpoint) index.set(slug, checkpoint.items);
  }
  return index;
});

/* ─────────────────────── forge challenges ────────────────────────── */

export const getChallenges = memo((): Challenge[] => {
  const dir = 'forge/challenges';
  if (!exists(dir)) return [];
  const abs = path.join(CONTENT_ROOT, dir);
  return fs
    .readdirSync(abs)
    .filter((f) => f.endsWith('.yaml'))
    .sort()
    .map((file) => {
      const where = `content/${dir}/${file}`;
      try {
        return challengeSchema.parse(parseYaml(fs.readFileSync(path.join(abs, file), 'utf8')));
      } catch (cause) {
        throw new ContentError(where, cause);
      }
    });
});

export const getChallengeIndex = memo((): Map<string, Challenge> => {
  const index = new Map<string, Challenge>();
  for (const challenge of getChallenges()) index.set(challenge.id, challenge);
  return index;
});

/** Server-only. Returns the challenge *with* its answer keys and hints. */
export function getChallenge(id: string): Challenge | undefined {
  return getChallengeIndex().get(id);
}

export function maxPointsFor(challenge: Challenge): number {
  return challenge.tasks.reduce((sum, task) => sum + task.points, 0);
}

/* ───────────────────── service reference pages ───────────────────── */

export interface ServicePage {
  service: Service;
  /** Concepts this service covers, resolved from the registry. */
  concepts: Concept[];
  /** Modules that teach any of those concepts, in curriculum order. */
  modules: { slug: string; number: number; title: string; authored: boolean }[];
  /** Lessons that introduce those concepts. */
  lessons: { moduleSlug: string; lessonSlug: string; title: string; summary: string }[];
  /** Items tagged with those concepts — the drills for this service. */
  itemCount: number;
  /** Other services sharing a concept, for onward navigation. */
  related: { slug: string; name: string }[];
}

/**
 * Everything a /reference/[service] page needs, assembled from the same
 * content the lessons use (PRD §F9). Statically generated, so this is the
 * app's highest-SEO-value surface and costs nothing at request time.
 */
export const getServicePages = memo((): Map<string, ServicePage> => {
  const pages = new Map<string, ServicePage>();
  const conceptIndex = getConceptIndex();
  const conceptLessons = getConceptLessonIndex();
  const curriculum = getCurriculumModules();
  const services = getServices();

  for (const service of services) {
    const concepts = service.concepts
      .map((id) => conceptIndex.get(id))
      .filter((c): c is Concept => c !== undefined);
    const conceptIds = new Set(concepts.map((c) => c.id));

    // Modules whose declared concepts overlap this service's.
    const modules = curriculum
      .filter((m) => {
        if (m.status !== 'authored' || m.kind !== 'teaching') return false;
        return getModuleMeta(m.slug).concepts.some((c) => conceptIds.has(c));
      })
      .map((m) => ({ slug: m.slug, number: m.number, title: m.title, authored: true }));

    const lessons: ServicePage['lessons'] = [];
    const seenLessons = new Set<string>();
    for (const concept of concepts) {
      const location = conceptLessons.get(concept.id);
      if (!location) continue;
      const key = `${location.moduleSlug}/${location.lessonSlug}`;
      if (seenLessons.has(key)) continue;
      seenLessons.add(key);
      const lesson = getLesson(location.moduleSlug, location.lessonSlug);
      if (!lesson) continue;
      lessons.push({
        moduleSlug: location.moduleSlug,
        lessonSlug: location.lessonSlug,
        title: lesson.frontmatter.title,
        summary: lesson.frontmatter.summary,
      });
    }

    const itemCount = getAllItems().filter((item) =>
      item.concepts.some((c) => conceptIds.has(c)),
    ).length;

    const related = services
      .filter((other) => other.slug !== service.slug && other.concepts.some((c) => conceptIds.has(c)))
      .map((other) => ({ slug: other.slug, name: other.name }));

    pages.set(service.slug, { service, concepts, modules, lessons, itemCount, related });
  }

  return pages;
});

export function getServicePage(slug: string): ServicePage | undefined {
  return getServicePages().get(slug);
}

/* ────────────────────────── search index ─────────────────────────── */

export type SearchKind = 'module' | 'lesson' | 'lab' | 'checkpoint' | 'concept' | 'service' | 'action';

export interface SearchEntry {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  href: string;
  /** Extra words that should match, beyond the title. */
  keywords: string[];
}

/**
 * Everything the command palette can jump to (§F9). Built once at module
 * scope from /content, so it is part of the static payload and needs no API.
 */
export const getSearchIndex = memo((): SearchEntry[] => {
  const entries: SearchEntry[] = [];
  const concepts = getConceptIndex();

  for (const module of getCurriculumModules()) {
    const authored = module.status === 'authored';
    entries.push({
      id: `module:${module.slug}`,
      kind: 'module',
      title: module.title,
      subtitle: authored ? `Module ${String(module.number).padStart(2, '0')}` : `Module ${String(module.number).padStart(2, '0')} · phase ${module.phase}`,
      href: `/learn/${module.slug}`,
      keywords: [module.slug, module.blurb],
    });
    if (!authored) continue;

    for (const lesson of getLessons(module.slug)) {
      entries.push({
        id: `lesson:${module.slug}/${lesson.frontmatter.slug}`,
        kind: 'lesson',
        title: lesson.frontmatter.title,
        subtitle: module.title,
        href: `/learn/${module.slug}/${lesson.frontmatter.slug}`,
        keywords: [lesson.frontmatter.summary, ...lesson.frontmatter.concepts],
      });
    }

    const lab = getLab(module.slug);
    if (lab) {
      entries.push({
        id: `lab:${module.slug}`,
        kind: 'lab',
        title: lab.title,
        subtitle: `${module.title} · lab`,
        href: `/learn/${module.slug}/lab`,
        keywords: ['lab', 'build', 'canvas', module.slug],
      });
    }

    if (getCheckpoint(module.slug)) {
      entries.push({
        id: `checkpoint:${module.slug}`,
        kind: 'checkpoint',
        title: `${module.title} checkpoint`,
        subtitle: 'Mixed assessment',
        href: `/learn/${module.slug}/checkpoint`,
        keywords: ['checkpoint', 'test', 'assessment', module.slug],
      });
    }
  }

  // Concepts jump to the lesson that introduces them.
  for (const [conceptId, location] of getConceptLessonIndex()) {
    const concept = concepts.get(conceptId);
    if (!concept) continue;
    entries.push({
      id: `concept:${conceptId}`,
      kind: 'concept',
      title: concept.label,
      subtitle: concept.blurb,
      href: `/learn/${location.moduleSlug}/${location.lessonSlug}`,
      keywords: [conceptId, concept.service ?? ''],
    });
  }

  for (const service of getServices()) {
    entries.push({
      id: `service:${service.slug}`,
      kind: 'service',
      title: service.name,
      subtitle: service.oneLiner,
      href: `/reference/${service.slug}`,
      keywords: [service.slug, ...service.concepts],
    });
  }

  entries.push(
    { id: 'action:dashboard', kind: 'action', title: 'Dashboard', subtitle: 'Readiness, modules, review', href: '/dashboard', keywords: ['home', 'progress'] },
    { id: 'action:drill', kind: 'action', title: 'Trade-off drill', subtitle: 'Practice decisions', href: '/drill', keywords: ['practice', 'questions'] },
    { id: 'action:review', kind: 'action', title: 'Review queue', subtitle: 'What is due today', href: '/review', keywords: ['spaced', 'repetition', 'due'] },
    { id: 'action:placement', kind: 'action', title: 'Placement diagnostic', subtitle: 'Work out what to skip', href: '/placement', keywords: ['diagnostic', 'assessment', 'start'] },
  );

  return entries;
});

export const getServices = memo((): Service[] => {
  if (!exists('reference/services.yaml')) return [];
  try {
    return serviceRegistrySchema.parse(readYaml('reference/services.yaml')).services;
  } catch (cause) {
    throw new ContentError('content/reference/services.yaml', cause);
  }
});
