import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Service-role client. SERVER ONLY, and only for `scripts/seed-content.ts`
 * (PRD §12). It bypasses RLS entirely — never import this from anything that
 * runs in response to a user request.
 */
export function getAdminSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for the admin client.',
    );
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
