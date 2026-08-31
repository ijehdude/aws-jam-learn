import Link from 'next/link';
import { getCurriculumModules, getPlacementPool } from '@/lib/content/loader';
import { PlacementRunner } from '@/components/items/placement-runner';

export const metadata = { title: 'Placement diagnostic' };

export default function PlacementPage() {
  const pool = getPlacementPool();
  const modules = getCurriculumModules()
    .filter((m) => pool.has(m.slug))
    .map((m) => ({ slug: m.slug, number: m.number, title: m.title }));

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-5 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Placement diagnostic</h1>
      <p className="mt-2 mb-8 max-w-[62ch] text-sm leading-relaxed text-[var(--text-muted)]">
        Twenty questions across {modules.length} modules, to work out what you can skip. It takes
        about ten minutes, you can stop early, and the result is a{' '}
        <strong>recommended order</strong> — nothing is ever locked.{' '}
        <Link href="/dashboard" className="cf-link text-[var(--accent)]">
          Skip it
        </Link>{' '}
        and start wherever you like.
      </p>

      <PlacementRunner modules={modules} />
    </div>
  );
}
