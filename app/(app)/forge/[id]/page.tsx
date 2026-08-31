import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getChallenge, getChallenges, getCurriculumModule } from '@/lib/content/loader';
import { toPublicChallenge } from '@/lib/content/schema';
import { DOMAIN_LABELS } from '@/lib/mastery';
import { Badge } from '@/components/ui/badge';
import { ChallengeRunner } from '@/components/forge/challenge-runner';
import { isAiConfigured } from '@/lib/ai/config';
import { getCurrentUser } from '@/lib/supabase/server';

export function generateStaticParams() {
  return getChallenges().map((challenge) => ({ id: challenge.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const challenge = getChallenge(id);
  if (!challenge) return {};
  return { title: `${challenge.title} — Forge Mode` };
}

export default async function ChallengePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const challenge = getChallenge(id);
  if (!challenge) notFound();

  // toPublicChallenge is what stands between the answer key and the browser:
  // it strips `correct`, `why`, `constraint_flip` and every hint, and shuffles
  // the options with a per-task seed (§12, AD1).
  const publicChallenge = toPublicChallenge(challenge);
  const user = await getCurrentUser();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-5 sm:py-10">
      <Link
        href="/forge"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--accent)]"
      >
        <ArrowLeft size={13} aria-hidden />
        Forge Mode
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{challenge.title}</h1>

      <div className="mt-3 mb-7 flex flex-wrap items-center gap-2">
        <Badge tone="accent">{DOMAIN_LABELS[challenge.domain]}</Badge>
        <Badge className="capitalize">{challenge.difficulty}</Badge>
        {challenge.modules.map((slug) => {
          const module = getCurriculumModule(slug);
          return module ? <Badge key={slug}>{module.title}</Badge> : null;
        })}
      </div>

      <ChallengeRunner
        challenge={publicChallenge}
        signedIn={user !== null}
        aiAvailable={isAiConfigured() && user !== null}
      />
    </div>
  );
}
