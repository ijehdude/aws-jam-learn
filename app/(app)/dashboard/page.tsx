import Link from 'next/link';
import { CalendarClock, Compass } from 'lucide-react';
import {
  getCheckpointIndex,
  getConceptIndex,
  getConceptLessonIndex,
  getCurriculumModules,
  getItemConcepts,
  getLessons,
  moduleHref,
} from '@/lib/content/loader';
import { DOMAIN_LABELS, band, readiness, verdict, type Band } from '@/lib/mastery';
import {
  domainScores,
  getAttemptAnalytics,
  getDueSummary,
  getMastery,
  getModuleProgress,
  scoreFor,
  type ActivityDay,
  type ConceptMiss,
  type ModuleProgressRow,
} from '@/lib/progress';
import { getServerSupabase } from '@/lib/supabase/server';
import { ActivityHeatmap, currentStreak } from '@/components/dashboard/activity-heatmap';
import { MasteryBar, BAND_COLOR } from '@/components/dashboard/mastery-bar';
import { WeakestConcepts, type ConceptLink } from '@/components/dashboard/weakest-concepts';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Dashboard' };
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const now = new Date();

  const mastery = supabase && user ? await getMastery(supabase, user.id) : new Map();
  const due = supabase && user ? await getDueSummary(supabase, user.id, now) : { count: 0, minutes: 0 };

  const itemConcepts = getItemConcepts();
  const analytics =
    supabase && user
      ? await getAttemptAnalytics(supabase, user.id, (itemId) => itemConcepts.get(itemId) ?? [], now)
      : { weakestConcepts: [] as ConceptMiss[], activity: [] as ActivityDay[], totalAttempts: 0 };

  const moduleProgress =
    supabase && user
      ? await getModuleProgress(supabase, user.id, getCheckpointIndex())
      : new Map<string, ModuleProgressRow>();

  const domains = domainScores(mastery, now);
  const overall = readiness(domains);
  const modules = getCurriculumModules();

  // Concept id → label and the lesson section that introduces it.
  const conceptLabels = getConceptIndex();
  const conceptLessons = getConceptLessonIndex();
  const conceptLinks = new Map<string, ConceptLink>(
    analytics.weakestConcepts.map((entry) => {
      const lesson = conceptLessons.get(entry.concept);
      return [
        entry.concept,
        {
          concept: entry.concept,
          label: conceptLabels.get(entry.concept)?.label ?? entry.concept,
          href: lesson ? `/learn/${lesson.moduleSlug}/${lesson.lessonSlug}` : null,
        },
      ];
    }),
  );

  const lessonCounts = new Map(
    modules.filter((m) => m.status === 'authored').map((m) => [m.slug, getLessons(m.slug).length]),
  );

  const onboarded = analytics.totalAttempts > 0 || mastery.size > 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-5 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      {!user ? (
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Signed out — showing the curriculum with baseline scores.{' '}
          <Link href="/login" className="cf-link text-[var(--accent)]">
            Sign in
          </Link>{' '}
          to track mastery and build a review queue.
        </p>
      ) : null}

      {user && !onboarded ? (
        <section className="mt-5 flex flex-wrap items-center gap-4 rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] p-5">
          <Compass size={18} className="shrink-0 text-[var(--accent)]" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold">Take the placement diagnostic first?</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
              Twenty questions, about ten minutes, and it works out what you can skip. Entirely
              optional — nothing is ever locked behind it.
            </p>
          </div>
          <Button asChild size="sm" className="shrink-0">
            <Link href="/placement">Start the diagnostic</Link>
          </Button>
        </section>
      ) : null}

      <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        {/* ── readiness + domain bars ─────────────────────────────── */}
        <div className="space-y-5">
          <section className="cf-card p-5" aria-labelledby="readiness-heading">
            <h2 id="readiness-heading" className="text-sm font-semibold">
              Readiness
            </h2>
            <p className="mt-1 text-xs text-[var(--text-subtle)]">Weighted across the four domains</p>
            <div className="mt-4 flex flex-wrap items-center gap-4 sm:gap-5">
              <ReadinessRing score={overall} />
              <div className="min-w-0">
                <p className="text-lg font-semibold" style={{ color: BAND_COLOR[band(overall)] }}>
                  {band(overall)}
                </p>
                <p className="mt-1 text-[0.82rem] leading-relaxed text-[var(--text-muted)]">{verdict(domains)}</p>
              </div>
            </div>

            <div className="mt-6 space-y-3.5">
              {(Object.keys(DOMAIN_LABELS) as (keyof typeof DOMAIN_LABELS)[]).map((domain) => (
                <MasteryBar key={domain} label={DOMAIN_LABELS[domain]} score={domains[domain]} />
              ))}
            </div>
          </section>

          <WeakestConcepts concepts={analytics.weakestConcepts} links={conceptLinks} />
        </div>

        <div className="space-y-5">
          {/* ── review due ───────────────────────────────────────── */}
          <section className="cf-card flex flex-wrap items-center gap-4 p-5" aria-labelledby="review-heading">
            <CalendarClock size={18} className="shrink-0 text-[var(--accent)]" aria-hidden />
            <div className="min-w-0 flex-1">
              <h2 id="review-heading" className="text-sm font-semibold">
                {due.count > 0 ? `Review: ${due.count} due` : 'Review: nothing due'}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {due.count > 0
                  ? `About ${due.minutes} minutes. Items return on a 1-3-7-16-35 day ladder.`
                  : 'Items arrive here when you miss them, or only get them right after a hint.'}
              </p>
            </div>
            <Button asChild size="sm" variant={due.count > 0 ? 'primary' : 'outline'} className="shrink-0">
              <Link href="/review">{due.count > 0 ? 'Start review' : 'Open review'}</Link>
            </Button>
          </section>

          {/* ── module grid ──────────────────────────────────────── */}
          <section aria-labelledby="modules-heading">
            <h2 id="modules-heading" className="mb-3 text-sm font-semibold">
              Modules
            </h2>
            <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {modules.map((module) => {
                const score = scoreFor(mastery, 'module', module.slug, now);
                const authored = module.status === 'authored';
                const bandName: Band = band(score);
                const progress = moduleProgress.get(module.slug);
                const totalLessons = lessonCounts.get(module.slug) ?? 0;
                return (
                  <li key={module.slug}>
                    <Link
                      href={moduleHref(module)}
                      className="block h-full rounded-[8px] border border-[var(--border)] p-4 transition-colors duration-150 hover:border-[var(--accent)] focus-visible:border-[var(--accent)]"
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="cf-mono text-xs text-[var(--text-subtle)]">
                          {String(module.number).padStart(2, '0')}
                        </span>
                        <span className="flex-1 text-[0.85rem] font-medium leading-snug">{module.title}</span>
                      </div>
                      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: authored ? `${score}%` : '0%',
                            background: authored ? BAND_COLOR[bandName] : 'transparent',
                          }}
                        />
                      </div>
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.7rem] text-[var(--text-subtle)]">
                        {authored ? (
                          <>
                            <span style={{ color: BAND_COLOR[bandName] }}>{bandName}</span>
                            {totalLessons > 0 ? (
                              <span>
                                · {progress?.lessonsComplete ?? 0}/{totalLessons} lessons
                              </span>
                            ) : null}
                            {progress?.labComplete ? <span>· lab done</span> : null}
                            {progress?.checkpointPct !== null && progress?.checkpointPct !== undefined ? (
                              <span>· checkpoint {progress.checkpointPct}%</span>
                            ) : null}
                          </>
                        ) : (
                          <span>Authored in phase {module.phase}</span>
                        )}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* ── activity ─────────────────────────────────────────── */}
          {analytics.activity.length > 0 ? (
            <ActivityHeatmap days={analytics.activity} streak={currentStreak(analytics.activity)} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ReadinessRing({ score }: { score: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const filled = (score / 100) * circumference;
  const name = band(score);
  return (
    <svg
      width="84"
      height="84"
      viewBox="0 0 84 84"
      className="shrink-0"
      role="img"
      aria-label={`Overall readiness: ${name}, ${Math.round(score)} out of 100`}
    >
      <circle cx="42" cy="42" r={radius} fill="none" stroke="var(--surface-2)" strokeWidth="7" />
      <circle
        cx="42"
        cy="42"
        r={radius}
        fill="none"
        stroke={BAND_COLOR[name]}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${filled} ${circumference}`}
        transform="rotate(-90 42 42)"
      />
      <text
        x="42"
        y="47"
        textAnchor="middle"
        fill="var(--text)"
        fontSize="18"
        fontWeight="600"
        fontFamily="var(--font-mono, monospace)"
      >
        {Math.round(score)}
      </text>
    </svg>
  );
}
