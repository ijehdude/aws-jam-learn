import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-iam-principals-title';
const D = 'dg-iam-principals-desc';

export default function IamPrincipals({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 380"
      titleId={T}
      descId={D}
      title="Users, roles and how a session is obtained"
      desc="On the left, three things that can become a principal: an IAM user with long-lived access keys, a workload such as an EC2 instance or Lambda function, and a federated identity from an external provider. All three reach a role through AssumeRole, which is gated by the role's trust policy. The role's permissions policy then decides what the resulting temporary session may do. Only the IAM user path involves long-lived credentials, which is why it is the one being designed out."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={20} y={40} w={190} h={56} tone="danger" label="IAM user" sub="long-lived access keys" />
        <Box x={20} y={120} w={190} h={56} tone="ok" label="Workload" sub="EC2, Lambda, ECS task" />
        <Box x={20} y={200} w={190} h={56} tone="ok" label="Federated identity" sub="SAML or OIDC provider" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Arrow from={[210, 68]} to={[300, 120]} tone="line" />
        <Arrow from={[210, 148]} to={[300, 148]} tone="ok" />
        <Arrow from={[210, 228]} to={[300, 176]} tone="ok" />
        <Box x={300} y={120} w={170} h={56} tone="warn" label="sts:AssumeRole" sub="gated by the trust policy" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Box x={300} y={210} w={170} h={70} tone="plain" label="Trust policy" sub="WHO may assume this role" />
        <Arrow from={[385, 210]} to={[385, 176]} tone="line" />
        <Caption x={300} y={300}>a resource policy that lives on the role</Caption>
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Arrow from={[470, 148]} to={[556, 148]} tone="accent" />
        <Box x={556} y={110} w={184} h={76} tone="accent" label="Temporary session" sub="expires · rotates · never on disk" />
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Box x={556} y={210} w={184} h={70} tone="plain" label="Permissions policy" sub="WHAT the session may do" />
        <Arrow from={[648, 210]} to={[648, 186]} tone="line" />
      </Step>

      <Step step="step-6" highlight={highlight}>
        <Caption x={20} y={336} tone="danger">
          Two questions, two policies: the trust policy answers WHO, the permissions policy answers WHAT.
        </Caption>
        <Caption x={20} y={356}>
          Both must allow. A role nobody may assume is inert; a role anyone may assume is a liability.
        </Caption>
        <Caption x={20} y={374} tone="ok">
          Only the top-left path uses a credential that never expires — which is why it is the one to remove.
        </Caption>
      </Step>
    </Svg>
  );
}
