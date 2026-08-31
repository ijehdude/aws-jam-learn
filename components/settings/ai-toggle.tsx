'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Per-learner AI opt-out (§12). Optimistic, because the state is trivial to
 * revert and the round trip is not worth a spinner in the common case (AD5).
 */
export function AiToggle({ initial }: { initial: boolean }) {
  const [optOut, setOptOut] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    const next = !optOut;
    setOptOut(next);
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/account/settings', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ai_opt_out: next }),
      });
      if (!res.ok) {
        setOptOut(!next);
        setError('Could not save that. Your setting is unchanged.');
      }
    } catch {
      setOptOut(!next);
      setError('Could not reach the server. Your setting is unchanged.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-4">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={!optOut}
          onChange={toggle}
          disabled={saving}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        <span>
          <span className="block text-[0.88rem] font-medium">
            Allow optional AI help
            {saving ? (
              <Loader2 size={12} className="ml-2 inline animate-spin align-middle" aria-hidden />
            ) : null}
          </span>
          <span className="mt-1 block max-w-[62ch] text-[0.82rem] leading-relaxed text-[var(--text-muted)]">
            Turns on "explain this differently", generated practice variants,
            the coach summary and run commentary. Every explanation, grade and
            score is written by a human and computed deterministically either
            way — switching this off removes nothing you need.
          </span>
        </span>
      </label>

      <div aria-live="polite">
        {error ? (
          <p role="alert" className="mt-2 text-[0.8rem] text-[var(--incorrect)]">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
