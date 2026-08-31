/**
 * Supabase configuration is optional at build time.
 *
 * The PRD requires the app to stay fully usable with the AI layer disabled
 * (§12). We hold the same line for auth: content, lessons, diagrams and labs
 * are static and must render on a machine with no Supabase project attached,
 * so a missing key degrades to "signed out, progress not saved" rather than a
 * crash. Anything that genuinely needs a session says so at the point of use.
 */

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export function isSupabaseConfigured(): boolean {
  return SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;
}
