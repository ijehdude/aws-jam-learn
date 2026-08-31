/**
 * AI response cache (PRD §F7). Keyed so an item edit invalidates it.
 *
 * The key is a hash of route + inputs + the item's content hash, which means
 * changing a stem or an explanation in /content automatically orphans every
 * cached response for it rather than serving stale reasoning.
 */
import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export function cacheKey(parts: (string | null | undefined)[]): string {
  return crypto.createHash('sha256').update(parts.filter(Boolean).join(' ')).digest('hex');
}

export interface CacheHit<T> {
  payload: T;
  ageSeconds: number;
}

export async function readCache<T>(
  supabase: SupabaseClient,
  key: string,
): Promise<CacheHit<T> | null> {
  const { data, error } = await supabase
    .from('ai_cache')
    .select('payload,created_at')
    .eq('cache_key', key)
    .maybeSingle();
  if (error || !data) return null;
  return {
    payload: data.payload as T,
    ageSeconds: Math.round((Date.now() - new Date(data.created_at).getTime()) / 1000),
  };
}

export async function writeCache(
  supabase: SupabaseClient,
  key: string,
  payload: unknown,
): Promise<void> {
  await supabase.from('ai_cache').upsert(
    { cache_key: key, payload, created_at: new Date().toISOString() },
    { onConflict: 'cache_key' },
  );
}
