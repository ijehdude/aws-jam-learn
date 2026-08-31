import type { ActivityDay } from '@/lib/progress';

/**
 * A quiet 12-week activity heatmap (§F8.6). Streaks are shown; streak *loss*
 * is not — the PRD is explicit that punitive messaging is out (§11).
 */
export function ActivityHeatmap({ days, streak }: { days: ActivityDay[]; streak: number }) {
  if (days.length === 0) return null;

  // Columns are weeks, rows are weekdays, oldest column first.
  const weeks: ActivityDay[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  const busiest = Math.max(1, ...days.map((d) => d.count));
  function level(count: number): number {
    if (count === 0) return 0;
    return Math.min(4, Math.ceil((count / busiest) * 4));
  }

  const SHADES = [
    'var(--surface-2)',
    'color-mix(in srgb, var(--accent) 25%, var(--surface-2))',
    'color-mix(in srgb, var(--accent) 50%, var(--surface-2))',
    'color-mix(in srgb, var(--accent) 75%, var(--surface-2))',
    'var(--accent)',
  ];

  const active = days.filter((d) => d.count > 0).length;

  return (
    <section className="cf-card p-5" aria-labelledby="activity-heading">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="activity-heading" className="text-sm font-semibold">
          Activity
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          {active} active {active === 1 ? 'day' : 'days'} in 12 weeks
          {streak > 1 ? ` · ${streak}-day streak` : ''}
        </p>
      </div>

      <div tabIndex={0} role="group" aria-label="Activity over the last 12 weeks — scrollable" className="cf-scroll-x">
        <div className="flex gap-[3px]" style={{ minWidth: 'max-content' }}>
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {week.map((day) => (
                <span
                  key={day.date}
                  title={`${day.date}: ${day.count} ${day.count === 1 ? 'answer' : 'answers'}`}
                  className="h-[11px] w-[11px] rounded-[2px]"
                  style={{ background: SHADES[level(day.count)] }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Never encode meaning in colour alone. */}
      <p className="sr-only">
        {days
          .filter((d) => d.count > 0)
          .map((d) => `${d.date}: ${d.count} answers`)
          .join('. ') || 'No activity recorded in the last 12 weeks.'}
      </p>

      <div className="mt-3 flex items-center gap-1.5 text-[0.7rem] text-[var(--text-subtle)]">
        <span>Quieter</span>
        {SHADES.map((shade, i) => (
          <span key={i} className="h-[9px] w-[9px] rounded-[2px]" style={{ background: shade }} aria-hidden />
        ))}
        <span>Busier</span>
      </div>
    </section>
  );
}

/** Consecutive active days ending today or yesterday. Pure. */
export function currentStreak(days: ActivityDay[]): number {
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    const day = days[i]!;
    if (day.count > 0) streak += 1;
    else if (i === days.length - 1) continue; // today not started yet is fine
    else break;
  }
  return streak;
}
