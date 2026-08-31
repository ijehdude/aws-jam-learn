import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-rds-ha-title';
const D = 'dg-rds-ha-desc';

export default function RdsMultiAzVsReplica({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="Multi-AZ standby versus read replica"
      desc="Two different mechanisms that are often confused. On the left, a Multi-AZ deployment: the application writes to a primary in one Availability Zone, which replicates synchronously to a standby in another. The standby serves no traffic and exists to take over automatically; the endpoint name stays the same after failover. On the right, a read replica: the primary replicates asynchronously to a replica that has its own endpoint and serves read queries. It does not fail over automatically and may lag behind. Multi-AZ buys availability; read replicas buy read throughput. They are frequently used together."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={14} y={14} w={356} h={330} tone="ok" dashed labelAnchor="topLeft" label="Multi-AZ — availability" />
        <Box x={390} y={14} w={356} h={330} tone="accent" dashed labelAnchor="topLeft" label="Read replica — throughput" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Box x={40} y={56} w={140} h={44} tone="plain" label="Application" />
        <Arrow from={[110, 100]} to={[110, 132]} tone="accent" label="all traffic" labelOffset={-6} />
        <Box x={40} y={132} w={140} h={56} tone="accent" label="Primary" sub="AZ a · reads + writes" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Arrow from={[180, 160]} to={[210, 160]} tone="ok" />
        <Box x={210} y={132} w={140} h={56} tone="ok" label="Standby" sub="AZ b · serves nothing" />
        <Caption x={186} y={206} tone="ok">synchronous</Caption>
        <Caption x={40} y={232}>The standby is idle capacity you cannot query.</Caption>
        <Caption x={40} y={252}>You are buying failover, not performance.</Caption>
        <Caption x={40} y={278} tone="ok">Failover is automatic, 60-120 seconds,</Caption>
        <Caption x={40} y={296} tone="ok">and the endpoint name does not change.</Caption>
        <Caption x={40} y={322} tone="danger">Reconnect logic still matters — connections drop.</Caption>
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Box x={416} y={56} w={140} h={44} tone="plain" label="Application" />
        <Arrow from={[486, 100]} to={[486, 132]} tone="accent" label="writes" labelOffset={-6} />
        <Box x={416} y={132} w={140} h={56} tone="accent" label="Primary" sub="reads + writes" />
        <Arrow from={[556, 78]} to={[660, 132]} tone="ok" label="reads" labelOffset={-6} />
        <Box x={590} y={132} w={140} h={56} tone="ok" label="Read replica" sub="its own endpoint" />
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Arrow from={[556, 160]} to={[590, 160]} tone="warn" />
        <Caption x={562} y={206} tone="warn">asynchronous</Caption>
        <Caption x={416} y={232}>The replica serves real read traffic.</Caption>
        <Caption x={416} y={252}>You are buying throughput, not availability.</Caption>
        <Caption x={416} y={278} tone="warn">It can lag. A read after a write may not</Caption>
        <Caption x={416} y={296} tone="warn">see the write.</Caption>
        <Caption x={416} y={322} tone="danger">Promotion is manual — it is not a failover target.</Caption>
      </Step>

      <Step step="step-6" highlight={highlight}>
        <Caption x={14} y={372} tone="text">
          "The database went down and we lost an hour" → Multi-AZ. "Reports are slow" → read replica.
        </Caption>
        <Caption x={14} y={392}>
          Most production databases want both, for different reasons.
        </Caption>
      </Step>
    </Svg>
  );
}
