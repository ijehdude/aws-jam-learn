import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-org-scp-title';
const D = 'dg-org-scp-desc';

export default function OrganizationsScp({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="Organizations, organizational units and service control policies"
      desc="A management account sits at the root of an organization. Below it are organizational units — Production, Development and Sandbox — each containing member accounts. A service control policy attached to an organizational unit applies to every account beneath it. Service control policies set a ceiling on what an account may do; they never grant a permission. An action is only permitted when the service control policy allows it AND an identity policy in the account allows it."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={280} y={16} w={200} h={44} tone="accent" label="Management account" sub="billing · never run workloads here" />
        <Arrow from={[380, 60]} to={[380, 82]} tone="line" />
        <Box x={300} y={82} w={160} h={34} tone="plain" label="Root" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Arrow from={[340, 116]} to={[130, 152]} tone="line" />
        <Arrow from={[380, 116]} to={[380, 152]} tone="line" />
        <Arrow from={[420, 116]} to={[630, 152]} tone="line" />
        <Box x={40} y={152} w={180} h={40} tone="ok" label="OU: Production" />
        <Box x={290} y={152} w={180} h={40} tone="warn" label="OU: Development" />
        <Box x={540} y={152} w={180} h={40} tone="danger" label="OU: Sandbox" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Box x={40} y={204} w={180} h={34} tone="plain" label="prod-payments" />
        <Box x={40} y={244} w={180} h={34} tone="plain" label="prod-web" />
        <Box x={290} y={204} w={180} h={34} tone="plain" label="dev-team-a" />
        <Box x={290} y={244} w={180} h={34} tone="plain" label="dev-team-b" />
        <Box x={540} y={204} w={180} h={34} tone="plain" label="sandbox-alice" />
        <Box x={540} y={244} w={180} h={34} tone="plain" label="sandbox-bob" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Caption x={40} y={306} tone="ok">SCP on Production</Caption>
        <Caption x={40} y={322}>deny leaving the organization ·</Caption>
        <Caption x={40} y={338}>deny disabling CloudTrail ·</Caption>
        <Caption x={40} y={354}>deny Regions outside the EU</Caption>

        <Caption x={290} y={306} tone="warn">SCP on Development</Caption>
        <Caption x={290} y={322}>the above, plus</Caption>
        <Caption x={290} y={338}>deny instance types above xlarge</Caption>

        <Caption x={540} y={306} tone="danger">SCP on Sandbox</Caption>
        <Caption x={540} y={322}>the above, plus</Caption>
        <Caption x={540} y={338}>deny everything except a short</Caption>
        <Caption x={540} y={354}>allow-list of services</Caption>
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Caption x={40} y={386} tone="danger">
          An SCP never grants. Permitted = SCP allows it AND an identity policy in the account allows it.
        </Caption>
      </Step>
    </Svg>
  );
}
