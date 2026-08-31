import { Arrow, Box, Caption, Mono, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-nat-gateway-flow-title';
const D = 'dg-nat-gateway-flow-desc';

export default function NatGatewayFlow({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 340"
      titleId={T}
      descId={D}
      title="Outbound path through a NAT gateway"
      desc="An instance in a private subnet sends a packet to a public repository. The subnet route table sends 0.0.0.0/0 to a NAT gateway in a public subnet. The NAT gateway rewrites the source to its Elastic IP and forwards via the internet gateway. The reply returns along the same path. Nothing on the internet can start a connection inwards."
    >
      <Box x={16} y={40} w={330} h={200} tone="plain" dashed labelAnchor="topLeft" label="Private subnet 10.0.10.0/24" />
      <Box x={362} y={40} w={230} h={200} tone="ok" dashed labelAnchor="topLeft" label="Public subnet 10.0.0.0/24" />

      <Step step="step-1" highlight={highlight}>
        <Box x={36} y={92} w={150} h={54} tone="accent" label="App instance" sub="10.0.10.42" />
        <Arrow from={[186, 119]} to={[382, 119]} tone="accent" label="1 · dst 0.0.0.0/0 → nat" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Box x={382} y={92} w={190} h={54} tone="warn" label="NAT gateway" sub="EIP 52.10.4.7" />
        <Caption x={382} y={172}>2 · source rewritten</Caption>
        <Mono x={382} y={190} anchor="start" tone="muted">10.0.10.42 → 52.10.4.7</Mono>
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Arrow from={[572, 119]} to={[636, 119]} tone="accent" label="3" />
        <Box x={636} y={92} w={110} h={54} tone="accent" label="Internet" sub="gateway" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Arrow from={[636, 214]} to={[186, 214]} tone="ok" label="4 · reply follows the recorded translation back" />
        <Caption x={36} y={252} tone="ok">
          The NAT gateway keeps the translation, so replies come home without any inbound rule.
        </Caption>
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Arrow from={[690, 268]} to={[200, 268]} tone="danger" dashed />
        <Caption x={36} y={292} tone="danger">
          Unsolicited inbound is dropped — a NAT gateway has no inbound port mapping to translate to.
        </Caption>
        <Caption x={36} y={314}>
          One NAT gateway per AZ, or an AZ failure takes your patching with it — and cross-AZ NAT traffic is billed.
        </Caption>
      </Step>
    </Svg>
  );
}
