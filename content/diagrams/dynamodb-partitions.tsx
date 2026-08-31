import { Arrow, Box, Caption, Mono, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-ddb-partitions-title';
const D = 'dg-ddb-partitions-desc';

export default function DynamodbPartitions({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 420"
      titleId={T}
      descId={D}
      title="How the partition key decides everything"
      desc="DynamoDB hashes the partition key to choose a physical partition. A good key — such as a customer identifier with many distinct values — spreads traffic evenly across partitions, so the table's throughput is fully usable. A poor key, such as a date with only a few values in play, concentrates all traffic on one partition, which is limited to 3,000 read units and 1,000 write units per second regardless of what the table is provisioned for. That is a hot partition, and it throttles while the rest of the table sits idle."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={20} y={16} w={200} h={40} tone="plain" label="Write request" />
        <Arrow from={[220, 36]} to={[280, 36]} tone="line" />
        <Box x={280} y={16} w={220} h={40} tone="accent" label="hash(partition key)" />
        <Arrow from={[500, 36]} to={[560, 36]} tone="line" />
        <Box x={560} y={16} w={180} h={40} tone="plain" label="a physical partition" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Caption x={20} y={90} tone="ok">Good key — customerId, many distinct values</Caption>
        <Mono x={20} y={112} anchor="start" tone="accent">pk = CUST#8f21a4</Mono>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <Box x={20 + i * 146} y={126} w={132} h={54} tone="ok" />
            <Caption x={86 + i * 146} y={158} anchor="middle" tone="ok">~20% of traffic</Caption>
          </g>
        ))}
        <Caption x={20} y={198} tone="ok">
          Every partition does a share. The table's full provisioned throughput is usable.
        </Caption>
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Caption x={20} y={244} tone="danger">Poor key — a date, a status flag, a tenant that dwarfs the rest</Caption>
        <Mono x={20} y={266} anchor="start" tone="danger">pk = 2026-03-14</Mono>
        <Box x={20} y={280} w={132} h={54} tone="danger" />
        <Caption x={86} y={304} anchor="middle" tone="danger">100%</Caption>
        <Caption x={86} y={320} anchor="middle" tone="danger">THROTTLED</Caption>
        {[1, 2, 3, 4].map((i) => (
          <g key={i}>
            <Box x={20 + i * 146} y={280} w={132} h={54} tone="plain" dashed />
            <Caption x={86 + i * 146} y={312} anchor="middle">idle</Caption>
          </g>
        ))}
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Caption x={20} y={356} tone="danger">
          One partition caps at 3,000 read units and 1,000 write units per second —
        </Caption>
        <Caption x={20} y={374} tone="danger">
          no matter what the table is provisioned for.
        </Caption>
        <Caption x={20} y={400} tone="ok">
          Fix: choose a high-cardinality key, or add a suffix — pk = 2026-03-14#7 — to spread the load.
        </Caption>
      </Step>
    </Svg>
  );
}
