import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-storage-decision-title';
const D = 'dg-storage-decision-desc';

export default function StorageDecision({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="Block, file or object"
      desc="A decision tree driven by access pattern rather than data volume. First: do many machines need to read and write the same data at once? If yes, and it needs POSIX filesystem semantics, use EFS for Linux or FSx for Windows and specialised workloads; if it does not need POSIX, use S3. If only one machine owns the data: does it modify parts of files in place? If yes, use EBS, or instance store when the data is disposable and speed matters most. If it writes and reads whole objects, use S3."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={230} y={12} w={300} h={38} tone="plain" label="Where should this data live?" />
        <Arrow from={[380, 50]} to={[380, 74]} tone="line" />
        <Box x={200} y={74} w={360} h={42} tone="warn" label="Do many machines need it at the same time?" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Arrow from={[560, 95]} to={[620, 95]} tone="ok" label="yes" labelOffset={-8} />
        <Box x={560} y={132} w={190} h={42} tone="warn" label="Needs POSIX semantics?" />
        <Arrow from={[655, 95]} to={[655, 132]} tone="line" />
        <Box x={560} y={188} w={92} h={54} tone="ok" label="EFS" sub="Linux NFS" />
        <Box x={658} y={188} w={92} h={54} tone="ok" label="FSx" sub="Windows, Lustre" />
        <Arrow from={[610, 174]} to={[610, 188]} tone="ok" label="yes" labelOffset={-2} />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Arrow from={[200, 95]} to={[140, 95]} tone="line" label="no" labelOffset={-8} />
        <Box x={10} y={132} w={230} h={42} tone="warn" label="Modifies parts of files in place?" />
        <Arrow from={[125, 95]} to={[125, 132]} tone="line" />
        <Box x={10} y={188} w={110} h={54} tone="accent" label="EBS" sub="durable block" />
        <Box x={128} y={188} w={112} h={54} tone="danger" label="Instance store" sub="fast, disposable" />
        <Arrow from={[125, 174]} to={[125, 188]} tone="accent" label="yes" labelOffset={-2} />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Box x={300} y={188} w={160} h={54} tone="ok" label="S3" sub="whole objects" />
        <Arrow from={[240, 153]} to={[300, 195]} tone="ok" label="no" labelOffset={-8} />
        <Arrow from={[560, 153]} to={[460, 195]} tone="ok" label="no" labelOffset={-8} />
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Caption x={10} y={286} tone="text">The question is the access pattern, never the volume of data</Caption>
        <Caption x={10} y={308}>A petabyte read whole is S3. A gigabyte edited in place is EBS.</Caption>
        <Caption x={10} y={330} tone="danger">Instance store disappears when the instance stops — not only when it terminates.</Caption>
        <Caption x={10} y={352} tone="warn">EFS is slower per operation than EBS. Shared access is what you are buying.</Caption>
        <Caption x={10} y={374} tone="ok">S3 is not a filesystem. If code expects to seek and write in place, it is the wrong answer.</Caption>
      </Step>
    </Svg>
  );
}
