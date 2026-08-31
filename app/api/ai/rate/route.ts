import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * POST /api/ai/rate — logs a thumbs-down against the most recent AI
 * interaction for this user on this route, so the content team can review
 * where the model was unhelpful (§F7).
 *
 * Deliberately quiet: a failure here must never surface to the learner, who
 * has already had their answer.
 */
const requestSchema = z
  .object({
    route: z.enum(['explain', 'variant', 'coach', 'debrief']),
    itemId: z.string().max(120).optional(),
    rating: z.literal(-1),
  })
  .strict();

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return NextResponse.json({ ok: false }, { status: 401 });

  const { data } = await supabase
    .from('ai_interactions')
    .select('id')
    .eq('user_id', user.id)
    .eq('route', parsed.data.route)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (data?.id) {
    await supabase.rpc('rate_ai_interaction', { p_id: data.id, p_rating: parsed.data.rating });
  }

  return NextResponse.json({ ok: true });
}
