import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { getItem } from '@/lib/content/loader';
import { toPublicItem } from '@/lib/content/schema';
import { SESSION_CAP, estimatedMinutes } from '@/lib/srs';
import { getServerSupabase } from '@/lib/supabase/server';
import { ItemRunner } from '@/components/items/item-runner';
import { isAiConfigured } from '@/lib/ai/config';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Review' };
export const dynamic = 'force-dynamic';

export default async function ReviewPage() {
  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  if (!supabase || !user) {
    return (
      <EmptyState
        title="Sign in to build a review queue"
        body="The queue is built from what you actually miss, so it needs an account to attach to. Everything else in CloudForge works without one."
        action={{ href: '/login', label: 'Sign in' }}
      />
    );
  }

  const { data } = await supabase
    .from('review_queue')
    .select('item_id,due_at,interval_d')
    .eq('user_id', user.id)
    .lte('due_at', new Date().toISOString())
    .order('due_at', { ascending: true })
    .limit(SESSION_CAP);

  const items = (data ?? [])
    .map((row) => getItem(row.item_id))
    .filter((item) => item !== undefined)
    .map(toPublicItem);

  if (items.length === 0) {
    const { data: upcoming } = await supabase
      .from('review_queue')
      .select('due_at')
      .eq('user_id', user.id)
      .order('due_at', { ascending: true })
      .limit(1);
    const next = upcoming?.[0]?.due_at ? new Date(upcoming[0].due_at) : null;

    return (
      <EmptyState
        title="Nothing due"
        body={
          next
            ? `Your next item is due ${next.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}. Reviews are spaced on a 1-3-7-16-35 day ladder — coming back early does not help.`
            : 'Nothing is queued yet. Items arrive here when you miss them, or get them right only after a hint.'
        }
        action={{ href: '/drill', label: 'Run a drill' }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-5 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Review</h1>
      <p className="mt-2 mb-8 flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
        <CalendarClock size={14} aria-hidden />
        {items.length} due · about {estimatedMinutes(items.length)} min
      </p>
      <ItemRunner items={items} context="review" title="Review" aiAvailable={isAiConfigured()} />
    </div>
  );
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action: { href: string; label: string };
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-5 sm:py-20">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mx-auto mt-3 max-w-[52ch] text-sm leading-relaxed text-[var(--text-muted)]">{body}</p>
      <Button asChild variant="outline" className="mt-6">
        <Link href={action.href}>{action.label}</Link>
      </Button>
    </div>
  );
}
