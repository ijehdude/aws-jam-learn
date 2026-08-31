import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-tgw-title';
const D = 'dg-tgw-desc';

export default function TgwHubAndSpoke({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="Peering mesh versus Transit Gateway hub"
      desc="On the left, five VPCs connected by peering: because peering is not transitive, every pair needs its own connection, giving ten connections for five VPCs and growing as n times n minus one over two. On the right, the same five VPCs each attached once to a Transit Gateway, giving five attachments and a single place to control routing. Peering is cheaper for two or three VPCs and does not scale; Transit Gateway costs per attachment and per gigabyte and becomes the obvious answer somewhere around four or five."
    >
      <Step step="step-1" highlight={highlight}>
        <Caption x={20} y={22} tone="danger">Peering: 10 connections for 5 VPCs</Caption>
        {[
          [110, 60], [40, 130], [70, 215], [160, 215], [185, 130],
        ].map(([x, y], i) => (
          <Box key={i} x={x as number} y={y as number} w={62} h={34} tone="plain" label={`VPC ${i + 1}`} />
        ))}
        {/* every pair */}
        {[
          [141, 94, 71, 130], [141, 94, 101, 215], [141, 94, 191, 215], [141, 94, 216, 130],
          [71, 164, 101, 215], [71, 164, 191, 215], [71, 164, 216, 130],
          [101, 249, 191, 249], [101, 249, 216, 164],
          [191, 249, 216, 164],
        ].map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--dg-danger)" strokeWidth={1} opacity={0.55} />
        ))}
        <Caption x={20} y={286} tone="danger">n(n-1)/2 — 10 VPCs would need 45</Caption>
        <Caption x={20} y={304}>and peering is not transitive: A↔B, B↔C</Caption>
        <Caption x={20} y={322}>does NOT give you A↔C.</Caption>
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Caption x={420} y={22} tone="ok">Transit Gateway: 5 attachments</Caption>
        <Box x={556} y={140} w={110} h={48} tone="accent" label="Transit" sub="Gateway" />
        {[
          [420, 60], [420, 235], [620, 60], [620, 235], [700, 148],
        ].map(([x, y], i) => (
          <Box key={i} x={x as number} y={y as number} w={62} h={34} tone="ok" label={`VPC ${i + 1}`} />
        ))}
        <Arrow from={[451, 94]} to={[570, 140]} tone="ok" />
        <Arrow from={[451, 235]} to={[570, 188]} tone="ok" />
        <Arrow from={[651, 94]} to={[640, 140]} tone="ok" />
        <Arrow from={[651, 235]} to={[640, 188]} tone="ok" />
        <Arrow from={[700, 165]} to={[666, 165]} tone="ok" />
        <Caption x={420} y={286} tone="ok">One attachment per VPC. Routing controlled</Caption>
        <Caption x={420} y={304} tone="ok">centrally with route tables on the gateway.</Caption>
        <Caption x={420} y={322}>Add a sixth VPC: one attachment, not five.</Caption>
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Caption x={20} y={362} tone="text">Which one</Caption>
        <Caption x={20} y={382}>
          Two or three VPCs, no growth planned → peering is cheaper. Four or more, or on-prem in the mix → Transit Gateway.
        </Caption>
      </Step>
    </Svg>
  );
}
