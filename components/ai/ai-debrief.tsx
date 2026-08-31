'use client';

import { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { MAX_FREE_TEXT } from '@/lib/ai/config';
import { Button } from '@/components/ui/button';
import { AiMarker } from './ai-marker';

/**
 * Optional AI commentary on a finished run (§F7).
 *
 * Everything above it on the debrief screen — the score, the diff, the
 * per-decision reasoning — is authored content computed deterministically.
 * This is the one part that can be absent, and its absence costs the learner
 * nothing (§12: the app is fully usable with the AI layer disabled).
 */
export function AiDebrief({
  challengeId,
  decisions,
  score,
  maxScore,
  hintsUsed,
}: {
  challengeId: string;
  decisions: { taskId: string; chosenOptionId: string }[];
  score: number;
  maxScore: number;
  hintsUsed: number;
}) {
  const [state, setState] = useState<'idle' | 'asking' | 'done' | 'unavailable'>('idle');
  const [text, setText] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState('');

  async function ask() {
    setState('asking');
    setMessage(null);
    try {
      const res = await fetch('/api/ai/debrief', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          decisions,
          score,
          maxScore: Math.max(1, maxScore),
          hintsUsed,
          ...(note.trim() ? { note: note.trim() } : {}),
        }),
      });
      const payload = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !payload.text) {
        setMessage(payload.error ?? 'AI commentary is unavailable right now.');
        setState('unavailable');
        return;
      }
      setText(payload.text);
      setState('done');
    } catch {
      setMessage('AI commentary is unavailable right now.');
      setState('unavailable');
    }
  }

  if (state === 'done' && text) {
    return (
      <section className="mt-9 rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] p-5">
        <h2 className="mb-2 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
          <Sparkles size={12} aria-hidden />
          Commentary on your run
        </h2>
        <div className="space-y-2.5 text-[0.88rem] leading-relaxed">
          {text.split('\n\n').map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
        <AiMarker
          onRate={() => {
            void fetch('/api/ai/rate', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ route: 'debrief', rating: -1 }),
            });
          }}
        />
      </section>
    );
  }

  return (
    <section className="mt-9 rounded-[10px] border border-dashed border-[var(--border)] p-5">
      <h2 className="text-sm font-semibold">Want it in your own terms?</h2>
      <p className="mt-1 mb-3 max-w-[60ch] text-[0.84rem] leading-relaxed text-[var(--text-muted)]">
        Ask for commentary tying your decisions together — what pattern they
        suggest, and what to practise next. The reasoning above is the
        authoritative version either way.
      </p>

      <label className="block">
        <span className="mb-1 block text-[0.7rem] text-[var(--text-subtle)]">
          Anything specific you want addressed? (optional)
        </span>
        <textarea
          value={note}
          maxLength={MAX_FREE_TEXT}
          rows={2}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. I keep reaching for the managed service without checking the cost"
          className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface-0)] px-3 py-2 text-sm"
        />
      </label>
      <p className="mt-1 mb-3 text-[0.65rem] text-[var(--text-subtle)]">
        {note.length}/{MAX_FREE_TEXT}
      </p>

      <Button size="sm" variant="outline" onClick={ask} disabled={state === 'asking'}>
        {state === 'asking' ? (
          <>
            <Loader2 size={13} className="animate-spin" aria-hidden />
            Thinking…
          </>
        ) : (
          <>
            <Sparkles size={13} aria-hidden />
            Ask for commentary
          </>
        )}
      </Button>

      <div aria-live="polite">
        {state === 'unavailable' && message ? (
          <p className="mt-2 text-[0.78rem] leading-relaxed text-[var(--text-subtle)]">{message}</p>
        ) : null}
      </div>
    </section>
  );
}
