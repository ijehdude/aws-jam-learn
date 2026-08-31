'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

export interface RailLesson {
  slug: string;
  title: string;
  order: number;
}

export interface TocEntry {
  id: string;
  text: string;
  level: 2 | 3;
}

/**
 * Left rail (module lessons) and right rail (on-page contents), plus the
 * keyboard map from §F2: j/k move between sections, n goes to the next lesson.
 *
 * PRD-AMBIGUITY: `/` opens search, which is the ⌘K command palette — a Phase 2
 * deliverable (§14). It is deliberately not bound here so the key is not
 * claimed by a no-op.
 */
export function LessonRails({
  moduleSlug,
  moduleTitle,
  lessons,
  currentSlug,
  toc,
  progress,
}: {
  moduleSlug: string;
  moduleTitle: string;
  lessons: RailLesson[];
  currentSlug: string;
  toc: TocEntry[];
  progress?: Record<string, 'unread' | 'in_progress' | 'complete'>;
}) {
  const router = useRouter();
  const [active, setActive] = useState<string | null>(toc[0]?.id ?? null);
  const index = lessons.findIndex((l) => l.slug === currentSlug);
  const next = index >= 0 ? lessons[index + 1] : undefined;

  useEffect(() => {
    const headings = toc
      .map((entry) => document.getElementById(entry.id))
      .filter((el): el is HTMLElement => el !== null);
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible[0]?.target.id) setActive(visible[0].target.id);
      },
      { rootMargin: '-72px 0px -70% 0px', threshold: 0 },
    );
    for (const heading of headings) observer.observe(heading);
    return () => observer.disconnect();
  }, [toc]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (event.key === 'n' && next) {
        event.preventDefault();
        router.push(`/learn/${moduleSlug}/${next.slug}`);
        return;
      }
      if (event.key !== 'j' && event.key !== 'k') return;

      event.preventDefault();
      const ids = toc.map((t) => t.id);
      const at = active ? ids.indexOf(active) : -1;
      const target_index = event.key === 'j' ? Math.min(at + 1, ids.length - 1) : Math.max(at - 1, 0);
      const id = ids[target_index];
      if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, moduleSlug, next, router, toc]);

  return (
    <>
      <aside aria-label="Module lessons" className="hidden lg:col-start-1 lg:row-start-1 lg:block">
        <div className="sticky top-20">
          <Link
            href={`/learn/${moduleSlug}`}
            className="mb-3 block text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)] hover:text-[var(--accent)]"
          >
            {moduleTitle}
          </Link>
          <ol className="space-y-0.5">
            {lessons.map((lesson) => {
              const status = progress?.[lesson.slug] ?? 'unread';
              const current = lesson.slug === currentSlug;
              return (
                <li key={lesson.slug}>
                  <Link
                    href={`/learn/${moduleSlug}/${lesson.slug}`}
                    aria-current={current ? 'page' : undefined}
                    className={cn(
                      'flex items-start gap-2 rounded-[6px] px-2 py-1.5 text-[0.8rem] leading-snug transition-colors duration-150',
                      current
                        ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)]',
                    )}
                  >
                    <ProgressRing status={status} current={current} />
                    <span className="flex-1">{lesson.title}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </aside>

      <aside aria-label="On this page" className="hidden xl:col-start-3 xl:row-start-1 xl:block">
        <div className="sticky top-20">
          <p className="mb-3 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
            On this page
          </p>
          <ul className="space-y-0.5 border-l border-[var(--border)]">
            {toc.map((entry) => (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  className={cn(
                    '-ml-px block border-l py-1 pl-3 text-[0.78rem] leading-snug transition-colors duration-150',
                    entry.level === 3 && 'pl-6',
                    active === entry.id
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-transparent text-[var(--text-subtle)] hover:text-[var(--text)]',
                  )}
                >
                  {entry.text}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[0.7rem] leading-relaxed text-[var(--text-subtle)]">
            <kbd className="cf-mono">j</kbd> / <kbd className="cf-mono">k</kbd> move between sections ·{' '}
            <kbd className="cf-mono">n</kbd> next lesson
          </p>
        </div>
      </aside>
    </>
  );
}

function ProgressRing({ status, current }: { status: string; current: boolean }) {
  const filled = status === 'complete';
  const partial = status === 'in_progress';
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      className="mt-1 shrink-0"
      role="img"
      aria-label={filled ? 'Complete' : partial ? 'In progress' : 'Not started'}
    >
      <circle
        cx="6"
        cy="6"
        r="4.5"
        fill="none"
        strokeWidth="1.5"
        stroke={current || filled || partial ? 'var(--accent)' : 'var(--border-strong)'}
      />
      {filled ? <circle cx="6" cy="6" r="2.5" fill="var(--accent)" /> : null}
      {partial ? <path d="M6 1.5 A4.5 4.5 0 0 1 6 10.5 Z" fill="var(--accent)" opacity="0.5" /> : null}
    </svg>
  );
}
