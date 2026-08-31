import { Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-wa-pillars-title';
const D = 'dg-wa-pillars-desc';

const PILLARS: [string, string, string][] = [
  ['Operational excellence', 'Can we run and improve this?', 'runbooks · small reversible changes · learn from failure'],
  ['Security', 'Who can do what, and can we prove it?', 'least privilege · traceability · encrypt by default'],
  ['Reliability', 'What happens when part of it breaks?', 'multi-AZ · automatic recovery · tested restores'],
  ['Performance efficiency', 'Are we using the right resource?', 'right-size · measure · re-evaluate as services change'],
  ['Cost optimisation', 'Are we paying for outcomes or for habits?', 'attribute spend · match supply to demand'],
  ['Sustainability', 'What does this cost the planet?', 'fewer resources for the same result'],
];

export default function WellArchitectedPillars({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 330"
      titleId={T}
      descId={D}
      title="The six Well-Architected pillars as questions"
      desc="Six pillars, each phrased as the question it makes answerable. Operational excellence asks whether we can run and improve this. Security asks who can do what and whether we can prove it. Reliability asks what happens when part of it breaks. Performance efficiency asks whether we are using the right resource. Cost optimisation asks whether we are paying for outcomes or for habits. Sustainability asks what the workload costs the planet. The pillars trade against each other; the framework exists to make the trade explicit rather than accidental."
    >
      {PILLARS.map(([name, question, practices], i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 20 + col * 372;
        const y = 20 + row * 94;
        return (
          <Step key={name} step={`step-${i + 1}`} highlight={highlight}>
            <Box x={x} y={y} w={352} h={80} tone={i % 2 === 0 ? 'accent' : 'plain'} />
            <Caption x={x + 14} y={y + 22} tone="text">{name}</Caption>
            <Caption x={x + 14} y={y + 42} tone="accent">{question}</Caption>
            <Caption x={x + 14} y={y + 62}>{practices}</Caption>
          </Step>
        );
      })}

      <Step step="step-7" highlight={highlight}>
        <Caption x={20} y={318} tone="danger">
          They trade against each other. The framework does not remove the trade — it makes you name it.
        </Caption>
      </Step>
    </Svg>
  );
}
