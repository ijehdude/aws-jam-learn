import Link from 'next/link';
import { ArrowRight, ArrowRightLeft, GitBranch, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/layout/footer';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { getCurriculumModules, moduleHref } from '@/lib/content/loader';

export default function LandingPage() {
  const modules = getCurriculumModules();
  const authored = modules.filter((m) => m.status === 'authored');

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-4 sm:px-5">
          <span className="font-semibold tracking-tight">CloudForge</span>
          <div className="ml-auto flex items-center gap-3">
            <ThemeToggle />
            <Link href="/dashboard" className="text-sm text-[var(--text-muted)] hover:text-[var(--text)]">
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-3xl px-4 py-14 sm:px-5 sm:py-20">
          <p className="mb-4 text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--accent)]">
            Architecture decision practice
          </p>
          <h1 className="text-[2rem] font-semibold leading-[1.15] tracking-tight sm:text-4xl lg:text-5xl">
            Learn to architect on AWS the way an architect actually works.
          </h1>
          <p className="mt-5 max-w-[62ch] text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
            By making trade-off decisions under constraints and getting graded on them — instead of
            memorising service names.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href={`/learn/${authored[0]?.slug ?? 'networking-1'}`}>
                Start with {authored[0]?.title ?? 'Networking'}
                <ArrowRight size={15} aria-hidden />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/dashboard">See the curriculum</Link>
            </Button>
          </div>
        </section>

        <section className="border-y border-[var(--border)] bg-[var(--surface-1)]">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3 sm:px-5 sm:py-14">
            {[
              {
                icon: ArrowRightLeft,
                title: 'Every wrong answer teaches twice',
                body: 'You are told why the distractor loses — and under what different constraint it would have been the right call. That single rule is what separates architecture training from a question bank.',
              },
              {
                icon: GitBranch,
                title: 'Diagrams you can argue with',
                body: 'Architecture drawings are a content type here, not decoration. Walk a request path stage by stage, then build the same topology yourself and have it validated.',
              },
              {
                icon: Repeat,
                title: 'Weak spots come back',
                body: 'Anything you miss enters a spaced-repetition queue on a 1-3-7-16-35 day ladder, and returns as a variant so you re-reason rather than recall an answer position.',
              },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <Icon size={18} className="mb-3 text-[var(--accent)]" aria-hidden />
                <h2 className="mb-2 text-sm font-semibold">{title}</h2>
                <p className="text-sm leading-relaxed text-[var(--text-muted)]">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-5 sm:py-14">
          <h2 className="mb-1 text-sm font-semibold">The curriculum</h2>
          <p className="mb-6 text-sm text-[var(--text-muted)]">
            {authored.length} of {modules.length} modules authored. Nothing is ever locked — the
            ordering is a recommendation, not a gate.
          </p>
          <ol className="grid gap-2 sm:grid-cols-2">
            {modules.map((module) => (
              <li
                key={module.slug}
                className="flex items-baseline gap-3 rounded-[8px] border border-[var(--border)] px-4 py-2.5"
              >
                <span className="cf-mono text-xs text-[var(--text-subtle)]">
                  {String(module.number).padStart(2, '0')}
                </span>
                {module.status === 'authored' ? (
                  <Link href={moduleHref(module)} className="text-sm text-[var(--accent)] hover:underline">
                    {module.title}
                  </Link>
                ) : (
                  <span className="text-sm text-[var(--text-subtle)]">{module.title}</span>
                )}
                {module.status === 'planned' ? (
                  <span className="ml-auto text-[0.7rem] text-[var(--text-subtle)]">phase {module.phase}</span>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      </main>

      <Footer />
    </div>
  );
}
