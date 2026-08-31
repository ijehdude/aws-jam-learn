'use client';

import { useState } from 'react';
import { Loader2, MessageCircleQuestion } from 'lucide-react';
import { MAX_FREE_TEXT } from '@/lib/ai/config';
import { Button } from '@/components/ui/button';
import { AiMarker } from './ai-marker';

/**
 * "Explain this differently" (§F7).
 *
 * Only rendered when the AI layer is configured. When a request fails — no
 * key, budget gone, rate limited, provider down — the component says so
 * quietly and the seeded explanation above it is untouched. There is no error
 * state that suggests the app is broken.
 */
export function ExplainDifferently({
  itemId,
  chosenOptionId,
}: {
  itemId: string;
  chosenOptionId?: string;
}) {
  const [state, setState] = useState<'idle' | 'asking' | 'done' | 'unavailable'>('idle');
  const [text, setText] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);

  async function ask() {
    setState('asking');
    setMessage(null);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          itemId,
          ...(chosenOptionId ? { chosenOptionId } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        }),
      });
      const payload = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !payload.text) {
        setMessage(payload.error ?? 'AI help is unavailable right now.');
        setState('unavailable');
        return;
      }
      setText(payload.text);
      setState('done');
    } catch {
      setMessage('AI help is unavailable right now.');
      setState('unavailable');
    }
  }

  if (state === 'done' && text) {
    return (
      <section className="mt-4 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
        <p className="mb-2 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
          <MessageCircleQuestion size={12} aria-hidden />
          Another way to look at it
        </p>
        <div className="space-y-2 text-sm leading-relaxed">
          {text.split('\n\n').map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
        <AiMarker
          onRate={() => {
            void fetch('/api/ai/rate', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ route: 'explain', itemId, rating: -1 }),
            });
          }}
        />
      </section>
    );
  }

  return (
    <div className="mt-4">
      {showNote ? (
        <div className="mb-2">
          <label className="block">
            <span className="mb-1 block text-[0.7rem] text-[var(--text-subtle)]">
              What specifically is not landing? (optional)
            </span>
            <textarea
              value={note}
              maxLength={MAX_FREE_TEXT}
              rows={2}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. I do not see why the NACL applies before the instance exists"
              className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface-0)] px-3 py-2 text-sm"
            />
          </label>
          <p className="mt-1 text-[0.65rem] text-[var(--text-subtle)]">
            {note.length}/{MAX_FREE_TEXT}
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={ask} disabled={state === 'asking'}>
          {state === 'asking' ? (
            <>
              <Loader2 size={13} className="animate-spin" aria-hidden />
              Thinking…
            </>
          ) : (
            <>
              <MessageCircleQuestion size={13} aria-hidden />
              Explain this differently
            </>
          )}
        </Button>
        {!showNote && state !== 'asking' ? (
          <button
            type="button"
            onClick={() => setShowNote(true)}
            className="text-[0.75rem] text-[var(--text-subtle)] underline underline-offset-2 hover:text-[var(--accent)]"
          >
            Say what is confusing
          </button>
        ) : null}
      </div>

      <div aria-live="polite">
        {state === 'unavailable' && message ? (
          <p className="mt-2 text-[0.78rem] leading-relaxed text-[var(--text-subtle)]">{message}</p>
        ) : null}
      </div>
    </div>
  );
}
