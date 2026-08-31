import { Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-container-choice-title';
const D = 'dg-container-choice-desc';

const ROWS: [string, string, string, string][] = [
  ['Control plane', 'AWS, free', 'AWS, free', 'AWS, hourly charge'],
  ['You manage', 'Instances and tasks', 'Tasks only', 'Nodes, add-ons, upgrades'],
  ['Learning curve', 'Small', 'Smallest', 'Large'],
  ['Portability', 'AWS only', 'AWS only', 'Runs anywhere Kubernetes does'],
  ['Bin packing', 'Yours to optimise', 'One task per allocation', 'Yours, via the scheduler'],
  ['Ecosystem', 'AWS-native', 'AWS-native', 'Operators, meshes, Helm'],
  ['Reach for it when', 'Dense, steady, AWS-committed', 'You want containers without instances', 'You already run Kubernetes'],
];

export default function ContainerPlatformChoice({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 350"
      titleId={T}
      descId={D}
      title="ECS on EC2 versus ECS on Fargate versus EKS"
      desc="A comparison across seven rows. The control plane is free on both ECS options and carries an hourly charge on EKS. On ECS with EC2 you manage instances and tasks; on Fargate only tasks; on EKS nodes, add-ons and upgrades. The learning curve is small, smallest and large respectively. Portability is AWS-only for both ECS options and anywhere Kubernetes runs for EKS. Bin packing is yours to optimise on ECS with EC2, fixed at one task per allocation on Fargate, and scheduler-controlled on EKS. The ecosystem is AWS-native for ECS and includes operators, service meshes and Helm for EKS. Choose ECS on EC2 for dense steady workloads on AWS, Fargate when you want containers without instances, and EKS when Kubernetes is already the standard."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={200} y={14} w={176} h={30} tone="plain" label="ECS on EC2" />
        <Box x={382} y={14} w={176} h={30} tone="accent" label="ECS on Fargate" />
        <Box x={564} y={14} w={182} h={30} tone="ok" label="EKS" />
      </Step>

      {ROWS.map(([label, ec2, fargate, eks], i) => {
        const y = 52 + i * 40;
        return (
          <Step key={label} step={`step-${i + 2}`} highlight={highlight}>
            <Caption x={14} y={y + 20} tone="text">{label}</Caption>
            <Caption x={206} y={y + 20}>{ec2}</Caption>
            <Caption x={388} y={y + 20}>{fargate}</Caption>
            <Caption x={570} y={y + 20}>{eks}</Caption>
          </Step>
        );
      })}

      <Step step="step-9" highlight={highlight}>
        <Caption x={14} y={344} tone="danger">
          The honest default is Fargate. EKS is right when the organisation, not the workload, requires it.
        </Caption>
      </Step>
    </Svg>
  );
}
