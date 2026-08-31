import { Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-s3-classes-title';
const D = 'dg-s3-classes-desc';

const CLASSES: [string, string, string, string][] = [
  ['Standard', 'milliseconds', 'no minimum', 'active data, unknown pattern'],
  ['Intelligent-Tiering', 'milliseconds', 'no minimum', 'unknown or changing pattern'],
  ['Standard-IA', 'milliseconds', '30 days · retrieval fee', 'read a few times a year'],
  ['One Zone-IA', 'milliseconds', '30 days · one AZ only', 'reproducible data you could rebuild'],
  ['Glacier Instant', 'milliseconds', '90 days', 'archive, occasionally needed at once'],
  ['Glacier Flexible', 'minutes to 12 hours', '90 days', 'archive, retrieval can wait'],
  ['Glacier Deep Archive', '12 to 48 hours', '180 days', 'compliance retention, rarely read'],
];

export default function S3StorageClasses({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 360"
      titleId={T}
      descId={D}
      title="S3 storage classes: what you trade for the price"
      desc="Seven storage classes, cheaper as you descend, each trading retrieval time or commitment for the lower price. Standard: millisecond retrieval, no minimum duration, for active data. Intelligent-Tiering: millisecond retrieval, no minimum, for unknown or changing patterns. Standard-Infrequent Access: millisecond retrieval, thirty-day minimum plus a retrieval fee, for data read a few times a year. One Zone-Infrequent Access: same, but stored in a single Availability Zone, so only for data you could rebuild. Glacier Instant Retrieval: milliseconds, ninety-day minimum, for archives occasionally needed at once. Glacier Flexible Retrieval: minutes to twelve hours, ninety-day minimum. Glacier Deep Archive: twelve to forty-eight hours, one-hundred-and-eighty-day minimum, for compliance retention. The minimum duration is the trap: deleting early still bills the full minimum."
    >
      <Caption x={14} y={22} tone="text">Class</Caption>
      <Caption x={220} y={22} tone="text">Retrieval</Caption>
      <Caption x={378} y={22} tone="text">Commitment</Caption>
      <Caption x={556} y={22} tone="text">Fits</Caption>

      {CLASSES.map(([name, retrieval, commitment, fits], i) => {
        const y = 32 + i * 40;
        const tone = i === 0 ? 'accent' : i >= 5 ? 'ok' : 'plain';
        return (
          <Step key={name} step={`step-${i + 1}`} highlight={highlight}>
            <Box x={14} y={y} w={732} h={34} tone={tone} />
            <Caption x={26} y={y + 22} tone="text">{name}</Caption>
            <Caption x={220} y={y + 22}>{retrieval}</Caption>
            <Caption x={378} y={y + 22}>{commitment}</Caption>
            <Caption x={556} y={y + 22}>{fits}</Caption>
          </Step>
        );
      })}

      <Step step="step-8" highlight={highlight}>
        <Caption x={14} y={332} tone="danger">
          The minimum duration is the trap: delete a Glacier Deep Archive object after a week and you still pay 180 days.
        </Caption>
        <Caption x={14} y={352}>
          Durability is eleven nines in every class. What changes is retrieval time, retrieval cost, and how many zones hold it.
        </Caption>
      </Step>
    </Svg>
  );
}
