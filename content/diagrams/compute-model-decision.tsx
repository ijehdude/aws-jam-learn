import { Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-compute-model-title';
const D = 'dg-compute-model-desc';

const ROWS: [string, string, string, string][] = [
  ['You manage', 'OS, patching, scaling, capacity', 'Container image, task size', 'Function code only'],
  ['Billed for', 'The instance, per second, while it runs', 'vCPU and memory requested, per second', 'Per millisecond of execution'],
  ['Idle cost', 'Full price', 'Full price', 'Zero'],
  ['Start-up', 'Seconds to minutes', 'Tens of seconds', 'Milliseconds, plus cold start'],
  ['Max run time', 'Unbounded', 'Unbounded', '15 minutes'],
  ['Local disk', 'EBS, any size', 'Ephemeral, up to 200 GB', '512 MB to 10 GB /tmp'],
  ['Best when', 'Steady load, licences, special hardware', 'Containerised, steady-ish, needs control', 'Spiky or event-driven'],
];

export default function ComputeModelDecision({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 360"
      titleId={T}
      descId={D}
      title="EC2 versus Fargate versus Lambda"
      desc="A comparison across seven rows. On EC2 you manage the operating system, patching, scaling and capacity; on Fargate the container image and task size; on Lambda only the function code. EC2 bills per second for the instance while it runs, Fargate per second for the vCPU and memory requested, Lambda per millisecond of execution. Idle costs full price on EC2 and Fargate and nothing on Lambda. Start-up is seconds to minutes on EC2, tens of seconds on Fargate, and milliseconds plus a cold start on Lambda. Run time is unbounded on EC2 and Fargate and capped at fifteen minutes on Lambda. Local disk is any size on EBS, ephemeral up to 200 gigabytes on Fargate, and a small temporary directory on Lambda. EC2 suits steady load, licences and special hardware; Fargate suits containerised workloads that need control; Lambda suits spiky or event-driven work."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={186} y={14} w={186} h={30} tone="plain" label="EC2" />
        <Box x={378} y={14} w={186} h={30} tone="accent" label="Fargate" />
        <Box x={570} y={14} w={176} h={30} tone="ok" label="Lambda" />
      </Step>

      {ROWS.map(([label, ec2, fargate, lambda], i) => {
        const y = 52 + i * 40;
        return (
          <Step key={label} step={`step-${i + 2}`} highlight={highlight}>
            <Caption x={14} y={y + 20} tone="text">{label}</Caption>
            <Caption x={192} y={y + 20}>{ec2}</Caption>
            <Caption x={384} y={y + 20}>{fargate}</Caption>
            <Caption x={576} y={y + 20}>{lambda}</Caption>
          </Step>
        );
      })}

      <Step step="step-9" highlight={highlight}>
        <Caption x={14} y={348} tone="danger">
          The deciding questions: how long does one unit of work run, and what fraction of the time is it idle?
        </Caption>
      </Step>
    </Svg>
  );
}
