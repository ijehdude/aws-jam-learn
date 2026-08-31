import { band } from '@/lib/mastery';

const BAND_COLOR: Record<string, string> = {
  Fragile: 'var(--incorrect)',
  Developing: 'var(--hint)',
  Solid: 'var(--accent)',
  Sharp: 'var(--correct)',
};

/**
 * Bands are shown by name; the number lives on hover/detail only (§F6) —
 * a band is both less discouraging and more honest than false precision.
 */
export function MasteryBar({ label, score }: { label: string; score: number }) {
  const name = band(score);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[0.82rem] font-medium">{label}</span>
        <span className="text-[0.75rem] text-[var(--text-muted)]" title={`${score.toFixed(0)} / 100`}>
          {name}
        </span>
      </div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]"
        role="meter"
        aria-valuenow={Math.round(score)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${name}, ${Math.round(score)} out of 100`}
        aria-label={label}
      >
        <div
          className="h-full rounded-full transition-[width] duration-200 ease-out"
          style={{ width: `${score}%`, background: BAND_COLOR[name] }}
        />
      </div>
    </div>
  );
}

export { BAND_COLOR };
