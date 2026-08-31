'use client';

import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

type Theme = 'system' | 'light' | 'dark';

const OPTIONS: { value: Theme; icon: typeof Sun; label: string }[] = [
  { value: 'light', icon: Sun, label: 'Light' },
  { value: 'dark', icon: Moon, label: 'Dark' },
  { value: 'system', icon: Monitor, label: 'System' },
];

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('system');

  useEffect(() => {
    try {
      const stored = localStorage.getItem('cf-theme') as Theme | null;
      if (stored) setTheme(stored);
    } catch {
      // Private mode or blocked storage — system default is correct.
    }
  }, []);

  function apply(next: Theme) {
    setTheme(next);
    const root = document.documentElement;
    if (next === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', next);
    try {
      localStorage.setItem('cf-theme', next);
    } catch {
      // Not fatal — the choice just will not survive a reload.
    }
  }

  return (
    <div role="radiogroup" aria-label="Theme" className="flex gap-0.5 rounded-[8px] border border-[var(--border)] p-0.5">
      {OPTIONS.map(({ value, icon: Icon, label }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={label}
          onClick={() => apply(value)}
          className={cn(
            'flex h-9 w-9 items-center justify-center rounded-[6px] transition-colors duration-150 sm:h-7 sm:w-7',
            theme === value
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--text-subtle)] hover:bg-[var(--surface-2)]',
          )}
        >
          <Icon size={14} aria-hidden />
        </button>
      ))}
    </div>
  );
}
