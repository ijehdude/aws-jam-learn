import Link from 'next/link';
import { Suspense } from 'react';
import { getAuthoredModuleSlugs, getCheckpoint, getCurriculumModule, getItemsForModule } from '@/lib/content/loader';
import { toPublicItem } from '@/lib/content/schema';
import { ItemRunner } from '@/components/items/item-runner';
import { isAiConfigured } from '@/lib/ai/config';

export const metadata = { title: 'Trade-off drill' };

/**
 * Beat 3 — DECIDE. The drill pool is every item in the module that the
 * checkpoint does not reserve, so a checkpoint is never a replay of the drill.
 */
function drillPool(moduleSlug: string) {
  const reserved = new Set(getCheckpoint(moduleSlug)?.items ?? []);
  return getItemsForModule(moduleSlug)
    .filter((item) => !reserved.has(item.id))
    .map(toPublicItem);
}

export default async function DrillPage({
  searchParams,
}: {
  searchParams: Promise<{ module?: string }>;
}) {
  const { module: requested } = await searchParams;
  const authored = getAuthoredModuleSlugs();
  const moduleSlug = requested && authored.includes(requested) ? requested : authored[0];

  if (!moduleSlug) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-5 sm:py-16">
        <h1 className="text-2xl font-semibold tracking-tight">No modules authored yet</h1>
      </div>
    );
  }

  const items = drillPool(moduleSlug);
  const curriculum = getCurriculumModule(moduleSlug);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-5 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Trade-off drill</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">
        {curriculum?.title} · {items.length} items
      </p>

      <nav aria-label="Choose a module" className="mt-4 mb-8 flex flex-wrap gap-1.5">
        {authored.map((slug) => (
          <Link
            key={slug}
            href={`/drill?module=${slug}`}
            className={
              slug === moduleSlug
                ? 'rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 text-xs text-[var(--accent)]'
                : 'rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--text-muted)] hover:border-[var(--accent)]'
            }
          >
            {getCurriculumModule(slug)?.title ?? slug}
          </Link>
        ))}
      </nav>

      <Suspense>
        <ItemRunner items={items} context="drill" title="Drill" aiAvailable={isAiConfigured()} />
      </Suspense>
    </div>
  );
}
