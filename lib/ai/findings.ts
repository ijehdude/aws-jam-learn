/**
 * Deterministic analysis for the coach route (PRD §F7).
 *
 * This is the half that computes. The model is only allowed to narrate what
 * comes out of here — it never decides what a weakness is, never re-ranks, and
 * never sees a raw attempt log it could draw its own conclusions from.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { DOMAIN_LABELS, band } from '@/lib/mastery';
import type { DomainId } from '@/lib/content/schema';
import { domainScores, getAttemptAnalytics, getDueSummary, getMastery, scoreFor } from '@/lib/progress';

export interface CoachFindings {
  weakestModules: { slug: string; title: string; score: number; band: string }[];
  weakestConcepts: { concept: string; label: string; missRate: number; attempts: number }[];
  domainScores: { domain: string; label: string; score: number; band: string }[];
  recentAccuracy: number;
  totalAttempts: number;
  reviewDue: number;
}

export interface FindingsContext {
  modules: { slug: string; title: string }[];
  conceptsForItem: (itemId: string) => string[];
  conceptLabel: (concept: string) => string;
}

export async function computeCoachFindings(
  supabase: SupabaseClient,
  userId: string,
  ctx: FindingsContext,
  now: Date,
): Promise<CoachFindings> {
  const mastery = await getMastery(supabase, userId);
  const analytics = await getAttemptAnalytics(supabase, userId, ctx.conceptsForItem, now);
  const due = await getDueSummary(supabase, userId, now);

  const domains = domainScores(mastery, now);

  // Accuracy over the most recent 30 attempts (§F7 says "last 30 attempts").
  const { data: recent } = await supabase
    .from('attempts')
    .select('correct')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);
  const recentRows = recent ?? [];
  const recentAccuracy =
    recentRows.length === 0 ? 0 : recentRows.filter((r) => r.correct).length / recentRows.length;

  const weakestModules = ctx.modules
    .map((m) => {
      const score = scoreFor(mastery, 'module', m.slug, now);
      return { slug: m.slug, title: m.title, score, band: band(score) };
    })
    // Only report a module we have actual evidence for.
    .filter((m) => mastery.has(`module:${m.slug}`))
    .sort((a, b) => a.score - b.score)
    .slice(0, 3);

  return {
    weakestModules,
    weakestConcepts: analytics.weakestConcepts.map((c) => ({
      concept: c.concept,
      label: ctx.conceptLabel(c.concept),
      missRate: c.missRate,
      attempts: c.attempts,
    })),
    domainScores: (Object.keys(DOMAIN_LABELS) as DomainId[]).map((d) => ({
      domain: d,
      label: DOMAIN_LABELS[d],
      score: domains[d],
      band: band(domains[d]),
    })),
    recentAccuracy,
    totalAttempts: analytics.totalAttempts,
    reviewDue: due.count,
  };
}
