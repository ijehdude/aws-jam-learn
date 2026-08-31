import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-cf-vs-ga-title';
const D = 'dg-cf-vs-ga-desc';

export default function CloudfrontVsGlobalAccelerator({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="CloudFront versus Global Accelerator"
      desc="Both use the AWS edge network and solve different problems. CloudFront caches content at the edge, so a hit never reaches the origin at all; it works on HTTP and HTTPS, and it can run functions at the edge. Global Accelerator does not cache: it gives you two static anycast IP addresses and routes traffic onto the AWS backbone at the nearest edge, then to the healthiest endpoint. It works for any TCP or UDP protocol and fails over between Regions in seconds. Use CloudFront for cacheable web content; use Global Accelerator for non-HTTP protocols, for a static entry IP, or for fast multi-Region failover."
    >
      <Step step="step-1" highlight={highlight}>
        <Caption x={16} y={22} tone="accent">CloudFront — caching CDN</Caption>
        <Box x={16} y={34} w={70} h={34} tone="plain" label="user" />
        <Arrow from={[86, 51]} to={[120, 51]} tone="accent" />
        <Box x={120} y={34} w={104} h={34} tone="accent" label="edge cache" />
        <Arrow from={[224, 51]} to={[268, 51]} tone="line" dashed label="on a miss only" labelOffset={-6} />
        <Box x={268} y={34} w={90} h={34} tone="plain" label="origin" />
        <Caption x={16} y={92} tone="ok">A cache hit never reaches the origin at all.</Caption>
        <Caption x={16} y={110}>HTTP/HTTPS only · functions at the edge · WAF attaches here</Caption>
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Caption x={412} y={22} tone="warn">Global Accelerator — no cache</Caption>
        <Box x={412} y={34} w={70} h={34} tone="plain" label="user" />
        <Arrow from={[482, 51]} to={[516, 51]} tone="warn" />
        <Box x={516} y={34} w={104} h={34} tone="warn" label="edge PoP" sub="2 static IPs" />
        <Arrow from={[620, 51]} to={[664, 51]} tone="warn" />
        <Box x={664} y={34} w={82} h={34} tone="plain" label="endpoint" />
        <Caption x={412} y={92}>Every request reaches an endpoint. Nothing is cached.</Caption>
        <Caption x={412} y={110}>Any TCP or UDP · anycast IPs · cross-Region failover in seconds</Caption>
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Caption x={16} y={168} tone="text">What each one is actually buying</Caption>
        <Box x={16} y={182} w={352} h={122} tone="accent" />
        <Caption x={30} y={204} tone="accent">CloudFront</Caption>
        <Caption x={30} y={224}>· Serves cacheable content without touching the origin</Caption>
        <Caption x={30} y={242}>· Terminates TLS at the edge, shortening the handshake</Caption>
        <Caption x={30} y={260}>· Origin Access Control keeps the S3 bucket private</Caption>
        <Caption x={30} y={278}>· WAF, signed URLs, and functions at the edge</Caption>
        <Caption x={30} y={296}>· Cheaper egress than serving from the origin directly</Caption>

        <Box x={392} y={182} w={354} h={122} tone="warn" />
        <Caption x={406} y={204} tone="warn">Global Accelerator</Caption>
        <Caption x={406} y={224}>· Two static IPs a customer can allow-list, permanently</Caption>
        <Caption x={406} y={242}>· Enters the AWS backbone at the nearest edge</Caption>
        <Caption x={406} y={260}>· Works for game traffic, MQTT, VoIP — any TCP/UDP</Caption>
        <Caption x={406} y={278}>· Health-checked failover between Regions in seconds</Caption>
        <Caption x={406} y={296}>· Traffic dials for weighted or gradual cutover</Caption>
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Caption x={16} y={342} tone="text">Choosing</Caption>
        <Caption x={16} y={362}>Cacheable web content → CloudFront. It is the default and usually the cheaper one.</Caption>
        <Caption x={16} y={380}>Non-HTTP, a static entry IP, or seconds-not-minutes Region failover → Global Accelerator.</Caption>
        <Caption x={16} y={398} tone="ok">They compose: CloudFront in front for the web tier, Global Accelerator for the API.</Caption>
      </Step>
    </Svg>
  );
}
