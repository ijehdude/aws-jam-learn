/**
 * Learner preferences (§F10). Stored in profiles.settings, which is jsonb, so
 * this module is the one place that knows its shape — a new preference means a
 * change here and nowhere else.
 */
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

export const settingsSchema = z
  .object({
    /** When true the server refuses every AI route for this learner (§12). */
    ai_opt_out: z.boolean().default(false),
  })
  .strict();

export type AccountSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: AccountSettings = { ai_opt_out: false };

export async function getAccountSettings(
  supabase: SupabaseClient,
  userId: string,
): Promise<AccountSettings> {
  const { data } = await supabase.from('profiles').select('settings').eq('id', userId).maybeSingle();
  const parsed = settingsSchema.safeParse(data?.settings ?? {});
  // An unrecognised or hand-edited value falls back to the defaults rather
  // than failing the page — settings are a convenience, not a gate.
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export async function saveAccountSettings(
  supabase: SupabaseClient,
  userId: string,
  settings: AccountSettings,
): Promise<boolean> {
  const { error } = await supabase.from('profiles').update({ settings }).eq('id', userId);
  return !error;
}
