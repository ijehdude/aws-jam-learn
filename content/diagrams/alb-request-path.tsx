import { Arrow, Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-alb-path-title';
const D = 'dg-alb-path-desc';

export default function AlbRequestPath({ highlight }: DiagramProps) {
  return (
    <Svg
      viewBox="0 0 760 400"
      titleId={T}
      descId={D}
      title="How a request reaches a target through an ALB"
      desc="A client resolves the load balancer's DNS name, which returns addresses for nodes in each subnet. A listener on port 443 terminates TLS. Listener rules match on host, path, header or method and choose a target group. The target group forwards only to targets currently passing its health check. The health check is what decides membership, which is why a misconfigured one can empty a healthy fleet."
    >
      <Step step="step-1" highlight={highlight}>
        <Box x={16} y={44} w={120} h={48} tone="plain" label="Client" />
        <Arrow from={[136, 68]} to={[196, 68]} tone="accent" label="DNS" labelOffset={-6} />
        <Box x={196} y={44} w={150} h={48} tone="accent" label="ALB nodes" sub="one per subnet" />
      </Step>

      <Step step="step-2" highlight={highlight}>
        <Arrow from={[271, 92]} to={[271, 124]} tone="accent" />
        <Box x={176} y={124} w={190} h={44} tone="warn" label="Listener :443" sub="TLS terminated here" />
      </Step>

      <Step step="step-3" highlight={highlight}>
        <Arrow from={[271, 168]} to={[271, 200]} tone="accent" />
        <Box x={140} y={200} w={262} h={64} tone="plain" label="Listener rules" sub="host · path · header · method · source IP" />
        <Caption x={140} y={284}>first matching rule wins · default rule is last</Caption>
      </Step>

      <Step step="step-4" highlight={highlight}>
        <Arrow from={[402, 218]} to={[470, 190]} tone="ok" label="/api/*" labelOffset={-6} />
        <Arrow from={[402, 246]} to={[470, 274]} tone="ok" label="default" labelOffset={12} />
        <Box x={470} y={162} w={150} h={56} tone="ok" label="Target group: api" />
        <Box x={470} y={246} w={150} h={56} tone="ok" label="Target group: web" />
      </Step>

      <Step step="step-5" highlight={highlight}>
        <Box x={640} y={162} w={104} h={56} tone="accent" label="Healthy" sub="targets only" />
        <Box x={640} y={246} w={104} h={56} tone="accent" label="Healthy" sub="targets only" />
        <Arrow from={[620, 190]} to={[640, 190]} tone="ok" />
        <Arrow from={[620, 274]} to={[640, 274]} tone="ok" />
      </Step>

      <Step step="step-6" highlight={highlight}>
        <Caption x={16} y={330} tone="danger">
          The health check decides membership. A check that hits a path requiring the database
        </Caption>
        <Caption x={16} y={348} tone="danger">
          will empty the whole target group during a database blip — turning a slow app into an outage.
        </Caption>
        <Caption x={16} y={374}>
          Check something the instance can answer alone. Check dependencies with alarms instead.
        </Caption>
      </Step>
    </Svg>
  );
}
