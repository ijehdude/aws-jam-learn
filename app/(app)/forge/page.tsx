import Link from 'next/link';
import { Award, Flame, Timer } from 'lucide-react';
import { getChallenges, maxPointsFor } from '@/lib/content/loader';
import { toPublicChallenge, type DomainId } from '@/lib/content/schema';
import { DOMAIN_LABELS } from '@/lib/mastery';
import { medalFor, formatClock, type Medal } from '@/lib/forge';
import { Badge } from '@/components/ui/badge';
import { getServerSupabase } from '@/lib/supabase/server';
import { isLeaderboardEnabled } from '@/lib/features';

export const metadata = {
  title: 'Forge Mode',
  description:
    'Timed, scored architecture challenges. Read the situation, make the decisions, and compare your architecture against a reference in the debrief.',
};

const DOMAIN_ORDER: DomainId[] = ['secure', 'resilient', 'performant', 'cost'];

interface Best {
  score: number;
  maxScore: number;
  durationS: number | null;
  runs: number;
}

/** Personal history (§F5): the learner's best run per challenge. */
async function personalBests(): Promise<Map<string, Best>> {
  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return new Map();

  const { data } = await supabase
    .from('forge_runs')
    .select('challenge_id,score,max_score,duration_s')
    .eq('user_id', user.id)
    .not('completed_at', 'is', null);

  const bests = new Map<string, Best>();
  for (const row of data ?? []) {
    const current = bests.get(row.challenge_id);
    if (!current) {
      bests.set(row.challenge_id, {
        score: row.score,
        maxScore: row.max_score,
        durationS: row.duration_s,
        runs: 1,
      });
      continue;
    }
    bests.set(row.challenge_id, {
      score: Math.max(current.score, row.score),
      maxScore: row.max_score,
      durationS:
        row.score > current.score ? row.duration_s : current.durationS,
      runs: current.runs + 1,
    });
  }
  return bests;
}

function medalOf(best: Best): Medal {
  return medalFor(best.maxScore === 0 ? 0 : Math.round((best.score / best.maxScore) * 100));
}

export default async function ForgePage() {
  const challenges = getChallenges().map(toPublicChallenge);
  const bests = await personalBests();
  const leaderboardOn = isLeaderboardEnabled();

  const completed = [...bests.values()].length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-12">
      <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight sm:text-3xl">
        <Flame size={22} className="text-[var(--accent)]" aria-hidden />
        Forge Mode
      </h1>
      <p className="mt-3 max-w-[64ch] leading-relaxed text-[var(--text-muted)]">
        A situation, a clock, and three to five decisions with no obviously right
        answer. Hints are available and they cost points. At the end you get your
        architecture side by side with a reference one, and the reasoning for
        every decision either way.
      </p>

      {completed > 0 ? (
        <p className="mt-4 text-[0.85rem] text-[var(--text-subtle)]">
          {completed} of {challenges.length} attempted
          {leaderboardOn ? ' · leaderboard on' : ''}
        </p>
      ) : null}

      {DOMAIN_ORDER.map((domain) => {
        const inDomain = challenges.filter((c) => c.domain === domain);
        if (inDomain.length === 0) return null;
        return (
          <section key={domain} className="mt-9" aria-labelledby={`domain-${domain}`}>
            <h2 id={`domain-${domain}`} className="mb-3 text-sm font-semibold">
              {DOMAIN_LABELS[domain]}
            </h2>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {inDomain.map((challenge) => {
                const best = bests.get(challenge.id);
                return (
                  <li key={challenge.id}>
                    <Link
                      href={`/forge/${challenge.id}`}
                      className="flex h-full flex-col rounded-[10px] border border-[var(--border)] p-4 transition-colors duration-150 hover:border-[var(--accent)] sm:p-5"
                    >
                      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                        <h3 className="text-[0.95rem] font-medium">{challenge.title}</h3>
                        {best ? (
                          <Badge tone={medalOf(best) === 'none' ? 'neutral' : 'accent'}>
                            <Award size={10} aria-hidden />
                            {best.score}/{best.maxScore}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="flex-1 text-[0.82rem] leading-relaxed text-[var(--text-muted)]">
                        {challenge.brief.split('. ').slice(0, 2).join('. ')}.
                      </p>
                      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.7rem] text-[var(--text-subtle)]">
                        <span className="inline-flex items-center gap-1">
                          <Timer size={10} aria-hidden />
                          {Math.round(challenge.timeLimitSeconds / 60)} min
                        </span>
                        <span>{challenge.tasks.length} decisions</span>
                        <span>{challenge.maxPoints} points</span>
                        <span className="capitalize">{challenge.difficulty}</span>
                        {best?.durationS != null ? (
                          <span>best {formatClock(best.durationS)}</span>
                        ) : null}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
