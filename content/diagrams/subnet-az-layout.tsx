import { Box, Caption, Mono, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-subnet-az-layout-title';
const D = 'dg-subnet-az-layout-desc';

export default function SubnetAzLayout({ highlight }: DiagramProps) {
  const azs = [
    { label: 'AZ a', x: 130 },
    { label: 'AZ b', x: 340 },
    { label: 'AZ c', x: 550 },
  ];
  const tiers = [
    { label: 'Public / web', y: 74, tone: 'ok' as const, cidrs: ['10.0.0.0/24', '10.0.1.0/24', '10.0.2.0/24'] },
    { label: 'Private / app', y: 158, tone: 'plain' as const, cidrs: ['10.0.10.0/24', '10.0.11.0/24', '10.0.12.0/24'] },
    { label: 'Private / data', y: 242, tone: 'plain' as const, cidrs: ['10.0.20.0/24', '10.0.21.0/24', '10.0.22.0/24'] },
  ];
  return (
    <Svg
      viewBox="0 0 760 340"
      titleId={T}
      descId={D}
      title="Subnet grid across three Availability Zones"
      desc="A three-by-three grid. Rows are tiers — public web, private app, private data. Columns are Availability Zones a, b and c. Each cell is one subnet with its own /24, because a subnet lives in exactly one AZ."
    >
      {azs.map((az) => (
        <Caption key={az.label} x={az.x + 90} y={46} anchor="middle" tone="text">
          {az.label}
        </Caption>
      ))}
      {tiers.map((tier, ti) => (
        <Step key={tier.label} step={`step-${ti + 1}`} highlight={highlight}>
          <Caption x={20} y={tier.y + 38} tone="text">{tier.label}</Caption>
          {azs.map((az, ai) => (
            <g key={az.label}>
              <Box x={az.x} y={tier.y} w={180} h={64} tone={tier.tone} />
              <Mono x={az.x + 90} y={tier.y + 38} tone={tier.tone === 'ok' ? 'accent' : 'text'}>
                {tier.cidrs[ai]!}
              </Mono>
            </g>
          ))}
        </Step>
      ))}
      <Caption x={20} y={326}>
        Nine subnets, one /16, no overlaps. Lose AZ b and every tier still has two survivors.
      </Caption>
    </Svg>
  );
}
