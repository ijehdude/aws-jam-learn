import Link from 'next/link';
import { Hexagon } from 'lucide-react';
import { Footer } from '@/components/layout/footer';
import { LoginForm } from '@/components/layout/login-form';
import { isSupabaseConfigured } from '@/lib/supabase/env';

export const metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-semibold tracking-tight">
            <Hexagon size={18} className="text-[var(--accent)]" aria-hidden />
            CloudForge
          </Link>

          <h1 className="text-center text-xl font-semibold tracking-tight">Sign in</h1>
          <p className="mx-auto mt-2 max-w-[38ch] text-center text-sm leading-relaxed text-[var(--text-muted)]">
            No passwords. We email you a link, or you use GitHub.
          </p>

          {isSupabaseConfigured() ? (
            <LoginForm />
          ) : (
            <div className="mt-7 rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] p-4 text-sm leading-relaxed text-[var(--text-muted)]">
              Supabase is not configured on this deployment, so accounts are unavailable. Lessons,
              diagrams, drills and labs all work without one — progress just is not saved.{' '}
              <Link href="/learn/networking-1" className="cf-link text-[var(--accent)]">
                Start learning
              </Link>
              .
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
