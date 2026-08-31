import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSupabase } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * The phrase the learner must type. Deliberately not "yes" — deletion has no
 * undo, so it should take a moment of deliberate typing. Kept in step with
 * CONFIRMATION in components/settings/data-controls.tsx; a route file may not
 * export anything Next.js does not recognise, so it cannot be shared from here.
 */
const DELETE_CONFIRMATION = 'delete my account';

/**
 * POST /api/account/delete — irreversible (§F10).
 *
 * Deletes the auth row, and every learner table cascades from it: progress,
 * attempts, mastery, review queue, lab progress, Forge runs and AI interaction
 * records. Nothing is soft-deleted and nothing is retained for analytics.
 */
const requestSchema = z.object({ confirmation: z.string().max(120) }).strict();

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (parsed.data.confirmation.trim().toLowerCase() !== DELETE_CONFIRMATION) {
    return NextResponse.json(
      { error: `Type "${DELETE_CONFIRMATION}" exactly to confirm.` },
      { status: 400 },
    );
  }

  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  if (!supabase || !user) {
    return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  }

  const { error } = await supabase.rpc('delete_my_account');
  if (error) {
    return NextResponse.json(
      { error: 'Your account could not be deleted. Nothing was removed.' },
      { status: 500 },
    );
  }

  // The session is now backed by a user that no longer exists; clear it so the
  // browser is not left holding a token for a deleted account.
  await supabase.auth.signOut();

  return NextResponse.json({ deleted: true });
}
