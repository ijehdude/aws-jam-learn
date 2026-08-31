import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, BookOpen, Server, Tag, ThumbsDown, ThumbsUp } from 'lucide-react';
import { getServicePage, getServicePages } from '@/lib/content/loader';
import { Badge } from '@/components/ui/badge';
import { DISCLAIMER } from '@/components/layout/footer';

export function generateStaticParams() {
  return [...getServicePages().keys()].map((service) => ({ service }));
}

export async function generateMetadata({ params }: { params: Promise<{ service: string }> }) {
  const { service: slug } = await params;
  const page = getServicePage(slug);
  if (!page) return {};
  return {
    title: page.service.name,
    description: page.service.oneLiner,
    alternates: { canonical: `/reference/${slug}` },
    openGraph: {
      title: `${page.service.name} — when to choose it`,
      description: page.service.oneLiner,
      type: 'article',
    },
  };
}

export default async function ServiceReferencePage({
  params,
}: {
  params: Promise<{ service: string }>;
}) {
  const { service: slug } = await params;
  const page = getServicePage(slug);
  if (!page) notFound();

  const { service, concepts, modules, lessons, itemCount, related } = page;

  // JSON-LD so the page is legible to search engines as a technical article
  // rather than as an undifferentiated block of text (§F9).
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: `${service.name} — when to choose it, and when not to`,
    description: service.oneLiner,
    articleSection: 'AWS architecture',
    about: { '@type': 'SoftwareApplication', name: service.name, applicationCategory: 'Cloud service' },
    keywords: concepts.map((c) => c.label).join(', '),
    isPartOf: { '@type': 'Course', name: 'CloudForge', description: 'Architecture decision practice for AWS' },
    disambiguatingDescription: DISCLAIMER,
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-5 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <Link
        href="/reference"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--accent)]"
      >
        <Server size={13} aria-hidden />
        Service reference
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{service.name}</h1>
      <p className="mt-3 max-w-[62ch] text-lg leading-relaxed text-[var(--text-muted)]">
        {service.oneLiner}
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <section
          className="rounded-[8px] border border-[var(--correct)] bg-[var(--correct-soft)] p-5"
          aria-labelledby="choose-heading"
        >
          <h2
            id="choose-heading"
            className="mb-3 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--correct)' }}
          >
            <ThumbsUp size={12} aria-hidden />
            Choose it when
          </h2>
          <ul className="space-y-2">
            {service.chooseWhen.map((reason) => (
              <li key={reason} className="flex gap-2 text-[0.85rem] leading-relaxed">
                <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full" style={{ background: 'var(--correct)' }} />
                {reason}
              </li>
            ))}
          </ul>
        </section>

        <section
          className="rounded-[8px] border border-[var(--incorrect)] bg-[var(--incorrect-soft)] p-5"
          aria-labelledby="avoid-heading"
        >
          <h2
            id="avoid-heading"
            className="mb-3 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--incorrect)' }}
          >
            <ThumbsDown size={12} aria-hidden />
            Look elsewhere when
          </h2>
          <ul className="space-y-2">
            {service.avoidWhen.map((reason) => (
              <li key={reason} className="flex gap-2 text-[0.85rem] leading-relaxed">
                <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full" style={{ background: 'var(--incorrect)' }} />
                {reason}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-9" aria-labelledby="concepts-heading">
        <h2 id="concepts-heading" className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Tag size={14} className="text-[var(--accent)]" aria-hidden />
          Concepts
        </h2>
        <dl className="space-y-2.5">
          {concepts.map((concept) => (
            <div key={concept.id} className="rounded-[8px] border border-[var(--border)] px-4 py-3">
              <dt className="text-[0.85rem] font-medium">{concept.label}</dt>
              <dd className="mt-1 text-[0.82rem] leading-relaxed text-[var(--text-muted)]">{concept.blurb}</dd>
            </div>
          ))}
        </dl>
      </section>

      {lessons.length > 0 ? (
        <section className="mt-9" aria-labelledby="lessons-heading">
          <h2 id="lessons-heading" className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <BookOpen size={14} className="text-[var(--accent)]" aria-hidden />
            Where it is taught
          </h2>
          <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-[8px] border border-[var(--border)]">
            {lessons.map((lesson) => (
              <li key={`${lesson.moduleSlug}/${lesson.lessonSlug}`}>
                <Link
                  href={`/learn/${lesson.moduleSlug}/${lesson.lessonSlug}`}
                  className="group flex items-start gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-[var(--surface-1)] sm:px-5"
                >
                  <span className="flex-1">
                    <span className="block text-[0.85rem] font-medium">{lesson.title}</span>
                    <span className="mt-1 block text-[0.8rem] leading-relaxed text-[var(--text-muted)]">
                      {lesson.summary}
                    </span>
                  </span>
                  <ArrowRight
                    size={13}
                    className="mt-1 shrink-0 text-[var(--text-subtle)] transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {modules.map((module) => (
          <Link
            key={module.slug}
            href={`/learn/${module.slug}`}
            className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--text-muted)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            {String(module.number).padStart(2, '0')} · {module.title}
          </Link>
        ))}
      </div>

      {itemCount > 0 ? (
        <section className="mt-9 rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)] p-5">
          <h2 className="text-sm font-semibold">Practise the decision</h2>
          <p className="mt-1.5 text-[0.85rem] leading-relaxed text-[var(--text-muted)]">
            {itemCount} drill {itemCount === 1 ? 'item covers' : 'items cover'} these concepts. Each
            one explains why the alternatives lose, and under what different constraint each would
            have won.
          </p>
          {modules[0] ? (
            <Link
              href={`/drill?module=${modules[0].slug}`}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
            >
              Start a drill
              <ArrowRight size={13} aria-hidden />
            </Link>
          ) : null}
        </section>
      ) : null}

      {related.length > 0 ? (
        <section className="mt-9" aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-3 text-sm font-semibold">
            Often compared with
          </h2>
          <div className="flex flex-wrap gap-2">
            {related.map((other) => (
              <Link key={other.slug} href={`/reference/${other.slug}`}>
                <Badge tone="accent">{other.name}</Badge>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <p className="mt-12 border-t border-[var(--border)] pt-6 text-xs leading-relaxed text-[var(--text-subtle)]">
        {DISCLAIMER}
      </p>
    </div>
  );
}
