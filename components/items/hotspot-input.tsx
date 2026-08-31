'use client';

import { getDiagram } from '@/content/diagrams';
import type { PublicHotspotRegion } from '@/lib/content/schema';
import { cn } from '@/lib/utils';

/**
 * `hotspot` input (§F3) — click the flawed component in a rendered diagram.
 *
 * Every region is a real <button> layered over the diagram, so the whole thing
 * is tabbable, and a list-based alternative sits underneath for anyone who
 * cannot work with the spatial version (§11).
 */
export function HotspotInput({
  diagramId,
  regions,
  selected,
  disabled,
  onSelect,
}: {
  diagramId: string;
  regions: PublicHotspotRegion[];
  selected: string | null;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  const def = getDiagram(diagramId);
  if (!def) {
    return (
      <p role="alert" className="text-sm text-[var(--incorrect)]">
        Unknown diagram <code>{diagramId}</code> — the content lint should have caught this.
      </p>
    );
  }

  const { Component } = def;

  return (
    <div className="space-y-3">
      <div
        tabIndex={0}
        role="group"
        aria-label={`${def.title} — scrollable diagram`}
        className="cf-scroll-x relative rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] p-4"
      >
        <div className="relative">
          <Component />
          {/* Regions are positioned as percentages of the diagram box so the
              overlay tracks the SVG at every viewport width. */}
          <div className="pointer-events-none absolute inset-0">
            {regions.map((region) => (
              <button
                key={region.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelect(region.id)}
                aria-label={region.label}
                aria-pressed={selected === region.id}
                style={{
                  position: 'absolute',
                  left: `${region.x}%`,
                  top: `${region.y}%`,
                  width: `${region.w}%`,
                  height: `${region.h}%`,
                }}
                className={cn(
                  'pointer-events-auto rounded-[6px] border-2 transition-colors duration-150',
                  selected === region.id
                    ? 'border-[var(--accent)] bg-[var(--accent)]/15'
                    : 'border-transparent hover:border-[var(--accent)] hover:bg-[var(--accent)]/10',
                  disabled && 'pointer-events-none',
                )}
              />
            ))}
          </div>
        </div>
      </div>

      <details className="rounded-[8px] border border-[var(--border)]">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center px-3 text-xs text-[var(--text-subtle)]">
          Choose from a list instead
        </summary>
        <div role="radiogroup" aria-label="Components" className="flex flex-col gap-1.5 border-t border-[var(--border)] p-2">
          {regions.map((region) => (
            <button
              key={region.id}
              type="button"
              role="radio"
              aria-checked={selected === region.id}
              disabled={disabled}
              onClick={() => onSelect(region.id)}
              className={cn(
                'flex min-h-[44px] items-center rounded-[6px] border px-3 text-left text-sm transition-colors duration-150',
                selected === region.id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border)] hover:border-[var(--accent)]',
              )}
            >
              {region.label}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
