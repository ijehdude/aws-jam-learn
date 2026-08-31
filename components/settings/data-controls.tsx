'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Loader2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CONFIRMATION = 'delete my account';

/**
 * Export and hard delete (§F10).
 *
 * The export is a plain link to a route that sets Content-Disposition, so the
 * browser handles the download and no blob is assembled in memory. Deletion
 * requires typing a phrase — a checkbox is too easy to click through for
 * something with no undo.
 */
export function DataControls() {
  const router = useRouter();
  const [confirmation, setConfirmation] = useState('');
  const [phase, setPhase] = useState<'idle' | 'arming' | 'deleting' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setPhase('deleting');
    setError(null);
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ confirmation }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(typeof body.error === 'string' ? body.error : 'Could not delete your account.');
        setPhase('error');
        return;
      }
      router.replace('/');
      router.refresh();
    } catch {
      setError('Could not reach the server. Nothing was deleted.');
      setPhase('error');
    }
  }

  return (
    <>
      <section className="mt-8" aria-labelledby="export-heading">
        <h2 id="export-heading" className="text-sm font-semibold">
          Export your data
        </h2>
        <p className="mt-1.5 mb-3 max-w-[62ch] text-[0.85rem] leading-relaxed text-[var(--text-muted)]">
          Every attempt, mastery score, lesson state, lab, review and Forge run
          held against your account, as one JSON file. It is yours; take it
          wherever you like.
        </p>
        <Button asChild variant="outline" size="sm">
          <a href="/api/account/export" download>
            <Download size={13} aria-hidden />
            Download JSON
          </a>
        </Button>
      </section>

      <section
        className="mt-9 rounded-[10px] border border-[var(--incorrect)]/40 p-5"
        aria-labelledby="delete-heading"
      >
        <h2
          id="delete-heading"
          className="flex items-center gap-2 text-sm font-semibold"
          style={{ color: 'var(--incorrect)' }}
        >
          <TriangleAlert size={14} aria-hidden />
          Delete your account
        </h2>
        <p className="mt-1.5 max-w-[62ch] text-[0.85rem] leading-relaxed text-[var(--text-muted)]">
          Permanent, immediate, and not recoverable. Your progress, attempts,
          mastery, review queue, lab work and Forge history are removed along
          with the account. Nothing is kept for analytics. Export first if you
          might want any of it.
        </p>

        {phase === 'idle' ? (
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setPhase('arming')}>
            Delete my account
          </Button>
        ) : (
          <div className="mt-4">
            <label className="block">
              <span className="mb-1.5 block text-[0.8rem]">
                Type <code className="cf-mono rounded bg-[var(--surface-2)] px-1.5 py-0.5">{CONFIRMATION}</code> to
                confirm
              </span>
              <input
                type="text"
                value={confirmation}
                autoComplete="off"
                onChange={(e) => setConfirmation(e.target.value)}
                className="w-full max-w-sm rounded-[8px] border border-[var(--border)] bg-[var(--surface-0)] px-3 py-2 text-sm"
              />
            </label>

            <div className="mt-3 flex flex-wrap gap-3">
              <Button
                size="sm"
                onClick={remove}
                disabled={
                  phase === 'deleting' || confirmation.trim().toLowerCase() !== CONFIRMATION
                }
                className="bg-[var(--incorrect)] hover:opacity-90"
              >
                {phase === 'deleting' ? (
                  <>
                    <Loader2 size={13} className="animate-spin" aria-hidden />
                    Deleting…
                  </>
                ) : (
                  'Delete permanently'
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPhase('idle');
                  setConfirmation('');
                  setError(null);
                }}
                disabled={phase === 'deleting'}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        <div aria-live="assertive">
          {error ? (
            <p role="alert" className="mt-3 text-[0.82rem] text-[var(--incorrect)]">
              {error}
            </p>
          ) : null}
        </div>
      </section>
    </>
  );
}
