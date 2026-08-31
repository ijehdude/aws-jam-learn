import Link from 'next/link';
import { Server } from 'lucide-react';
import { getServicePages } from '@/lib/content/loader';
import { DISCLAIMER } from '@/components/layout/footer';

export const metadata = {
  title: 'Service reference',
  description:
    'When to choose each AWS service and when not to — assembled from the concepts each one covers, with the lessons and drills that teach them.',
};

export default function ReferenceIndexPage() {
  const pages = [...getServicePages().values()].sort((a, b) =>
    a.service.name.localeCompare(b.service.name),
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-5 sm:py-12">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Service reference</h1>
      <p className="mt-3 mb-8 max-w-[62ch] leading-relaxed text-[var(--text-muted)]">
        One page per service covered by the curriculum: what it is, when to choose it, and — more
        usefully — when not to. Each page links to the lessons that teach it and the drills that
        test the decision.
      </p>

      <ul className="grid gap-2.5 sm:grid-cols-2">
        {pages.map(({ service, itemCount }) => (
          <li key={service.slug}>
            <Link
              href={`/reference/${service.slug}`}
              className="block h-full rounded-[8px] border border-[var(--border)] p-4 transition-colors duration-150 hover:border-[var(--accent)]"
            >
              <h2 className="flex items-center gap-2 text-[0.9rem] font-medium">
                <Server size={13} className="shrink-0 text-[var(--accent)]" aria-hidden />
                {service.name}
              </h2>
              <p className="mt-1.5 text-[0.8rem] leading-relaxed text-[var(--text-muted)]">
                {service.oneLiner}
              </p>
              <p className="mt-2 text-[0.7rem] text-[var(--text-subtle)]">
                {itemCount} {itemCount === 1 ? 'drill' : 'drills'}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-10 text-xs leading-relaxed text-[var(--text-subtle)]">{DISCLAIMER}</p>
    </div>
  );
}
