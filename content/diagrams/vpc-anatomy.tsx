import { Arrow, Box, Caption, Mono, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-vpc-anatomy-title';
const D = 'dg-vpc-anatomy-desc';

export default function VpcAnatomy({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 420"
      titleId={T}
      descId={D}
      title="Anatomy of a VPC"
      desc="A Region contains a VPC with a 10.0.0.0/16 CIDR. The VPC spans two Availability Zones, each holding a public and a private subnet. An internet gateway attaches to the VPC; a NAT gateway sits in a public subnet."
    >
      <Box x={12} y={12} w={736} h={396} tone="ghost" dashed label="" />
      <Caption x={26} y={34} tone="text">Region · eu-west-1</Caption>

      <Step step="step-1" highlight={highlight}>
        <Box x={30} y={46} w={700} h={310} tone="accent" dashed />
        <Caption x={44} y={70} tone="accent">VPC</Caption>
        <Mono x={90} y={70} anchor="start" tone="accent">10.0.0.0/16</Mono>
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Box x={48} y={86} w={320} h={252} tone="plain" dashed labelAnchor="topLeft" label="Availability Zone A" />
        <Box x={392} y={86} w={320} h={252} tone="plain" dashed labelAnchor="topLeft" label="Availability Zone B" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Box x={66} y={116} w={284} h={72} tone="ok" label="Public subnet" sub="10.0.0.0/24 · route 0.0.0.0/0 → igw" />
        <Box x={410} y={116} w={284} h={72} tone="ok" label="Public subnet" sub="10.0.1.0/24 · route 0.0.0.0/0 → igw" />
        <Box x={66} y={202} w={284} h={72} tone="plain" label="Private subnet" sub="10.0.10.0/24 · route 0.0.0.0/0 → nat" />
        <Box x={410} y={202} w={284} h={72} tone="plain" label="Private subnet" sub="10.0.11.0/24 · route 0.0.0.0/0 → nat" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Box x={140} y={290} w={140} h={34} tone="warn" label="NAT gateway" />
        <Arrow from={[208, 274]} to={[208, 290]} tone="line" />
        <Box x={310} y={372} w={140} h={30} tone="accent" label="Internet gateway" />
        <Arrow from={[380, 356]} to={[380, 372]} tone="accent" />
        <Caption x={470} y={392}>attached to the VPC, not to a subnet</Caption>
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Caption x={26} y={404}>
          Subnets never span AZs. The VPC does.
        </Caption>
      </Step>
    </Svg>
  );
}
