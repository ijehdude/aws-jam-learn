'use client';

import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { formatClock, remainingSeconds } from '@/lib/forge';

/**
 * The clock is a display, not a source of truth: the duration that scores is
 * computed on the server from the run's started_at (AD1). It warns at a
 * quarter remaining and calls onExpire once, so a backgrounded tab that
 * catches up does not submit twice.
 */
export function ForgeClock({
  startedAt,
  limitSeconds,
  running,
  onExpire,
}: {
  startedAt: number;
  limitSeconds: number;
  running: boolean;
  onExpire: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const elapsed = Math.floor((now - startedAt) / 1000);
  const left = remainingSeconds(limitSeconds, elapsed);
  const urgent = left <= Math.max(60, limitSeconds * 0.25);

  useEffect(() => {
    if (running && left === 0) onExpire();
  }, [running, left, onExpire]);

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-sm tabular-nums ${
        urgent
          ? 'border-[var(--incorrect)] bg-[var(--incorrect-soft)] text-[var(--incorrect)]'
          : 'border-[var(--border)] text-[var(--text-muted)]'
      }`}
      role="timer"
      aria-live={urgent ? 'polite' : 'off'}
    >
      <Timer size={13} aria-hidden />
      <span className="sr-only">Time remaining: </span>
      {formatClock(left)}
    </div>
  );
}
