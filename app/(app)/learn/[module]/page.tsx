import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowRight, BookOpen, ClipboardCheck, Wrench } from 'lucide-react';
import {
  getAuthoredModuleSlugs,
  getCheckpoint,
  getCurriculumModule,
  getItemsForModule,
  getLab,
  getLessons,
  getModuleMeta,
} from '@/lib/content/loader';
import { getConceptIndex } from '@/lib/content/loader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function generateStaticParams() {
  // AD2 — content is static; progress hydrates client-side.
  return getAuthoredModuleSlugs().map((slug) => ({ module: slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const meta = getCurriculumModule(slug);
  return { title: meta?.title ?? 'Module', description: meta?.blurb };
}

export default async function ModuleOverviewPage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const curriculum = getCurriculumModule(slug);
  if (!curriculum) notFound();

  // Forge has a curriculum row but no lessons; a link or a typed URL that
  // lands here belongs at /forge.
  if (curriculum.kind === 'forge') redirect('/forge');

  if (curriculum.status !== 'authored') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-5 sm:py-16">
        <p className="cf-mono text-xs text-[var(--text-subtle)]">
          Module {String(curriculum.number).padStart(2, '0')}
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{curriculum.title}</h1>
        <p className="mt-4 max-w-[62ch] leading-relaxed text-[var(--text-muted)]">{curriculum.blurb}</p>
        <div className="mt-8 rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] p-5">
          <p className="text-sm text-[var(--text-muted)]">
            Not authored yet — scheduled for phase {curriculum.phase}. Nothing in CloudForge is gated
            behind completion, so start anywhere that is ready.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href="/dashboard">Back to the dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const meta = getModuleMeta(slug);
  const lessons = getLessons(slug);
  const lab = getLab(slug);
  const checkpoint = getCheckpoint(slug);
  const items = getItemsForModule(slug);
  const concepts = getConceptIndex();

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-12">
      <p className="cf-mono text-xs text-[var(--text-subtle)]">
        Module {String(meta.number).padStart(2, '0')} · {meta.estimatedMinutes} min
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{meta.title}</h1>

      {/* Beat 1 — FRAME. A situation, not a definition. */}
      <blockquote className="mt-6 border-l-2 border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-4 sm:px-5">
        <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--accent)]">
          You are the architect
        </p>
        <p className="mt-2 leading-relaxed">{meta.frame}</p>
      </blockquote>

      <section className="mt-9">
        <h2 className="mb-3 text-sm font-semibold">By the end you will be able to</h2>
        <ul className="space-y-1.5">
          {meta.objectives.map((objective) => (
            <li key={objective} className="flex gap-2.5 text-sm leading-relaxed text-[var(--text-muted)]">
              <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
              {objective}
            </li>
          ))}
        </ul>
      </section>

      {/* The capstone has no lessons by design (§F3): everything in it has
          been taught, and it exists to be assembled rather than read. */}
      {lessons.length > 0 ? (
        <section className="mt-10">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <BookOpen size={14} className="text-[var(--accent)]" aria-hidden />
          Lessons
        </h2>
        <ol className="divide-y divide-[var(--border)] overflow-hidden rounded-[8px] border border-[var(--border)]">
          {lessons.map((lesson, i) => (
            <li key={lesson.frontmatter.slug}>
              <Link
                href={`/learn/${slug}/${lesson.frontmatter.slug}`}
                className="flex items-start gap-3 px-4 py-4 transition-colors duration-150 hover:bg-[var(--surface-1)] sm:gap-4 sm:px-5"
              >
                <span className="cf-mono mt-0.5 text-xs text-[var(--text-subtle)]">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-medium">{lesson.frontmatter.title}</span>
                  <span className="mt-1 block text-[0.82rem] leading-relaxed text-[var(--text-muted)]">
                    {lesson.frontmatter.summary}
                  </span>
                </span>
                <span className="cf-mono shrink-0 text-xs text-[var(--text-subtle)]">
                  {lesson.frontmatter.estimatedMinutes}m
                </span>
              </Link>
            </li>
          ))}
        </ol>
        </section>
      ) : (
        <section className="mt-10 rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] p-5">
          <h2 className="text-sm font-semibold">No lessons here</h2>
          <p className="mt-2 max-w-[62ch] text-[0.85rem] leading-relaxed text-[var(--text-muted)]">
            Every decision in this module has been taught somewhere in modules 1
            through 13. What is new is that they arrive together, and that a
            choice in one stage constrains the next. Go straight to the build.
          </p>
        </section>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {lab ? (
          <Link
            href={`/learn/${slug}/lab`}
            className="group rounded-[8px] border border-[var(--border)] p-5 transition-colors duration-150 hover:border-[var(--accent)]"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Wrench size={14} className="text-[var(--accent)]" aria-hidden />
              {lab.title}
            </h3>
            <p className="mt-2 text-[0.82rem] leading-relaxed text-[var(--text-muted)]">
              {lab.steps.length} steps · {lab.estimatedMinutes} min. Simulated — nothing here touches a
              real AWS account.
            </p>
            <span className="mt-3 inline-flex items-center gap-1 text-[0.8rem] text-[var(--accent)]">
              Open the lab
              <ArrowRight size={12} className="transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
        ) : null}

        {checkpoint ? (
          <Link
            href={`/learn/${slug}/checkpoint`}
            className="group rounded-[8px] border border-[var(--border)] p-5 transition-colors duration-150 hover:border-[var(--accent)]"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ClipboardCheck size={14} className="text-[var(--accent)]" aria-hidden />
              Checkpoint
            </h3>
            <p className="mt-2 text-[0.82rem] leading-relaxed text-[var(--text-muted)]">
              {checkpoint.items.length} mixed items · pass mark {checkpoint.passScore}%. Anything you
              miss enters the review queue.
            </p>
            <span className="mt-3 inline-flex items-center gap-1 text-[0.8rem] text-[var(--accent)]">
              Take the checkpoint
              <ArrowRight size={12} className="transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
        ) : null}
      </div>

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-semibold">Concepts covered</h2>
        <div className="flex flex-wrap gap-1.5">
          {meta.concepts.map((id) => (
            <Badge key={id}>{concepts.get(id)?.label ?? id}</Badge>
          ))}
        </div>
        {items.length > 0 ? (
          <p className="mt-4 text-xs text-[var(--text-subtle)]">
            {items.length} assessment items in this module, {checkpoint?.items.length ?? 0} of them
            reserved for the checkpoint.
          </p>
        ) : null}
      </section>
    </div>
  );
}
