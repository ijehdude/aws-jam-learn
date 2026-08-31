import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-global-infra-title';
const D = 'dg-global-infra-desc';

export default function GlobalInfrastructure({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="How AWS global infrastructure nests"
      desc="A Region contains three or more Availability Zones, each a group of isolated data centres a short distance apart. Local Zones extend a Region towards a metropolitan area. Edge locations sit outside the Region entirely, close to users. The unit of fault isolation is the Availability Zone; the unit of latency is the edge."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={20} y={40} w={430} h={210} tone="accent" dashed labelAnchor="topLeft" label="Region · eu-west-1" />
        <Caption x={34} y={56}>one geographic area · your data stays here unless you move it</Caption>
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Box x={40} y={86} w={125} h={140} tone="plain" label="AZ a" sub="1+ data centres" />
        <Box x={175} y={86} w={125} h={140} tone="plain" label="AZ b" sub="1+ data centres" />
        <Box x={310} y={86} w={125} h={140} tone="plain" label="AZ c" sub="1+ data centres" />
        <Caption x={40} y={244}>isolated power, cooling and network · milliseconds apart</Caption>
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Box x={480} y={86} w={250} h={62} tone="warn" label="Local Zone" sub="an extension of the Region, nearer a city" />
        <Arrow from={[450, 117]} to={[480, 117]} tone="line" />
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Box x={480} y={168} w={250} h={62} tone="ok" label="Edge locations" sub="400+ points of presence, worldwide" />
        <Caption x={480} y={248}>CloudFront, Route 53, Global Accelerator</Caption>
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Caption x={20} y={296} tone="text">What each one is for</Caption>
        <Caption x={20} y={316}>Region — data residency, service availability, price.</Caption>
        <Caption x={20} y={334} tone="ok">Availability Zone — the unit of fault isolation. Two zones or it is not highly available.</Caption>
        <Caption x={20} y={352} tone="warn">Local Zone — single-digit-millisecond latency to one metro area.</Caption>
        <Caption x={20} y={370}>Edge — terminate the connection close to the user, then ride the AWS backbone.</Caption>
        <Caption x={20} y={392} tone="danger">
          A zone letter is shuffled per account. Use the AZ ID (euw1-az2) to compare across accounts.
        </Caption>
      </Step>
    </Svg>
  );
}
