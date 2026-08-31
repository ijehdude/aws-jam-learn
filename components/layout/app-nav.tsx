'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Hexagon, Menu, X } from 'lucide-react';
import type { SearchEntry } from '@/lib/content/loader';
import { cn } from '@/lib/utils';
import { CommandPalette } from './command-palette';
import { ThemeToggle } from './theme-toggle';

const LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/learn/networking-1', label: 'Learn' },
  { href: '/drill', label: 'Drill' },
  { href: '/review', label: 'Review' },
  { href: '/forge', label: 'Forge' },
  { href: '/reference', label: 'Reference' },
];

export function AppNav({
  user,
  searchIndex,
}: {
  user: { email: string } | null;
  searchIndex: SearchEntry[];
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface-0)]/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-5">
        <Link
          href="/dashboard"
          className="flex shrink-0 items-center gap-2 font-semibold tracking-tight"
          onClick={() => setOpen(false)}
        >
          <Hexagon size={17} className="text-[var(--accent)]" aria-hidden />
          CloudForge
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Main" className="hidden items-center gap-1 text-sm sm:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname.startsWith(link.href) ? 'page' : undefined}
              className={cn(
                'rounded-[6px] px-2.5 py-1.5 transition-colors duration-150 hover:bg-[var(--surface-2)]',
                pathname.startsWith(link.href)
                  ? 'text-[var(--text)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <CommandPalette entries={searchIndex} />
          <span className="hidden sm:block">
            <ThemeToggle />
          </span>
          {user ? (
            <Link
              href="/settings"
              title="Settings"
              className="hidden max-w-[16ch] truncate rounded-[6px] px-2 py-1 text-xs text-[var(--text-subtle)] transition-colors duration-150 hover:bg-[var(--surface-2)] hover:text-[var(--text)] lg:inline-block"
            >
              {user.email}
            </Link>
          ) : (
            <Link
              href="/login"
              className="hidden h-9 items-center rounded-[6px] border border-[var(--border-strong)] px-3 text-sm transition-colors duration-150 hover:bg-[var(--surface-2)] sm:inline-flex"
            >
              Sign in
            </Link>
          )}

          {/* Mobile menu trigger — 44px touch target */}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="-mr-1.5 flex h-11 w-11 items-center justify-center rounded-[8px] text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--surface-2)] sm:hidden"
          >
            {open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      {open ? (
        <nav
          id="mobile-nav"
          aria-label="Main"
          className="border-t border-[var(--border)] bg-[var(--surface-0)] px-4 py-2 sm:hidden"
        >
          <ul className="flex flex-col">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={pathname.startsWith(link.href) ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[44px] items-center rounded-[6px] px-2 text-sm transition-colors duration-150',
                    pathname.startsWith(link.href)
                      ? 'font-medium text-[var(--accent)]'
                      : 'text-[var(--text-muted)]',
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            {!user ? (
              <li>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex min-h-[44px] items-center rounded-[6px] px-2 text-sm text-[var(--text-muted)]"
                >
                  Sign in
                </Link>
              </li>
            ) : (
              <li>
                <Link
                  href="/settings"
                  onClick={() => setOpen(false)}
                  className="flex min-h-[44px] items-center rounded-[6px] px-2 text-sm text-[var(--text-muted)]"
                >
                  Settings
                  <span className="ml-2 max-w-[18ch] truncate text-xs text-[var(--text-subtle)]">
                    {user.email}
                  </span>
                </Link>
              </li>
            )}
            <li>
              <Link
                href="/placement"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center rounded-[6px] px-2 text-sm text-[var(--text-muted)]"
              >
                Placement diagnostic
              </Link>
            </li>
            <li className="flex items-center gap-3 border-t border-[var(--border)] px-2 pt-3 pb-1">
              <span className="text-xs text-[var(--text-subtle)]">Theme</span>
              <ThemeToggle />
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
