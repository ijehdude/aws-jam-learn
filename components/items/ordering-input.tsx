'use client';

import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import type { PublicOrderingStep } from '@/lib/content/schema';
import { cn } from '@/lib/utils';

/**
 * `ordering` input (§F3).
 *
 * PRD-AMBIGUITY: §F3 says "arrange steps" without prescribing drag. §11 makes
 * full keyboard operation non-negotiable, so move-up / move-down buttons are
 * the primary mechanism rather than a drag surface with a bolted-on fallback —
 * they work identically with a mouse, a keyboard and a screen reader.
 */
export function OrderingInput({
  steps,
  order,
  disabled,
  onChange,
}: {
  steps: PublicOrderingStep[];
  order: string[];
  disabled: boolean;
  onChange: (order: string[]) => void;
}) {
  const byId = new Map(steps.map((s) => [s.id, s]));

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange(next);
  }

  return (
    <ol className="flex flex-col gap-2" aria-label="Steps in your chosen order">
      {order.map((id, index) => {
        const step = byId.get(id);
        if (!step) return null;
        return (
          <li
            key={id}
            className={cn(
              'flex items-start gap-2 rounded-[8px] border px-3 py-2.5 text-sm',
              disabled ? 'border-[var(--border)] opacity-80' : 'border-[var(--border)]',
            )}
          >
            <span
              aria-hidden
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-[var(--surface-2)] text-[0.7rem] font-medium text-[var(--text-muted)]"
            >
              {index + 1}
            </span>
            <GripVertical size={13} className="mt-1 hidden shrink-0 text-[var(--text-subtle)] sm:block" aria-hidden />
            <span className="flex-1 leading-relaxed">{step.text}</span>
            <span className="flex shrink-0 flex-col gap-0.5 sm:flex-row">
              <button
                type="button"
                disabled={disabled || index === 0}
                onClick={() => move(index, -1)}
                aria-label={`Move "${step.text}" up to position ${index}`}
                className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-subtle)] transition-colors duration-150 hover:bg-[var(--surface-2)] hover:text-[var(--accent)] disabled:pointer-events-none disabled:opacity-30"
              >
                <ArrowUp size={14} aria-hidden />
              </button>
              <button
                type="button"
                disabled={disabled || index === order.length - 1}
                onClick={() => move(index, 1)}
                aria-label={`Move "${step.text}" down to position ${index + 2}`}
                className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-subtle)] transition-colors duration-150 hover:bg-[var(--surface-2)] hover:text-[var(--accent)] disabled:pointer-events-none disabled:opacity-30"
              >
                <ArrowDown size={14} aria-hidden />
              </button>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
