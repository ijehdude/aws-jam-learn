'use client';

import Link from 'next/link';
import { ChevronDown, List } from 'lucide-react';
import type { RailLesson, TocEntry } from './lesson-rails';

/**
 * Below `lg` the two rails are hidden, so their content has to reappear
 * somewhere. This is that somewhere: a lesson jumper and an on-page contents
 * list, both collapsed by default so they cost no vertical space on a phone.
 */
export function LessonMobileNav({
  moduleSlug,
  moduleTitle,
  lessons,
  currentSlug,
  toc,
}: {
  moduleSlug: string;
  moduleTitle: string;
  lessons: RailLesson[];
  currentSlug: string;
  toc: TocEntry[];
}) {
  return (
    <div className="mb-6 space-y-2 lg:hidden">
      <details className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)]">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-4 text-sm">
          <List size={14} className="shrink-0 text-[var(--accent)]" aria-hidden />
          <span className="flex-1 truncate text-[var(--text-muted)]">{moduleTitle}</span>
          <ChevronDown size={14} className="shrink-0 text-[var(--text-subtle)]" aria-hidden />
        </summary>
        <ol className="border-t border-[var(--border)] p-2">
          {lessons.map((lesson, i) => (
            <li key={lesson.slug}>
              <Link
                href={`/learn/${moduleSlug}/${lesson.slug}`}
                aria-current={lesson.slug === currentSlug ? 'page' : undefined}
                className={
                  lesson.slug === currentSlug
                    ? 'flex min-h-[44px] items-center gap-3 rounded-[6px] bg-[var(--accent-soft)] px-3 text-sm font-medium text-[var(--accent)]'
                    : 'flex min-h-[44px] items-center gap-3 rounded-[6px] px-3 text-sm text-[var(--text-muted)]'
                }
              >
                <span className="cf-mono text-xs text-[var(--text-subtle)]">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flex-1">{lesson.title}</span>
              </Link>
            </li>
          ))}
        </ol>
      </details>

      {toc.length > 0 ? (
        <details className="rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)]">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-4 text-sm text-[var(--text-muted)]">
            <span className="flex-1">On this page</span>
            <ChevronDown size={14} className="shrink-0 text-[var(--text-subtle)]" aria-hidden />
          </summary>
          <ul className="border-t border-[var(--border)] p-2">
            {toc.map((entry) => (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  className={
                    entry.level === 3
                      ? 'flex min-h-[40px] items-center rounded-[6px] pl-8 pr-3 text-[0.82rem] text-[var(--text-subtle)]'
                      : 'flex min-h-[40px] items-center rounded-[6px] px-3 text-[0.82rem] text-[var(--text-muted)]'
                  }
                >
                  {entry.text}
                </a>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
