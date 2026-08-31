import { Box, Caption, Step, Svg, type DiagramProps } from './kit';

const T = 'dg-shared-resp-title';
const D = 'dg-shared-resp-desc';

export default function SharedResponsibility({ highlight }: DiagramProps) {
  const rows: [string, 'you' | 'aws', string][] = [
    ['Customer data', 'you', 'always yours, in every service'],
    ['Access management, IAM policies', 'you', 'always yours'],
    ['Application code, identity, encryption choices', 'you', 'always yours'],
    ['Operating system, network config, firewall rules', 'you', 'yours on EC2 — not on Lambda or S3'],
    ['Managed service platform, patching', 'aws', 'AWS on RDS, Lambda, S3; yours on EC2'],
    ['Hypervisor, host OS, virtualisation', 'aws', 'always AWS'],
    ['Physical data centres, hardware, power', 'aws', 'always AWS'],
  ];

  return (
    <Svg
      viewBox="0 0 760 360"
      titleId={T}
      descId={D}
      title="The shared responsibility model"
      desc="A stack of seven layers. The top three — customer data, access management, and application code with its encryption choices — are always the customer's responsibility in every service. Operating system, network configuration and firewall rules are the customer's on EC2 but not on Lambda or S3. The managed service platform and its patching is AWS's on RDS, Lambda and S3 but the customer's on EC2. Hypervisor, host operating system and virtualisation, and the physical data centres, hardware and power, are always AWS's. The line moves with how managed the service is."
    >
      <Caption x={20} y={26} tone="text">Security IN the cloud — yours</Caption>
      <Caption x={470} y={26} tone="accent">Security OF the cloud — AWS</Caption>

      {rows.map(([label, owner, note], i) => {
        const y = 40 + i * 40;
        return (
          <Step key={label} step={`step-${i + 1}`} highlight={highlight}>
            <Box
              x={20}
              y={y}
              w={440}
              h={32}
              tone={owner === 'you' ? 'warn' : 'accent'}
              label={label}
              labelAnchor="topLeft"
            />
            <Caption x={476} y={y + 21} tone={owner === 'you' ? 'warn' : 'accent'}>
              {note}
            </Caption>
          </Step>
        );
      })}

      <Step step="step-8" highlight={highlight}>
        <Caption x={20} y={340} tone="danger">
          The line is not fixed. The more managed the service, the more of the stack AWS owns —
        </Caption>
        <Caption x={20} y={356} tone="danger">
          and the fewer things are left for you to get wrong.
        </Caption>
      </Step>
    </Svg>
  );
}
