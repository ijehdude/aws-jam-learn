import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-dr-title';
const D = 'dg-dr-desc';

const STRATEGIES: [string, string, string, string, string][] = [
  ['Backup & restore', 'hours', 'hours', 'lowest', 'Nothing runs in the second Region. Restore from backups when needed.'],
  ['Pilot light', 'minutes to hours', 'minutes', 'low', 'Data replicates continuously. Core services exist but are switched off.'],
  ['Warm standby', 'minutes', 'seconds', 'medium', 'A scaled-down but running copy. Scale it up and cut over.'],
  ['Multi-site active-active', 'near zero', 'near zero', 'highest', 'Both Regions serve traffic. Failover is removing one from rotation.'],
];

export default function DrStrategies({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="The four disaster recovery strategies"
      desc="Four strategies, increasing in cost and decreasing in recovery time. Backup and restore: recovery time and recovery point both measured in hours, lowest cost, nothing runs in the second Region. Pilot light: recovery time minutes to hours, recovery point minutes, low cost, data replicates continuously while core services exist but are switched off. Warm standby: recovery time minutes, recovery point seconds, medium cost, a scaled-down but running copy that you scale up and cut over to. Multi-site active-active: both near zero, highest cost, both Regions serve traffic and failover is simply removing one from rotation. RTO is how long recovery takes; RPO is how much data you can afford to lose. They are set by the business, not by the architecture, and the strategy follows from them."
    >
      <Caption x={16} y={22} tone="text">Strategy</Caption>
      <Caption x={186} y={22} tone="text">RTO</Caption>
      <Caption x={300} y={22} tone="text">RPO</Caption>
      <Caption x={396} y={22} tone="text">Cost</Caption>
      <Caption x={476} y={22} tone="text">What is running in the second Region</Caption>

      {STRATEGIES.map(([name, rto, rpo, cost, what], i) => {
        const y = 34 + i * 62;
        const tone = i === 0 ? 'plain' : i === 3 ? 'danger' : i === 2 ? 'warn' : 'ok';
        return (
          <Step key={name} step={`step-${i + 1}`} highlight={highlight}>
            <Box x={16} y={y} w={730} h={54} tone={tone} />
            <Caption x={28} y={y + 24} tone="text">{name}</Caption>
            <Caption x={186} y={y + 24}>{rto}</Caption>
            <Caption x={300} y={y + 24}>{rpo}</Caption>
            <Caption x={396} y={y + 24}>{cost}</Caption>
            <Caption x={476} y={y + 24}>{what}</Caption>
          </Step>
        );
      })}

      <Step step="step-5" highlight={highlight}>
        <Arrow from={[60, 292]} to={[60, 316]} tone="danger" />
        <Caption x={76} y={310} tone="danger">cost rises</Caption>
        <Arrow from={[240, 316]} to={[240, 292]} tone="ok" />
        <Caption x={256} y={310} tone="ok">recovery time falls</Caption>

        <Caption x={16} y={346} tone="text">RTO and RPO are set by the business, not by the architecture</Caption>
        <Caption x={16} y={366}>RTO — how long may recovery take? RPO — how much data may be lost?</Caption>
        <Caption x={16} y={386} tone="danger">
          A strategy nobody has ever tested is a plan, not a capability. Test the restore.
        </Caption>
      </Step>
    </Svg>
  );
}
