'use client';

import { NODE_LABELS, type TierBuilderState, type TierNode } from '@/lib/canvas/tier-builder';

const ROWS = [
  { tier: 'alb', label: 'Load balancer', kinds: ['alb'] },
  { tier: 'app', label: 'Application', kinds: ['asg'] },
  { tier: 'data', label: 'Data', kinds: ['rds-primary', 'rds-standby', 'rds-replica', 'cache'] },
] as const;

/** Live diagram of the tier design — a pure render of the validated state. */
export function TierPreview({ state, azs }: { state: TierBuilderState; azs: string[] }) {
  const col = 250;
  const width = 130 + azs.length * col;
  const rowH = 92;
  const height = 60 + ROWS.length * rowH;

  function nodesAt(kinds: readonly string[], az: string): TierNode[] {
    return state.nodes.filter((n) => kinds.includes(n.kind) && n.az === az);
  }

  return (
    <div
      tabIndex={0}
      role="group"
      aria-label="Your tier design — scrollable diagram"
      className="cf-scroll-x rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] p-3"
    >
      <svg
        role="img"
        aria-label={`Tier design with ${state.nodes.length} components across ${azs.join(' and ')}`}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        width="100%"
        style={{ minWidth: 260 }}
      >
        {azs.map((az, i) => (
          <text
            key={az}
            x={130 + i * col + (col - 20) / 2}
            y={26}
            textAnchor="middle"
            fill="var(--dg-text)"
            fontSize={11}
            fontWeight={600}
          >
            {az}
          </text>
        ))}

        {ROWS.map((row, ri) => {
          const y = 40 + ri * rowH;
          return (
            <g key={row.tier}>
              <text x={16} y={y + 30} fill="var(--dg-muted)" fontSize={10}>
                {row.label}
              </text>
              {azs.map((az, ai) => {
                const x = 130 + ai * col;
                const found = nodesAt(row.kinds, az);
                if (found.length === 0) {
                  return (
                    <g key={`${row.tier}-${az}`}>
                      <rect
                        x={x}
                        y={y}
                        width={col - 20}
                        height={rowH - 18}
                        rx={6}
                        fill="none"
                        stroke="var(--dg-line)"
                        strokeDasharray="3 4"
                        opacity={0.5}
                      />
                      <text
                        x={x + (col - 20) / 2}
                        y={y + 42}
                        textAnchor="middle"
                        fill="var(--dg-muted)"
                        fontSize={10}
                        opacity={0.7}
                      >
                        empty
                      </text>
                    </g>
                  );
                }
                return found.map((node, ni) => (
                  <g key={node.id}>
                    <rect
                      x={x}
                      y={y + ni * 30}
                      width={col - 20}
                      height={ni === 0 && found.length === 1 ? rowH - 18 : 26}
                      rx={6}
                      fill={node.placement === 'public' ? 'var(--dg-accent-soft)' : 'var(--dg-surface-alt)'}
                      stroke={node.placement === 'public' ? 'var(--dg-ok)' : 'var(--dg-line)'}
                      strokeWidth={1.4}
                    />
                    <text x={x + 10} y={y + ni * 30 + 17} fill="var(--dg-text)" fontSize={11} fontWeight={600}>
                      {NODE_LABELS[node.kind]}
                    </text>
                    {found.length === 1 ? (
                      <text x={x + 10} y={y + 36} fill="var(--dg-muted)" fontSize={10}>
                        {node.placement} · {node.securityGroupId ?? 'no security group'}
                      </text>
                    ) : null}
                  </g>
                ));
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
