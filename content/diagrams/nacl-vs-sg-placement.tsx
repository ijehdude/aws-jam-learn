import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-nacl-vs-sg-title';
const D = 'dg-nacl-vs-sg-desc';

export default function NaclVsSgPlacement({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 420"
      titleId={T}
      descId={D}
      title="Where a network ACL sits versus a security group"
      desc="Inbound traffic crosses the subnet boundary first, where the network ACL evaluates it — stateless, numbered rules, allow and deny. It then reaches the instance's elastic network interface, where the security group evaluates it — stateful, allow-only. Return traffic is automatically permitted by the security group but must be explicitly allowed on ephemeral ports by the network ACL."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={20} y={110} w={110} h={56} tone="accent" label="Client" />
        <Arrow from={[130, 138]} to={[196, 138]} tone="accent" label="inbound" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Box x={196} y={40} w={520} h={230} tone="plain" dashed labelAnchor="topLeft" label="Subnet boundary" />
        <Box x={212} y={96} w={130} h={84} tone="warn" label="Network ACL" sub="stateless · numbered" />
        <Caption x={212} y={200} tone="warn">allow AND deny</Caption>
        <Caption x={212} y={216}>evaluated in rule-number order, first match wins</Caption>
        <Caption x={212} y={232}>applies to every instance in the subnet, including ones</Caption>
        <Caption x={212} y={248}>that do not exist yet</Caption>
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Arrow from={[342, 138]} to={[420, 138]} tone="accent" />
        <Box x={420} y={96} w={130} h={84} tone="ok" label="Security group" sub="stateful · allow-only" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Arrow from={[550, 138]} to={[608, 138]} tone="accent" />
        <Box x={608} y={96} w={94} h={84} tone="accent" label="ENI" sub="instance" />
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Arrow from={[608, 300]} to={[130, 300]} tone="ok" label="return traffic" />
        <Caption x={196} y={334} tone="ok">
          Security group: automatic. It remembers the connection.
        </Caption>
        <Caption x={196} y={352} tone="warn">
          Network ACL: not automatic. Allow ephemeral ports 1024–65535 outbound,
        </Caption>
        <Caption x={196} y={368} tone="warn">
          or the reply is dropped.
        </Caption>
        <Caption x={196} y={392}>
          Rule of thumb — the security group is the default tool. Reach for a NACL
        </Caption>
        <Caption x={196} y={408}>
          when you need an explicit deny or a subnet-wide blanket.
        </Caption>
      </Step>
    </Svg>
  );
}
