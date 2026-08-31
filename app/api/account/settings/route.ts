import { NextResponse } from 'next/server';
import { getAccountSettings, saveAccountSettings, settingsSchema } from '@/lib/account';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/** PATCH /api/account/settings — learner preferences (§F10). */
export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }

  const parsed = settingsSchema.partial().strict().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request.', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) {
    return NextResponse.json({ error: 'Sign in to change your settings.' }, { status: 401 });
  }

  const merged = { ...(await getAccountSettings(supabase, user.id)), ...parsed.data };
  const saved = await saveAccountSettings(supabase, user.id, merged);
  if (!saved) {
    return NextResponse.json({ error: 'Could not save your settings.' }, { status: 500 });
  }

  return NextResponse.json({ settings: merged });
}
