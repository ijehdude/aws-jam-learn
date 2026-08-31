'use client';

import type { Subnet, VpcDesignState } from '@/lib/canvas/vpc-designer';
import { TIER_LABELS } from '@/lib/canvas/vpc-designer';

const TIER_ORDER = ['public', 'app', 'data'] as const;

/**
 * Live-updating diagram of the design under construction (§F4). It is a pure
 * render of the same state object the validator reads, so the picture and the
 * verdict can never disagree.
 */
export function VpcPreview({ state, azs }: { state: VpcDesignState; azs: string[] }) {
  const colWidth = 300;
  const width = 60 + azs.length * colWidth;
  const rowHeight = 78;
  const height = 96 + TIER_ORDER.length * rowHeight + 56;

  function subnetsAt(tier: string, az: string): Subnet[] {
    return state.subnets.filter((s) => s.tier === tier && s.az === az);
  }

  function egressLabel(subnet: Subnet): string {
    const table = state.routeTables.find((t) => t.id === subnet.routeTableId);
    if (!table) return 'no route table';
    const def = table.routes.find((r) => r.destination === '0.0.0.0/0');
    if (!def) return 'no default route';
    const gateway = state.gateways.find((g) => g.id === def.target);
    if (!gateway) return `0.0.0.0/0 → ${def.target} (missing)`;
    return `0.0.0.0/0 → ${gateway.type === 'igw' ? 'internet gateway' : gateway.id}`;
  }

  return (
    <div
      tabIndex={0}
      role="group"
      aria-label="Your VPC design — scrollable diagram"
      className="cf-scroll-x rounded-[8px] border border-[var(--border)] bg-[var(--surface-1)] p-3"
    >
      <svg
        role="img"
        aria-label={`Your VPC ${state.vpcCidr} with ${state.subnets.length} subnets across ${azs.join(' and ')}`}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        width="100%"
        style={{ minWidth: 260 }}
      >
        <rect
          x={8}
          y={8}
          width={width - 16}
          height={height - 16}
          rx={8}
          fill="none"
          stroke="var(--dg-accent)"
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <text x={22} y={28} fill="var(--dg-accent)" fontSize={11} fontWeight={600}>
          VPC
        </text>
        <text
          x={54}
          y={28}
          fill="var(--dg-accent)"
          fontSize={12}
          fontFamily="var(--font-mono, monospace)"
        >
          {state.vpcCidr}
        </text>

        {azs.map((az, ai) => (
          <text
            key={az}
            x={60 + ai * colWidth + colWidth / 2 - 10}
            y={54}
            textAnchor="middle"
            fill="var(--dg-text)"
            fontSize={11}
            fontWeight={600}
          >
            {az}
          </text>
        ))}

        {TIER_ORDER.map((tier, ti) => {
          const y = 68 + ti * rowHeight;
          return (
            <g key={tier}>
              <text x={22} y={y + 34} fill="var(--dg-muted)" fontSize={10}>
                {TIER_LABELS[tier]}
              </text>
              {azs.map((az, ai) => {
                const x = 60 + ai * colWidth;
                const found = subnetsAt(tier, az);
                if (found.length === 0) {
                  return (
                    <g key={`${tier}-${az}`}>
                      <rect
                        x={x}
                        y={y}
                        width={colWidth - 20}
                        height={rowHeight - 14}
                        rx={6}
                        fill="none"
                        stroke="var(--dg-line)"
                        strokeWidth={1}
                        strokeDasharray="3 4"
                        opacity={0.5}
                      />
                      <text
                        x={x + (colWidth - 20) / 2}
                        y={y + 34}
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
                return found.map((subnet, si) => {
                  const hostedNats = state.gateways.filter((g) => g.subnetId === subnet.id);
                  return (
                    <g key={subnet.id}>
                      <rect
                        x={x}
                        y={y + si * 4}
                        width={colWidth - 20}
                        height={rowHeight - 14}
                        rx={6}
                        fill={tier === 'public' ? 'var(--dg-accent-soft)' : 'var(--dg-surface-alt)'}
                        stroke={tier === 'public' ? 'var(--dg-ok)' : 'var(--dg-line)'}
                        strokeWidth={1.4}
                      />
                      <text
                        x={x + 12}
                        y={y + 20}
                        fill="var(--dg-text)"
                        fontSize={12}
                        fontFamily="var(--font-mono, monospace)"
                      >
                        {subnet.cidr}
                      </text>
                      <text x={x + 12} y={y + 36} fill="var(--dg-muted)" fontSize={10}>
                        {egressLabel(subnet)}
                      </text>
                      {hostedNats.length > 0 ? (
                        <text x={x + 12} y={y + 52} fill="var(--dg-warn)" fontSize={10}>
                          hosts {hostedNats.map((g) => g.id).join(', ')}
                        </text>
                      ) : null}
                    </g>
                  );
                });
              })}
            </g>
          );
        })}

        {state.gateways
          .filter((g) => g.type === 'igw')
          .map((igw) => (
            <g key={igw.id}>
              <rect
                x={width / 2 - 80}
                y={height - 46}
                width={160}
                height={30}
                rx={6}
                fill="var(--dg-accent-soft)"
                stroke="var(--dg-accent)"
                strokeWidth={1.4}
              />
              <text
                x={width / 2}
                y={height - 26}
                textAnchor="middle"
                fill="var(--dg-text)"
                fontSize={11}
                fontWeight={600}
              >
                Internet gateway
              </text>
            </g>
          ))}
      </svg>
    </div>
  );
}
