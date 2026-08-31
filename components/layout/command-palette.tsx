'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  ClipboardCheck,
  Command,
  CornerDownLeft,
  Layers,
  Search,
  Server,
  Tag,
  Wrench,
} from 'lucide-react';
import type { SearchEntry, SearchKind } from '@/lib/content/loader';
import { search } from '@/lib/search';
import { cn } from '@/lib/utils';

const ICONS: Record<SearchKind, typeof BookOpen> = {
  module: Layers,
  lesson: BookOpen,
  lab: Wrench,
  checkpoint: ClipboardCheck,
  concept: Tag,
  service: Server,
  action: Command,
};

const KIND_LABEL: Record<SearchKind, string> = {
  module: 'Module',
  lesson: 'Lesson',
  lab: 'Lab',
  checkpoint: 'Checkpoint',
  concept: 'Concept',
  service: 'Service',
  action: 'Go to',
};

/**
 * ⌘K command palette (§F9): jump to a module, lesson, concept or service.
 *
 * The index is passed in from a server component, so search is instant and
 * offline — there is no API round trip and nothing to rate-limit.
 */
export function CommandPalette({ entries }: { entries: SearchEntry[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => search(entries, query), [entries, query]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    setActive(0);
  }, []);

  const go = useCallback(
    (entry: SearchEntry) => {
      close();
      router.push(entry.href);
    },
    [close, router],
  );

  // ⌘K / Ctrl-K anywhere, and `/` when not already typing (§F2).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);

      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search — press Command K"
        className="hidden h-9 items-center gap-2 rounded-[8px] border border-[var(--border)] px-2.5 text-xs text-[var(--text-subtle)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--text-muted)] md:flex"
      >
        <Search size={13} aria-hidden />
        Search
        <kbd className="cf-mono rounded border border-[var(--border)] px-1 text-[0.65rem]">⌘K</kbd>
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search CloudForge"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[10vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-0)]">
        <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4">
          <Search size={15} className="shrink-0 text-[var(--text-subtle)]" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a module, lesson, concept or service…"
            aria-label="Search"
            aria-controls="palette-results"
            aria-activedescendant={results[active] ? `palette-${results[active]!.id}` : undefined}
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-subtle)]"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                close();
              } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (event.key === 'Enter') {
                event.preventDefault();
                const entry = results[active];
                if (entry) go(entry);
              }
            }}
          />
          <kbd className="cf-mono hidden rounded border border-[var(--border)] px-1 text-[0.65rem] text-[var(--text-subtle)] sm:block">
            esc
          </kbd>
        </div>

        <ul
          ref={listRef}
          id="palette-results"
          role="listbox"
          aria-label="Results"
          className="max-h-[min(24rem,60vh)] overflow-y-auto p-1.5"
        >
          {results.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-[var(--text-subtle)]">
              Nothing matches “{query}”.
            </li>
          ) : null}
          {results.map((entry, index) => {
            const Icon = ICONS[entry.kind];
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  id={`palette-${entry.id}`}
                  role="option"
                  aria-selected={index === active}
                  data-active={index === active}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(entry)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-[6px] px-3 py-2.5 text-left transition-colors duration-150',
                    index === active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-1)]',
                  )}
                >
                  <Icon
                    size={14}
                    className={cn('shrink-0', index === active ? 'text-[var(--accent)]' : 'text-[var(--text-subtle)]')}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{entry.title}</span>
                    <span className="block truncate text-[0.7rem] text-[var(--text-subtle)]">{entry.subtitle}</span>
                  </span>
                  <span className="shrink-0 text-[0.65rem] uppercase tracking-wider text-[var(--text-subtle)]">
                    {KIND_LABEL[entry.kind]}
                  </span>
                  {index === active ? (
                    <CornerDownLeft size={12} className="shrink-0 text-[var(--accent)]" aria-hidden />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>

        <p className="border-t border-[var(--border)] px-4 py-2 text-[0.7rem] text-[var(--text-subtle)]">
          <kbd className="cf-mono">↑</kbd> <kbd className="cf-mono">↓</kbd> to move ·{' '}
          <kbd className="cf-mono">↵</kbd> to open · <kbd className="cf-mono">esc</kbd> to close
        </p>
      </div>
    </div>
  );
}
