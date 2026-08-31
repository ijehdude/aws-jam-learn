/**
 * Shared primitives for hand-authored architecture diagrams (PRD §7).
 *
 * Rules these enforce so individual diagrams cannot break them:
 *  - no hardcoded hex anywhere; every colour is a CSS variable
 *  - `viewBox` + `preserveAspectRatio`, so everything scales to 360px
 *  - step highlighting dims non-matching groups rather than hiding them
 */
import type { ReactNode } from 'react';

export interface DiagramProps {
  /** When set, groups whose `step` does not match are dimmed. */
  highlight?: string;
}

export const PALETTE = {
  surface: 'var(--dg-surface)',
  surfaceAlt: 'var(--dg-surface-alt)',
  line: 'var(--dg-line)',
  text: 'var(--dg-text)',
  muted: 'var(--dg-muted)',
  accent: 'var(--dg-accent)',
  accentSoft: 'var(--dg-accent-soft)',
  ok: 'var(--dg-ok)',
  warn: 'var(--dg-warn)',
  danger: 'var(--dg-danger)',
} as const;

/** Opacity for a group given the active highlight. Pure. */
export function dim(highlight: string | undefined, step: string | undefined): number {
  if (!highlight || !step) return 1;
  return highlight === step ? 1 : 0.22;
}

interface GroupProps {
  step?: string;
  highlight?: string;
  children: ReactNode;
}

export function Step({ step, highlight, children }: GroupProps) {
  return (
    <g data-step={step} opacity={dim(highlight, step)} style={{ transition: 'opacity 180ms ease-out' }}>
      {children}
    </g>
  );
}

interface BoxProps {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  sub?: string;
  tone?: 'plain' | 'accent' | 'ok' | 'warn' | 'danger' | 'ghost';
  dashed?: boolean;
  radius?: number;
  labelAnchor?: 'center' | 'topLeft';
}

const TONE_STROKE = {
  plain: PALETTE.line,
  accent: PALETTE.accent,
  ok: PALETTE.ok,
  warn: PALETTE.warn,
  danger: PALETTE.danger,
  ghost: PALETTE.line,
} as const;

const TONE_FILL = {
  plain: PALETTE.surfaceAlt,
  accent: PALETTE.accentSoft,
  ok: PALETTE.surfaceAlt,
  warn: PALETTE.surfaceAlt,
  danger: PALETTE.surfaceAlt,
  ghost: 'transparent',
} as const;

export function Box({
  x,
  y,
  w,
  h,
  label,
  sub,
  tone = 'plain',
  dashed = false,
  radius = 8,
  labelAnchor = 'center',
}: BoxProps) {
  const cx = labelAnchor === 'center' ? x + w / 2 : x + 12;
  const anchor = labelAnchor === 'center' ? 'middle' : 'start';
  const baseY = labelAnchor === 'center' ? y + h / 2 : y + 20;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={radius}
        fill={TONE_FILL[tone]}
        stroke={TONE_STROKE[tone]}
        strokeWidth={1.5}
        strokeDasharray={dashed ? '5 4' : undefined}
      />
      {label ? (
        <text
          x={cx}
          y={sub ? baseY - 6 : baseY + 4}
          textAnchor={anchor}
          fill={PALETTE.text}
          fontSize={13}
          fontWeight={600}
        >
          {label}
        </text>
      ) : null}
      {sub ? (
        <text x={cx} y={sub && label ? baseY + 12 : baseY} textAnchor={anchor} fill={PALETTE.muted} fontSize={11}>
          {sub}
        </text>
      ) : null}
    </g>
  );
}

export function Caption({ x, y, children, anchor = 'start', tone = 'muted' }: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: 'start' | 'middle' | 'end';
  tone?: 'muted' | 'text' | 'accent' | 'danger' | 'ok' | 'warn';
}) {
  const fill =
    tone === 'text' ? PALETTE.text
    : tone === 'accent' ? PALETTE.accent
    : tone === 'danger' ? PALETTE.danger
    : tone === 'warn' ? PALETTE.warn
    : tone === 'ok' ? PALETTE.ok
    : PALETTE.muted;
  return (
    <text x={x} y={y} textAnchor={anchor} fill={fill} fontSize={11}>
      {children}
    </text>
  );
}

export function Mono({ x, y, children, anchor = 'middle', tone = 'text' }: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: 'start' | 'middle' | 'end';
  tone?: 'muted' | 'text' | 'accent' | 'danger' | 'ok' | 'warn';
}) {
  const fill =
    tone === 'muted' ? PALETTE.muted
    : tone === 'accent' ? PALETTE.accent
    : tone === 'danger' ? PALETTE.danger
    : tone === 'ok' ? PALETTE.ok
    : tone === 'warn' ? PALETTE.warn
    : PALETTE.text;
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fill={fill}
      fontSize={12}
      fontFamily="var(--font-mono, ui-monospace, monospace)"
    >
      {children}
    </text>
  );
}

export function Arrow({
  from,
  to,
  tone = 'line',
  dashed = false,
  label,
  labelOffset = -8,
}: {
  from: [number, number];
  to: [number, number];
  tone?: 'line' | 'accent' | 'ok' | 'danger' | 'warn';
  dashed?: boolean;
  label?: string;
  labelOffset?: number;
}) {
  const stroke =
    tone === 'accent' ? PALETTE.accent
    : tone === 'ok' ? PALETTE.ok
    : tone === 'danger' ? PALETTE.danger
    : tone === 'warn' ? PALETTE.warn
    : PALETTE.line;
  const marker =
    tone === 'accent' ? 'url(#dg-arrow-accent)'
    : tone === 'ok' ? 'url(#dg-arrow-ok)'
    : tone === 'danger' ? 'url(#dg-arrow-danger)'
    : tone === 'warn' ? 'url(#dg-arrow-warn)'
    : 'url(#dg-arrow-line)';
  const mx = (from[0] + to[0]) / 2;
  const my = (from[1] + to[1]) / 2;
  return (
    <g>
      <line
        x1={from[0]}
        y1={from[1]}
        x2={to[0]}
        y2={to[1]}
        stroke={stroke}
        strokeWidth={1.6}
        strokeDasharray={dashed ? '5 4' : undefined}
        markerEnd={marker}
      />
      {label ? <Caption x={mx} y={my + labelOffset} anchor="middle">{label}</Caption> : null}
    </g>
  );
}

/** Arrowhead defs. Rendered once per diagram by <Svg>. */
export function Defs() {
  const heads: [string, string][] = [
    ['dg-arrow-line', PALETTE.line],
    ['dg-arrow-accent', PALETTE.accent],
    ['dg-arrow-ok', PALETTE.ok],
    ['dg-arrow-danger', PALETTE.danger],
    ['dg-arrow-warn', PALETTE.warn],
  ];
  return (
    <defs>
      {heads.map(([id, fill]) => (
        <marker key={id} id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={fill} />
        </marker>
      ))}
    </defs>
  );
}

export function Svg({
  viewBox,
  titleId,
  descId,
  title,
  desc,
  children,
}: {
  viewBox: string;
  titleId: string;
  descId: string;
  title: string;
  desc: string;
  children: ReactNode;
}) {
  return (
    <svg
      role="img"
      aria-labelledby={`${titleId} ${descId}`}
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      style={{ minWidth: 260, display: 'block' }}
    >
      <title id={titleId}>{title}</title>
      <desc id={descId}>{desc}</desc>
      <Defs />
      {children}
    </svg>
  );
}
