import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-messaging-title';
const D = 'dg-messaging-desc';

export default function MessagingChoice({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 420"
      titleId={T}
      descId={D}
      title="SQS versus SNS versus EventBridge versus Kinesis"
      desc="Four patterns side by side. SQS is a work queue: one producer, one queue, several competing consumers, and each message is processed exactly once by one of them. SNS is fan-out: one publish becomes a copy for every subscriber. EventBridge is fan-out with content-based routing: rules decide which targets a given event reaches. Kinesis is a replayable stream: several consumers each read at their own position and the data stays for the retention period rather than being deleted on receipt."
    >
      <Step step="step-1" highlight={highlight}>
        <Caption x={16} y={20} tone="accent">SQS — work queue</Caption>
        <Box x={16} y={30} w={68} h={32} tone="plain" label="producer" />
        <Arrow from={[84, 46]} to={[110, 46]} tone="line" />
        <Box x={110} y={30} w={62} h={32} tone="accent" label="queue" />
        <Arrow from={[172, 46]} to={[198, 34]} tone="ok" />
        <Arrow from={[172, 46]} to={[198, 62]} tone="ok" />
        <Box x={198} y={18} w={72} h={28} tone="ok" label="worker" />
        <Box x={198} y={50} w={72} h={28} tone="ok" label="worker" />
        <Caption x={16} y={96}>Each message goes to exactly ONE worker. They compete.</Caption>
        <Caption x={16} y={112} tone="danger">Fan-out through a queue is the classic mistake.</Caption>
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Caption x={400} y={20} tone="ok">SNS — fan-out</Caption>
        <Box x={400} y={30} w={68} h={32} tone="plain" label="producer" />
        <Arrow from={[468, 46]} to={[494, 46]} tone="line" />
        <Box x={494} y={30} w={62} h={32} tone="ok" label="topic" />
        <Arrow from={[556, 46]} to={[582, 26]} tone="ok" />
        <Arrow from={[556, 46]} to={[582, 46]} tone="ok" />
        <Arrow from={[556, 46]} to={[582, 66]} tone="ok" />
        <Box x={582} y={12} w={76} h={26} tone="plain" label="queue A" />
        <Box x={582} y={34} w={76} h={26} tone="plain" label="queue B" />
        <Box x={582} y={56} w={76} h={26} tone="plain" label="queue C" />
        <Caption x={400} y={96}>Every subscriber gets a COPY of every message.</Caption>
        <Caption x={400} y={112} tone="ok">Topic → a queue per consumer is the durable shape.</Caption>
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Caption x={16} y={176} tone="warn">EventBridge — routed fan-out</Caption>
        <Box x={16} y={186} w={68} h={32} tone="plain" label="any source" />
        <Arrow from={[84, 202]} to={[110, 202]} tone="line" />
        <Box x={110} y={186} w={62} h={32} tone="warn" label="bus" />
        <Arrow from={[172, 202]} to={[210, 186]} tone="warn" label="rule 1" labelOffset={-4} />
        <Arrow from={[172, 202]} to={[210, 222]} tone="warn" label="rule 2" labelOffset={12} />
        <Box x={210} y={170} w={80} h={26} tone="ok" label="target A" />
        <Box x={210} y={210} w={80} h={26} tone="ok" label="target B" />
        <Caption x={16} y={256}>Rules match on the event BODY, so different events</Caption>
        <Caption x={16} y={272}>reach different targets. AWS services publish here.</Caption>
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Caption x={400} y={176} tone="danger">Kinesis — replayable stream</Caption>
        <Box x={400} y={186} w={68} h={32} tone="plain" label="producers" />
        <Arrow from={[468, 202]} to={[494, 202]} tone="line" />
        <Box x={494} y={186} w={90} h={32} tone="danger" label="stream" sub="retained" />
        <Arrow from={[584, 202]} to={[612, 186]} tone="ok" />
        <Arrow from={[584, 202]} to={[612, 218]} tone="ok" />
        <Box x={612} y={170} w={96} h={26} tone="ok" label="consumer 1" />
        <Box x={612} y={206} w={96} h={26} tone="ok" label="consumer 2" />
        <Caption x={400} y={256}>Data stays for the retention period. Each consumer</Caption>
        <Caption x={400} y={272}>reads at its OWN position and can replay from the start.</Caption>
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Caption x={16} y={324} tone="text">The question that picks one</Caption>
        <Caption x={16} y={346}>Does each message need ONE handler, or a copy for several?</Caption>
        <Caption x={16} y={366}>One handler → SQS. Several → SNS, or EventBridge if the routing depends on content.</Caption>
        <Caption x={16} y={386}>Do consumers need to re-read history, or read at different speeds? → Kinesis.</Caption>
        <Caption x={16} y={410} tone="danger">Does order matter? → SQS FIFO, or Kinesis with a partition key. Never standard SQS or SNS.</Caption>
      </Step>
    </Svg>
  );
}
