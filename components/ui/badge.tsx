import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'neutral' | 'accent' | 'correct' | 'incorrect' | 'hint';

const TONES: Record<Tone, string> = {
  neutral: 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)]',
  accent: 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/30',
  correct: 'bg-[var(--correct-soft)] text-[var(--correct)] border-[var(--correct)]/30',
  incorrect: 'bg-[var(--incorrect-soft)] text-[var(--incorrect)] border-[var(--incorrect)]/30',
  hint: 'bg-[var(--hint-soft)] text-[var(--hint)] border-[var(--hint)]/30',
};

export function Badge({
  tone = 'neutral',
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.7rem] font-medium leading-4',
        TONES[tone],
        className,
      )}
      {...props}
    />
  );
}
