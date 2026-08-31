import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import {
  getAuthoredModuleSlugs,
  getCheckpoint,
  getCurriculumModule,
  getItem,
} from '@/lib/content/loader';
import { toPublicItem } from '@/lib/content/schema';
import { ItemRunner } from '@/components/items/item-runner';
import { isAiConfigured } from '@/lib/ai/config';

export function generateStaticParams() {
  return getAuthoredModuleSlugs()
    .filter((slug) => getCheckpoint(slug))
    .map((slug) => ({ module: slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  return { title: `${getCurriculumModule(slug)?.title ?? 'Module'} — checkpoint` };
}

export default async function CheckpointPage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const curriculum = getCurriculumModule(slug);
  const checkpoint = getCheckpoint(slug);
  if (!curriculum || !checkpoint) notFound();

  // Answer keys are stripped here, on the server. The client receives stems and
  // option text only (AD1) — correctness comes back from /api/attempts.
  const items = checkpoint.items
    .map((id) => getItem(id))
    .filter((item) => item !== undefined)
    .map(toPublicItem);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-5 sm:py-10">
      <Link
        href={`/learn/${slug}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--accent)]"
      >
        <ArrowLeft size={13} aria-hidden />
        {curriculum.title}
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight">{checkpoint.title}</h1>
      <p className="mt-2 mb-8 max-w-[62ch] text-sm leading-relaxed text-[var(--text-muted)]">
        {items.length} mixed items. Pass mark {checkpoint.passScore}%. Feedback appears after each
        answer, and anything you miss enters your review queue on a one-day interval.
      </p>

      <ItemRunner items={items} context="checkpoint" title="Checkpoint" passScore={checkpoint.passScore} aiAvailable={isAiConfigured()} />
    </div>
  );
}
