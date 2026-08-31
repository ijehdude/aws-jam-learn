'use client';

import { useState } from 'react';
import { Github, Loader2, Mail } from 'lucide-react';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined;

  async function sendMagicLink(event: React.FormEvent) {
    event.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    setState('sending');
    setError(null);
    const { error: authError } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    });
    if (authError) {
      setError(authError.message);
      setState('idle');
      return;
    }
    setState('sent');
  }

  async function signInWithGithub() {
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({ provider: 'github', options: { redirectTo } });
  }

  if (state === 'sent') {
    return (
      <p
        aria-live="polite"
        className="mt-7 rounded-[8px] border border-[var(--correct)] bg-[var(--correct-soft)] p-4 text-sm leading-relaxed"
      >
        Check <span className="font-medium">{email}</span> for a sign-in link. It is valid for one
        hour and works once.
      </p>
    );
  }

  return (
    <div className="mt-7 space-y-4">
      <form onSubmit={sendMagicLink} className="space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
            className="h-11 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface-0)] px-3 text-sm"
          />
        </label>
        <Button type="submit" size="lg" className="w-full" disabled={state === 'sending' || !email}>
          {state === 'sending' ? (
            <>
              <Loader2 size={15} className="animate-spin" aria-hidden />
              Sending…
            </>
          ) : (
            <>
              <Mail size={15} aria-hidden />
              Email me a link
            </>
          )}
        </Button>
      </form>

      {error ? (
        <p role="alert" className="text-sm text-[var(--incorrect)]">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-3 text-xs text-[var(--text-subtle)]">
        <span className="h-px flex-1 bg-[var(--border)]" />
        or
        <span className="h-px flex-1 bg-[var(--border)]" />
      </div>

      <Button type="button" variant="outline" size="lg" className="w-full" onClick={signInWithGithub}>
        <Github size={15} aria-hidden />
        Continue with GitHub
      </Button>
    </div>
  );
}
