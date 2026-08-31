import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getChallenge, maxPointsFor } from '@/lib/content/loader';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * POST /api/forge/[id]/start — opens a run.
 *
 * The run row is the server's record of when the clock started. The client's
 * own timer is a display; the duration that scores is computed here from
 * started_at, so a paused tab or a edited clock changes nothing (AD1, AD5).
 */
const requestSchema = z.object({ mode: z.enum(['practice', 'ranked']) }).strict();

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const challenge = getChallenge(id);
  if (!challenge) return NextResponse.json({ error: 'Unknown challenge.' }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.', details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  // Signed out, or no Supabase project configured: the challenge is still
  // fully playable, it just is not recorded. Forge is a teaching surface
  // before it is a scoreboard.
  if (!supabase || !user) {
    return NextResponse.json({ runId: null, startedAt: new Date().toISOString(), persisted: false });
  }

  const { data, error } = await supabase.rpc('start_forge_run', {
    p_challenge_id: challenge.id,
    p_mode: parsed.data.mode,
    p_max_score: maxPointsFor(challenge),
  });

  if (error) {
    return NextResponse.json({ runId: null, startedAt: new Date().toISOString(), persisted: false });
  }

  return NextResponse.json({
    runId: typeof data === 'number' ? data : null,
    startedAt: new Date().toISOString(),
    persisted: true,
  });
}
