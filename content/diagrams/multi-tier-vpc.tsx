import { Arrow, Box, Caption, Mono, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-multi-tier-vpc-title';
const D = 'dg-multi-tier-vpc-desc';

/**
 * The module 3 reference architecture. This is the same target the VPC
 * Designer lab validates against (PRD §7: "generate it from the same spec
 * object so lesson and lab never drift" — see content/modules/03-networking-1/lab.yaml).
 */
export default function MultiTierVpc({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 440"
      titleId={T}
      descId={D}
      title="Reference multi-tier VPC across two Availability Zones"
      desc="A 10.0.0.0/16 VPC spanning two Availability Zones. Each AZ has a public subnet holding a NAT gateway and load balancer nodes, a private app subnet, and a private data subnet. An internet gateway attaches to the VPC. Security groups chain: the load balancer group is the only source allowed into the app group, and the app group is the only source allowed into the database group on port 5432."
    >
      <Box x={14} y={14} w={732} h={356} tone="accent" dashed />
      <Caption x={28} y={36} tone="accent">VPC</Caption>
      <Mono x={64} y={36} anchor="start" tone="accent">10.0.0.0/16</Mono>

      <Step step="step-1" highlight={highlight}>
        <Box x={30} y={48} w={344} h={306} tone="plain" dashed labelAnchor="topLeft" label="AZ a" />
        <Box x={388} y={48} w={344} h={306} tone="plain" dashed labelAnchor="topLeft" label="AZ b" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Box x={46} y={80} w={312} h={70} tone="ok" label="Public subnet · 10.0.0.0/24" sub="ALB node + NAT gateway · 0.0.0.0/0 → igw" />
        <Box x={404} y={80} w={312} h={70} tone="ok" label="Public subnet · 10.0.1.0/24" sub="ALB node + NAT gateway · 0.0.0.0/0 → igw" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Box x={46} y={166} w={312} h={70} tone="plain" label="Private app subnet · 10.0.10.0/24" sub="0.0.0.0/0 → nat-a" />
        <Box x={404} y={166} w={312} h={70} tone="plain" label="Private app subnet · 10.0.11.0/24" sub="0.0.0.0/0 → nat-b" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Box x={46} y={252} w={312} h={70} tone="plain" label="Private data subnet · 10.0.20.0/24" sub="no default route at all" />
        <Box x={404} y={252} w={312} h={70} tone="plain" label="Private data subnet · 10.0.21.0/24" sub="no default route at all" />
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Box x={300} y={386} w={160} h={34} tone="accent" label="Internet gateway" />
        <Arrow from={[380, 370]} to={[380, 386]} tone="accent" />
        <Caption x={470} y={402}>the only door in — and only the</Caption>
        <Caption x={470} y={416}>public subnets route to it</Caption>
      </Step>

      <Step step="step-6" highlight={highlight}>
        <Arrow from={[202, 150]} to={[202, 166]} tone="ok" />
        <Arrow from={[202, 236]} to={[202, 252]} tone="ok" />
        <Caption x={218} y={162} tone="ok">sg-alb → sg-app :8080</Caption>
        <Caption x={218} y={248} tone="ok">sg-app → sg-db :5432</Caption>
        <Caption x={46} y={434}>
          Tiers authorise each other by security group id, never by CIDR — the chain survives every scale-out.
        </Caption>
      </Step>
    </Svg>
  );
}
