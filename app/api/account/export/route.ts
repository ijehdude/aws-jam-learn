import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * GET /api/account/export — everything CloudForge holds about you, as JSON
 * (§F10).
 *
 * Assembled by a `security invoker` function, so it runs under the caller's
 * own RLS context and cannot return anybody else's rows even if it tried.
 */
export async function GET() {
  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  if (!supabase || !user) {
    return NextResponse.json({ error: 'Sign in to export your data.' }, { status: 401 });
  }

  const { data, error } = await supabase.rpc('export_my_data');
  if (error || !data) {
    return NextResponse.json({ error: 'Could not assemble your export.' }, { status: 500 });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="cloudforge-export-${stamp}.json"`,
      // An export is personal and must never be cached by anything in front
      // of the app.
      'cache-control': 'no-store, private',
    },
  });
}
