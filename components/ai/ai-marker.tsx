'use client';

import { useState } from 'react';
import { Sparkles, ThumbsDown } from 'lucide-react';

/**
 * The marker every AI response carries (§F7): a subtle attribution, and a
 * thumbs-down that logs the interaction for content review.
 *
 * The wording is deliberate. This is not the authoritative explanation — the
 * seeded one is — and the marker says so rather than implying the model
 * checked anything.
 */
export function AiMarker({ onRate }: { onRate?: (rating: -1) => void }) {
  const [rated, setRated] = useState(false);

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-2.5">
      <span className="flex items-center gap-1.5 text-[0.7rem] text-[var(--text-subtle)]">
        <Sparkles size={11} aria-hidden />
        AI-generated — verify against AWS docs
      </span>
      {onRate ? (
        <button
          type="button"
          disabled={rated}
          onClick={() => {
            setRated(true);
            onRate(-1);
          }}
          className="ml-auto inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[0.7rem] text-[var(--text-subtle)] transition-colors duration-150 hover:bg-[var(--surface-2)] hover:text-[var(--incorrect)] disabled:pointer-events-none disabled:opacity-60"
        >
          <ThumbsDown size={11} aria-hidden />
          {rated ? 'Flagged for review' : 'This was not helpful'}
        </button>
      ) : null}
      <span aria-live="polite" className="sr-only">
        {rated ? 'Flagged for content review' : ''}
      </span>
    </div>
  );
}
