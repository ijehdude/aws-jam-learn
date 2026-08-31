import { Arrow, Box, Caption, Mono, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-cidr-anatomy-title';
const D = 'dg-cidr-anatomy-desc';

export default function CidrAnatomy({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 300"
      titleId={T}
      descId={D}
      title="Anatomy of a CIDR block"
      desc="A /16 prefix splits a 32-bit address into 16 fixed network bits and 16 host bits, giving 65,536 addresses; a /24 fixes 24 bits and leaves 256."
    >
      <Step step="step-1" highlight={highlight}>
        <Mono x={20} y={38} anchor="start" tone="accent">10.0.0.0/16</Mono>
        <Caption x={20} y={58}>address · prefix length</Caption>
        <Box x={20} y={72} w={360} h={44} tone="accent" label="network bits — fixed" sub="16 bits" />
        <Box x={380} y={72} w={360} h={44} tone="plain" label="host bits — yours to allocate" sub="16 bits · 65,536 addresses" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Arrow from={[200, 124]} to={[200, 160]} tone="accent" />
        <Caption x={214} y={148}>borrow 8 more bits for the network</Caption>
        <Mono x={20} y={186} anchor="start" tone="accent">10.0.3.0/24</Mono>
        <Box x={20} y={200} w={540} h={44} tone="accent" label="network bits — fixed" sub="24 bits" />
        <Box x={560} y={200} w={180} h={44} tone="plain" label="host bits" sub="8 bits · 256 addresses" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Caption x={20} y={272} tone="danger">
          AWS reserves 5 addresses in every subnet — a /24 gives you 251 usable, a /28 gives you 11.
        </Caption>
        <Caption x={20} y={290}>
          Bigger prefix number = smaller block. /16 contains 256 /24s.
        </Caption>
      </Step>
    </Svg>
  );
}
