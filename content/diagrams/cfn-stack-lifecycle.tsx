import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-cfn-lifecycle-title';
const D = 'dg-cfn-lifecycle-desc';

export default function CfnStackLifecycle({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 390"
      titleId={T}
      descId={D}
      title="A CloudFormation stack update, and what happens when it fails"
      desc="A template is submitted as a change set, which shows exactly what will be added, modified or replaced before anything happens. Executing it moves the stack to UPDATE_IN_PROGRESS. On success it reaches UPDATE_COMPLETE. On failure it rolls back automatically to the previous state and reaches UPDATE_ROLLBACK_COMPLETE. If the rollback itself fails the stack lands in UPDATE_ROLLBACK_FAILED, which needs manual intervention. Drift — a change made outside CloudFormation — is invisible to this cycle until it is detected, and can be silently reverted by the next update."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={20} y={20} w={170} h={44} tone="plain" label="Template" sub="versioned, reviewed" />
        <Arrow from={[190, 42]} to={[250, 42]} tone="accent" />
        <Box x={250} y={20} w={190} h={44} tone="accent" label="Change set" sub="what WOULD change" />
        <Caption x={250} y={80}>add · modify · replace · destroy — before anything happens</Caption>
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Arrow from={[345, 96]} to={[345, 124]} tone="accent" label="execute" labelOffset={-4} />
        <Box x={250} y={124} w={190} h={44} tone="warn" label="UPDATE_IN_PROGRESS" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Arrow from={[440, 146]} to={[540, 146]} tone="ok" label="success" labelOffset={-6} />
        <Box x={540} y={124} w={200} h={44} tone="ok" label="UPDATE_COMPLETE" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Arrow from={[345, 168]} to={[345, 200]} tone="danger" label="failure" labelOffset={-4} />
        <Box x={230} y={200} w={230} h={44} tone="danger" label="ROLLBACK_IN_PROGRESS" sub="automatic, to the last good state" />
        <Arrow from={[460, 222]} to={[540, 222]} tone="warn" />
        <Box x={540} y={200} w={200} h={44} tone="warn" label="UPDATE_ROLLBACK_COMPLETE" />
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Arrow from={[345, 244]} to={[345, 276]} tone="danger" label="rollback fails too" labelOffset={-4} />
        <Box x={210} y={276} w={270} h={44} tone="danger" label="UPDATE_ROLLBACK_FAILED" sub="the one state that needs a human" />
      </Step>

      <Step step="step-6" highlight={highlight}>
        <Caption x={20} y={346} tone="danger">
          Drift — a change made outside CloudFormation — is invisible to all of this
        </Caption>
        <Caption x={20} y={364} tone="danger">
          until you detect it, and the next update may silently revert it.
        </Caption>
        <Caption x={20} y={386}>
          Which is why an emergency fix in the console is not finished until it is back in the template.
        </Caption>
      </Step>
    </Svg>
  );
}
