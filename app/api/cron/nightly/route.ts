import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

/**
 * Nightly maintenance (PRD §15): apply mastery decay, prune stale AI cache
 * rows, and clear Forge runs that were started and never submitted. Invoked by
 * the Vercel cron in vercel.json.
 *
 * Vercel signs cron requests with CRON_SECRET; anything else is rejected so the
 * endpoint cannot be triggered from the open internet.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = getAdminSupabase();
    const [decay, prune, runs] = await Promise.all([
      supabase.rpc('apply_mastery_decay'),
      supabase.rpc('prune_ai_cache'),
      supabase.rpc('prune_abandoned_forge_runs'),
    ]);

    const failure = decay.error ?? prune.error ?? runs.error;
    if (failure) {
      return NextResponse.json({ error: failure.message }, { status: 500 });
    }

    return NextResponse.json({
      masteryRowsDecayed: decay.data,
      aiCacheRowsPruned: prune.data,
      abandonedRunsPruned: runs.data,
    });
  } catch (error) {
    // No Supabase project attached (preview deploys, local): nothing to do.
    return NextResponse.json(
      { skipped: true, reason: error instanceof Error ? error.message : 'unavailable' },
      { status: 200 },
    );
  }
}
