/**
 * The gate every AI route passes through before it costs anything (§12).
 *
 * Order matters: cheapest check first. Configuration, then authentication,
 * then the learner's own opt-out, then the global budget, then the per-user
 * rate limit — so an unconfigured deployment never touches the database, and
 * an exhausted budget never bothers to count anyone's calls.
 */
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { getAccountSettings } from '@/lib/account';
import { RATE_LIMITS, UNAVAILABLE_MESSAGE, dailyTokenBudget, isAiConfigured, type AiRoute } from './config';

export type GuardResult =
  | { ok: true; user: User; supabase: SupabaseClient }
  | { ok: false; status: number; body: { error: string; reason: string; retryAfter?: string } };

export interface GuardContext {
  supabase: SupabaseClient | null;
  user: User | null;
}

export async function guardAiRequest(route: AiRoute, ctx: GuardContext): Promise<GuardResult> {
  // 1. Is the layer switched on at all? Costs nothing to check.
  if (!isAiConfigured()) {
    return {
      ok: false,
      status: 503,
      body: { error: UNAVAILABLE_MESSAGE, reason: 'not-configured' },
    };
  }

  // 2. Anonymous visitors get no AI routes at all (§12).
  if (!ctx.supabase || !ctx.user) {
    return {
      ok: false,
      status: 401,
      body: {
        error: 'Sign in to use AI help. Everything else works without an account.',
        reason: 'unauthenticated',
      },
    };
  }

  const { supabase, user } = ctx;

  // 3. The learner's own choice outranks the budget and the rate limit.
  const settings = await getAccountSettings(supabase, user.id);
  if (settings.ai_opt_out) {
    return {
      ok: false,
      status: 403,
      body: {
        error: 'AI help is switched off for your account. You can turn it back on in settings.',
        reason: 'opted-out',
      },
    };
  }

  // 4. Global daily budget. When it is gone, it is gone for everyone.
  const { data: spent } = await supabase.rpc('ai_tokens_today');
  if (typeof spent === 'number' && spent >= dailyTokenBudget()) {
    return {
      ok: false,
      status: 429,
      body: { error: UNAVAILABLE_MESSAGE, reason: 'budget-exhausted', retryAfter: 'tomorrow' },
    };
  }

  // 5. Per-user sliding windows.
  const limits = RATE_LIMITS[route];
  if (limits.perHour !== undefined) {
    const { data: hourly } = await supabase.rpc('ai_calls_in_window', {
      p_route: route,
      p_window: '1 hour',
    });
    if (typeof hourly === 'number' && hourly >= limits.perHour) {
      return {
        ok: false,
        status: 429,
        body: {
          error: `That is ${limits.perHour} AI explanations this hour — the limit. The seeded explanations are still there, and they are the authoritative ones.`,
          reason: 'rate-limited',
          retryAfter: 'in an hour',
        },
      };
    }
  }
  if (limits.perDay !== undefined) {
    const { data: daily } = await supabase.rpc('ai_calls_in_window', {
      p_route: route,
      p_window: '24 hours',
    });
    if (typeof daily === 'number' && daily >= limits.perDay) {
      return {
        ok: false,
        status: 429,
        body: {
          error: `That is ${limits.perDay} for today — the daily limit for this feature.`,
          reason: 'rate-limited',
          retryAfter: 'tomorrow',
        },
      };
    }
  }

  return { ok: true, user, supabase };
}
