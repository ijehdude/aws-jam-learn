import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-ec2-purchase-title';
const D = 'dg-ec2-purchase-desc';

export default function Ec2PurchaseOptions({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="Choosing an EC2 purchase option"
      desc="A decision tree. First: can the workload be interrupted at two minutes' notice? If yes, use Spot. If no: will it run for at least a year? If no, use On-Demand. If yes: does the instance configuration need to stay flexible? If yes, use a Compute Savings Plan; if no, use Reserved Instances or an EC2 Instance Savings Plan for the deepest committed discount. Most real fleets use several at once: a committed baseline, On-Demand for the predictable peak, and Spot for interruptible work."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={250} y={14} w={260} h={40} tone="plain" label="A workload needs compute" />
        <Arrow from={[380, 54]} to={[380, 78]} tone="line" />
        <Box x={220} y={78} w={320} h={42} tone="warn" label="Can it be interrupted at 2 minutes' notice?" />
        <Arrow from={[540, 99]} to={[634, 99]} tone="ok" label="yes" labelOffset={-8} />
        <Box x={634} y={78} w={106} h={42} tone="ok" label="Spot" sub="up to 90% off" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Arrow from={[380, 120]} to={[380, 148]} tone="line" label="no" labelOffset={-2} />
        <Box x={220} y={148} w={320} h={42} tone="warn" label="Will it run steadily for a year or more?" />
        <Arrow from={[220, 169]} to={[126, 169]} tone="accent" label="no" labelOffset={-8} />
        <Box x={20} y={148} w={106} h={42} tone="accent" label="On-Demand" sub="no commitment" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Arrow from={[380, 190]} to={[380, 218]} tone="line" label="yes" labelOffset={-2} />
        <Box x={200} y={218} w={360} h={42} tone="warn" label="Must the instance family stay flexible?" />
        <Arrow from={[560, 239]} to={[634, 239]} tone="ok" label="yes" labelOffset={-8} />
        <Box x={620} y={218} w={120} h={42} tone="ok" label="Compute" sub="Savings Plan" />
        <Arrow from={[200, 239]} to={[126, 239]} tone="ok" label="no" labelOffset={-8} />
        <Box x={14} y={218} w={112} h={42} tone="ok" label="Reserved /" sub="EC2 Savings Plan" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Caption x={20} y={302} tone="text">Real fleets mix them</Caption>
        <Box x={20} y={314} w={230} h={34} tone="ok" label="Committed baseline" sub="what runs 24/7" />
        <Box x={264} y={314} w={230} h={34} tone="accent" label="On-Demand peak" sub="predictable daily rise" />
        <Box x={508} y={314} w={232} h={34} tone="warn" label="Spot burst" sub="batch, CI, anything resumable" />
        <Caption x={20} y={372}>
          Commit to the trough, not to the peak. Over-committing costs more than not committing at all.
        </Caption>
        <Caption x={20} y={392} tone="danger">
          Savings Plans and Reserved Instances are a billing construct — they reserve no capacity.
        </Caption>
      </Step>
    </Svg>
  );
}
