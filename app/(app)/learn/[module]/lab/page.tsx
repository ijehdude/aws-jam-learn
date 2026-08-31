import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Info } from 'lucide-react';
import { getAuthoredModuleSlugs, getCurriculumModule, getLab } from '@/lib/content/loader';
import { LabRunner } from '@/components/canvas/lab-runner';

export function generateStaticParams() {
  return getAuthoredModuleSlugs()
    .filter((slug) => getLab(slug))
    .map((slug) => ({ module: slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  return { title: getLab(slug)?.title ?? 'Lab' };
}

export default async function LabPage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const curriculum = getCurriculumModule(slug);
  const lab = getLab(slug);
  if (!curriculum || !lab) notFound();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-5 sm:py-10">
      <Link
        href={`/learn/${slug}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--accent)]"
      >
        <ArrowLeft size={13} aria-hidden />
        {curriculum.title}
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight">{lab.title}</h1>
      <p className="mt-3 max-w-[68ch] leading-relaxed text-[var(--text-muted)]">{lab.intro}</p>

      <p className="mt-4 mb-8 inline-flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] px-3 py-2 text-xs text-[var(--text-muted)]">
        <Info size={13} className="text-[var(--accent)]" aria-hidden />
        Simulated lab · {lab.estimatedMinutes} min · no AWS credentials, no provisioning, no charges
      </p>

      <LabRunner lab={lab} />
    </div>
  );
}
