'use client';

import { useEffect, useRef } from 'react';
import { getBrowserSupabase } from '@/lib/supabase/client';

/**
 * Persists scroll position and last-lesson-read (§F2). Throttled, and a no-op
 * when signed out — the lesson itself is fully readable either way.
 */
export function LessonProgressTracker({
  moduleSlug,
  lessonSlug,
}: {
  moduleSlug: string;
  lessonSlug: string;
}) {
  const lastSaved = useRef(0);
  const maxPct = useRef(0);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;

    let userId: string | null = null;
    let cancelled = false;

    async function save(pct: number, force: boolean) {
      if (!supabase || !userId) return;
      const now = Date.now();
      if (!force && now - lastSaved.current < 5000) return;
      lastSaved.current = now;
      await supabase.from('lesson_progress').upsert(
        {
          user_id: userId,
          module_slug: moduleSlug,
          lesson_slug: lessonSlug,
          status: pct >= 85 ? 'complete' : 'in_progress',
          scroll_pct: Math.round(pct),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,module_slug,lesson_slug' },
      );
    }

    function currentPct() {
      const scrollable = document.body.scrollHeight - window.innerHeight;
      if (scrollable <= 0) return 100;
      return Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100));
    }

    function onScroll() {
      const pct = currentPct();
      if (pct > maxPct.current) maxPct.current = pct;
      void save(maxPct.current, false);
    }

    function onLeave() {
      void save(maxPct.current, true);
    }

    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (cancelled) return;
      userId = data.user?.id ?? null;
      if (!userId) return;

      // Restore the saved position before wiring up the listeners.
      const { data: row } = await supabase
        .from('lesson_progress')
        .select('scroll_pct')
        .eq('user_id', userId)
        .eq('module_slug', moduleSlug)
        .eq('lesson_slug', lessonSlug)
        .maybeSingle();

      const saved = row?.scroll_pct ?? 0;
      maxPct.current = saved;
      if (saved > 5 && saved < 95) {
        const scrollable = document.body.scrollHeight - window.innerHeight;
        window.scrollTo({ top: (saved / 100) * scrollable, behavior: 'auto' });
      }
      await save(Math.max(saved, currentPct()), true);

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('pagehide', onLeave);
    })();

    return () => {
      cancelled = true;
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onLeave);
      onLeave();
    };
  }, [moduleSlug, lessonSlug]);

  return null;
}
