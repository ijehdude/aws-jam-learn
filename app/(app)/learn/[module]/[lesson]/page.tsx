import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { MDXRemote } from 'next-mdx-remote/rsc';
import rehypeSlug from 'rehype-slug';
import { getAuthoredModuleSlugs, getCurriculumModule, getLesson, getLessons } from '@/lib/content/loader';
import { extractToc } from '@/lib/content/toc';
import { mdxComponents } from '@/components/mdx';
import { LessonRails } from '@/components/layout/lesson-rails';
import { LessonProgressTracker } from '@/components/layout/lesson-progress-tracker';
import { LessonMobileNav } from '@/components/layout/lesson-mobile-nav';

export function generateStaticParams() {
  return getAuthoredModuleSlugs().flatMap((moduleSlug) =>
    getLessons(moduleSlug).map((lesson) => ({ module: moduleSlug, lesson: lesson.frontmatter.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ module: string; lesson: string }>;
}) {
  const { module: moduleSlug, lesson: lessonSlug } = await params;
  const lesson = getLesson(moduleSlug, lessonSlug);
  if (!lesson) return {};
  return { title: lesson.frontmatter.title, description: lesson.frontmatter.summary };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ module: string; lesson: string }>;
}) {
  const { module: moduleSlug, lesson: lessonSlug } = await params;
  const curriculum = getCurriculumModule(moduleSlug);
  const lessons = getLessons(moduleSlug);
  const lesson = getLesson(moduleSlug, lessonSlug);
  if (!curriculum || !lesson) notFound();

  const index = lessons.findIndex((l) => l.frontmatter.slug === lessonSlug);
  const previous = index > 0 ? lessons[index - 1] : undefined;
  const next = lessons[index + 1];
  const toc = extractToc(lesson.source);

  return (
    <div className="mx-auto grid max-w-[92rem] gap-8 px-4 py-8 sm:px-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 lg:py-10 xl:grid-cols-[15rem_minmax(0,1fr)_13rem]">
      <LessonRails
        moduleSlug={moduleSlug}
        moduleTitle={curriculum.title}
        currentSlug={lessonSlug}
        lessons={lessons.map((l) => ({
          slug: l.frontmatter.slug,
          title: l.frontmatter.title,
          order: l.order,
        }))}
        toc={toc}
      />

      <article className="min-w-0 lg:col-start-2 lg:row-start-1">
        <LessonProgressTracker moduleSlug={moduleSlug} lessonSlug={lessonSlug} />

        <LessonMobileNav
          moduleSlug={moduleSlug}
          moduleTitle={curriculum.title}
          currentSlug={lessonSlug}
          lessons={lessons.map((l) => ({
            slug: l.frontmatter.slug,
            title: l.frontmatter.title,
            order: l.order,
          }))}
          toc={toc}
        />

        <header className="mb-2">
          <p className="cf-mono text-xs text-[var(--text-subtle)]">
            {curriculum.title} · lesson {index + 1} of {lessons.length} · {lesson.frontmatter.estimatedMinutes} min
          </p>
          <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
            {lesson.frontmatter.title}
          </h1>
          <p className="mt-3 max-w-[62ch] leading-relaxed text-[var(--text-muted)]">
            {lesson.frontmatter.summary}
          </p>
        </header>

        <div className="cf-prose">
          <MDXRemote
            source={lesson.source}
            components={mdxComponents}
            options={{ mdxOptions: { rehypePlugins: [rehypeSlug] } }}
          />
        </div>

        <nav
          aria-label="Lesson navigation"
          className="mt-12 flex flex-col items-stretch justify-between gap-3 border-t sm:flex-row sm:gap-4 lg:mt-14 border-[var(--border)] pt-6"
        >
          {previous ? (
            <Link
              href={`/learn/${moduleSlug}/${previous.frontmatter.slug}`}
              className="group flex flex-1 items-center gap-3 rounded-[8px] border border-[var(--border)] px-4 py-3 transition-colors duration-150 hover:border-[var(--accent)]"
            >
              <ArrowLeft size={14} className="shrink-0 text-[var(--text-subtle)]" aria-hidden />
              <span>
                <span className="block text-[0.7rem] text-[var(--text-subtle)]">Previous</span>
                <span className="block text-sm font-medium">{previous.frontmatter.title}</span>
              </span>
            </Link>
          ) : (
            <span className="flex-1" />
          )}
          {next ? (
            <Link
              href={`/learn/${moduleSlug}/${next.frontmatter.slug}`}
              className="group flex flex-1 items-center justify-end gap-3 rounded-[8px] border border-[var(--border)] px-4 py-3 text-right transition-colors duration-150 hover:border-[var(--accent)]"
            >
              <span>
                <span className="block text-[0.7rem] text-[var(--text-subtle)]">
                  Next · press <kbd className="cf-mono">n</kbd>
                </span>
                <span className="block text-sm font-medium">{next.frontmatter.title}</span>
              </span>
              <ArrowRight size={14} className="shrink-0 text-[var(--text-subtle)]" aria-hidden />
            </Link>
          ) : (
            <Link
              href={`/learn/${moduleSlug}/lab`}
              className="flex flex-1 items-center justify-end gap-3 rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-right"
            >
              <span>
                <span className="block text-[0.7rem] text-[var(--text-subtle)]">Last lesson — next up</span>
                <span className="block text-sm font-medium text-[var(--accent)]">Build it in the lab</span>
              </span>
              <ArrowRight size={14} className="shrink-0 text-[var(--accent)]" aria-hidden />
            </Link>
          )}
        </nav>
      </article>
    </div>
  );
}
