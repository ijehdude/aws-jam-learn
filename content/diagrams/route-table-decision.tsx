import { Arrow, Box, Caption, Mono, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-route-table-decision-title';
const D = 'dg-route-table-decision-desc';

export default function RouteTableDecision({ highlight }: DiagramProps) {
  const rows: [string, string, string][] = [
    ['10.0.0.0/16', 'local', 'always present, cannot be removed or overridden'],
    ['10.0.20.0/24', 'pcx-01 (peering)', 'a /24 inside the VPC CIDR still loses to local'],
    ['192.168.0.0/16', 'vgw-01 (VPN)', 'on-premises range'],
    ['0.0.0.0/0', 'nat-01', 'the default route: everything unmatched'],
  ];
  return (
    <Svg
      viewBox="0 0 760 372"
      titleId={T}
      descId={D}
      title="How a route table picks a target"
      desc="A packet leaving a subnet is matched against every route by longest prefix. The local route for the VPC CIDR always wins inside the VPC and cannot be overridden. Unmatched traffic falls through to the 0.0.0.0/0 default route."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={20} y={20} w={180} h={48} tone="accent" label="Packet leaves subnet" sub="destination 54.239.28.85" />
        <Arrow from={[200, 44]} to={[248, 44]} tone="accent" />
        <Box x={248} y={20} w={200} h={48} tone="plain" label="Route table lookup" sub="longest prefix match" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Caption x={20} y={104} tone="text">Destination</Caption>
        <Caption x={200} y={104} tone="text">Target</Caption>
        <Caption x={380} y={104} tone="text">Note</Caption>
        {rows.map(([dest, target, note], i) => {
          const y = 114 + i * 46;
          const isDefault = dest === '0.0.0.0/0';
          const isLocal = target === 'local';
          return (
            <g key={dest}>
              <Box x={20} y={y} w={720} h={38} tone={isLocal ? 'accent' : isDefault ? 'warn' : 'plain'} />
              <Mono x={32} y={y + 24} anchor="start" tone={isLocal ? 'accent' : 'text'}>{dest}</Mono>
              <Mono x={212} y={y + 24} anchor="start" tone="muted">{target}</Mono>
              <Caption x={392} y={y + 24}>{note}</Caption>
            </g>
          );
        })}
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Caption x={20} y={326} tone="warn">
          54.239.28.85 matches nothing specific, so it takes 0.0.0.0/0 → nat-01.
        </Caption>
        <Caption x={20} y={342} tone="warn">
          Change that one target to an internet gateway and the subnet becomes public.
        </Caption>
        <Caption x={20} y={358}>
          No 0.0.0.0/0 route at all? The subnet is private, and traffic is dropped at the VPC edge.
        </Caption>
      </Step>
    </Svg>
  );
}
