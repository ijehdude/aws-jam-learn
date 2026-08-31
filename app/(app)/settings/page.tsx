import Link from 'next/link';
import { Sparkles, User } from 'lucide-react';
import { getAccountSettings } from '@/lib/account';
import { isAiConfigured } from '@/lib/ai/config';
import { getServerSupabase } from '@/lib/supabase/server';
import { Button } from '@/components/ui/button';
import { AiToggle } from '@/components/settings/ai-toggle';
import { DataControls } from '@/components/settings/data-controls';

export const metadata = { title: 'Settings' };

// Reads the signed-in user, so it cannot be static.
export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const supabase = await getServerSupabase();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  if (!supabase || !user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-5 sm:py-16">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-3 max-w-[60ch] leading-relaxed text-[var(--text-muted)]">
          Settings live with an account. Everything you have done so far in this
          browser stays where it is — signing in starts recording it, and does
          not overwrite anything.
        </p>
        <Button asChild className="mt-6">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  const settings = await getAccountSettings(supabase, user.id);
  const aiConfigured = isAiConfigured();

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-5 sm:py-12">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h1>

      <section className="mt-8" aria-labelledby="account-heading">
        <h2 id="account-heading" className="flex items-center gap-2 text-sm font-semibold">
          <User size={14} className="text-[var(--accent)]" aria-hidden />
          Account
        </h2>
        <dl className="mt-3 divide-y divide-[var(--border)] overflow-hidden rounded-[8px] border border-[var(--border)] text-[0.85rem]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
            <dt className="text-[var(--text-subtle)]">Signed in as</dt>
            <dd className="cf-mono text-[0.8rem]">{user.email ?? 'no email on this account'}</dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
            <dt className="text-[var(--text-subtle)]">Member since</dt>
            <dd>{new Date(user.created_at).toLocaleDateString('en-GB', { dateStyle: 'long' })}</dd>
          </div>
        </dl>
      </section>

      <section className="mt-9" aria-labelledby="ai-heading">
        <h2 id="ai-heading" className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles size={14} className="text-[var(--accent)]" aria-hidden />
          AI help
        </h2>
        {aiConfigured ? (
          <AiToggle initial={settings.ai_opt_out} />
        ) : (
          <p className="mt-3 max-w-[62ch] rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] px-4 py-3 text-[0.85rem] leading-relaxed text-[var(--text-muted)]">
            This deployment has no AI provider configured, so the optional AI
            features are switched off for everyone. Nothing else is affected:
            every explanation, grade and score in CloudForge is authored content
            computed deterministically.
          </p>
        )}
      </section>

      <DataControls />

      <p className="mt-10 border-t border-[var(--border)] pt-6 text-[0.78rem] leading-relaxed text-[var(--text-subtle)]">
        CloudForge stores your progress and nothing else. AI requests are logged
        as a route name, a hash of the input and a token count — never the text
        you typed.
      </p>
    </div>
  );
}
