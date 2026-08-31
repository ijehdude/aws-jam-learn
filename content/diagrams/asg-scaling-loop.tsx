import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-asg-loop-title';
const D = 'dg-asg-loop-desc';

export default function AsgScalingLoop({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="The Auto Scaling feedback loop"
      desc="A closed loop. Instances emit metrics to CloudWatch. A scaling policy compares them with a target. If the group is below target it launches instances from a launch template; if above, it terminates them. New instances take time to become useful — boot, application start, health check grace period, then the load balancer begins sending traffic. That delay is why the loop overshoots when instances are slow to start, and why baking an AMI is a scaling improvement rather than only a speed one."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={290} y={20} w={180} h={48} tone="plain" label="Running instances" sub="emit metrics" />
        <Arrow from={[470, 44]} to={[560, 84]} tone="line" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Box x={560} y={84} w={180} h={54} tone="accent" label="CloudWatch" sub="CPU · requests · queue depth" />
        <Arrow from={[650, 138]} to={[650, 178]} tone="accent" />
        <Box x={560} y={178} w={180} h={54} tone="warn" label="Scaling policy" sub="target tracking" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Arrow from={[560, 205]} to={[470, 232]} tone="warn" />
        <Box x={280} y={210} w={190} h={54} tone="warn" label="Desired capacity" sub="raised or lowered" />
        <Arrow from={[280, 237]} to={[200, 210]} tone="ok" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Box x={20} y={178} w={180} h={54} tone="ok" label="Launch template" sub="AMI · role · IMDSv2" />
        <Arrow from={[110, 178]} to={[110, 138]} tone="ok" />
        <Box x={20} y={84} w={180} h={54} tone="ok" label="New instance" sub="boot → app → healthy" />
        <Arrow from={[200, 100]} to={[290, 44]} tone="ok" />
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Caption x={20} y={296} tone="text">The delay in the loop is what causes overshoot</Caption>
        <Caption x={20} y={318}>boot 30 s → application start 60 s → grace period 120 s → traffic</Caption>
        <Caption x={20} y={340} tone="danger">
          For three minutes the metric keeps rising, so the policy keeps adding — then over-corrects downward.
        </Caption>
        <Caption x={20} y={364} tone="ok">
          Shorten the delay by baking the AMI; damp the loop with a warm-up period and a sensible cooldown.
        </Caption>
        <Caption x={20} y={388}>
          Target tracking is almost always the right policy. Step scaling is for when you need explicit control.
        </Caption>
      </Step>
    </Svg>
  );
}
