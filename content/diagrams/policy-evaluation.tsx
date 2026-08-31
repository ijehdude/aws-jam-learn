import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-policy-eval-title';
const D = 'dg-policy-eval-desc';

export default function PolicyEvaluation({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 430"
      titleId={T}
      descId={D}
      title="How IAM decides allow or deny"
      desc="A request is evaluated in a fixed order. It starts at an implicit deny. An explicit deny anywhere ends evaluation immediately. Then service control policies must allow it. Then a resource-based policy may allow it outright. Then permissions boundaries and session policies must allow it. Then an identity-based policy must allow it. If nothing has allowed it by the end, the implicit deny stands."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={280} y={12} w={200} h={40} tone="plain" label="Request arrives" sub="starts at implicit DENY" />
        <Arrow from={[380, 52]} to={[380, 76]} tone="line" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Box x={230} y={76} w={300} h={44} tone="danger" label="Any explicit DENY anywhere?" />
        <Arrow from={[530, 98]} to={[624, 98]} tone="danger" label="yes" labelOffset={-8} />
        <Box x={624} y={76} w={110} h={44} tone="danger" label="DENY" sub="stops here" />
        <Arrow from={[380, 120]} to={[380, 144]} tone="line" label="no" labelOffset={-2} />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Box x={230} y={144} w={300} h={44} tone="warn" label="Service control policies allow it?" sub="Organizations ceiling — never grants" />
        <Arrow from={[530, 166]} to={[624, 166]} tone="danger" label="no" labelOffset={-8} />
        <Box x={624} y={144} w={110} h={44} tone="danger" label="DENY" />
        <Arrow from={[380, 188]} to={[380, 212]} tone="line" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Box x={230} y={212} w={300} h={44} tone="ok" label="Resource-based policy allows it?" sub="the only kind that names a principal" />
        <Arrow from={[530, 234]} to={[624, 234]} tone="ok" label="yes" labelOffset={-8} />
        <Box x={624} y={212} w={110} h={44} tone="ok" label="ALLOW" />
        <Arrow from={[380, 256]} to={[380, 280]} tone="line" />
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Box x={230} y={280} w={300} h={44} tone="warn" label="Boundary + session policies allow it?" />
        <Arrow from={[530, 302]} to={[624, 302]} tone="danger" label="no" labelOffset={-8} />
        <Box x={624} y={280} w={110} h={44} tone="danger" label="DENY" />
        <Arrow from={[380, 324]} to={[380, 348]} tone="line" />
      </Step>

      <Step step="step-6" highlight={highlight}>
        <Box x={230} y={348} w={300} h={44} tone="accent" label="Identity-based policy allows it?" />
        <Arrow from={[530, 370]} to={[624, 370]} tone="ok" label="yes" labelOffset={-8} />
        <Box x={624} y={348} w={110} h={44} tone="ok" label="ALLOW" />
        <Arrow from={[230, 370]} to={[136, 370]} tone="danger" label="no" labelOffset={-8} />
        <Box x={26} y={348} w={110} h={44} tone="danger" label="DENY" sub="implicit" />
      </Step>

      <Step step="step-7" highlight={highlight}>
        <Caption x={26} y={418} tone="danger">
          An explicit deny always wins. Nothing further down can overturn it.
        </Caption>
      </Step>
    </Svg>
  );
}
