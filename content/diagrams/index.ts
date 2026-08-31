/**
 * Diagram manifest (PRD §7). Anything `<Diagram id="…" />` can reference must
 * be registered here; `scripts/lint-content.ts` fails the build otherwise.
 *
 * `textAlternative` is not optional — it renders in the <details> block below
 * every diagram and is the only version of the diagram a screen reader user or
 * a 360px-wide reader may actually get.
 */
import type { ComponentType } from 'react';
import type { DiagramProps } from './kit';

import CidrAnatomy from './cidr-anatomy';
import VpcAnatomy from './vpc-anatomy';
import SubnetAzLayout from './subnet-az-layout';
import RouteTableDecision from './route-table-decision';
import NatGatewayFlow from './nat-gateway-flow';
import NaclVsSgPlacement from './nacl-vs-sg-placement';
import MultiTierVpc from './multi-tier-vpc';
import GlobalInfrastructure from './global-infrastructure';
import SharedResponsibility from './shared-responsibility';
import WellArchitectedPillars from './well-architected-pillars';
import PolicyEvaluation from './policy-evaluation';
import IamPrincipals from './iam-principals';
import OrganizationsScp from './organizations-scp';
import Ec2PurchaseOptions from './ec2-purchase-options';
import ComputeModelDecision from './compute-model-decision';
import StorageDecision from './storage-decision';
import S3StorageClasses from './s3-storage-classes';
import RdsMultiAzVsReplica from './rds-multiaz-vs-replica';
import DynamodbPartitions from './dynamodb-partitions';
import AlbRequestPath from './alb-request-path';
import AsgScalingLoop from './asg-scaling-loop';
import CfnStackLifecycle from './cfn-stack-lifecycle';
import ContainerPlatformChoice from './container-platform-choice';
import TgwHubAndSpoke from './tgw-hub-and-spoke';
import MessagingChoice from './messaging-choice';
import CloudfrontVsGlobalAccelerator from './cloudfront-vs-global-accelerator';
import DrStrategies from './dr-strategies';

export interface DiagramStep {
  id: string;
  label: string;
}

export interface DiagramDef {
  id: string;
  title: string;
  /** Prose walkthrough rendered in the <details> text alternative. */
  textAlternative: string;
  steps: DiagramStep[];
  Component: ComponentType<DiagramProps>;
}

export const DIAGRAMS: Record<string, DiagramDef> = {
  'cidr-anatomy': {
    id: 'cidr-anatomy',
    title: 'Anatomy of a CIDR block',
    Component: CidrAnatomy,
    steps: [
      { id: 'step-1', label: 'A /16 splits the address' },
      { id: 'step-2', label: 'Borrowing bits makes a /24' },
      { id: 'step-3', label: 'What AWS takes off the top' },
    ],
    textAlternative:
      'A CIDR block writes an address followed by a prefix length. In 10.0.0.0/16 the first 16 bits are fixed network bits and the remaining 16 are host bits, giving 65,536 addresses. Borrowing eight more bits for the network produces 10.0.3.0/24: 24 fixed bits and 8 host bits, giving 256 addresses. A larger prefix number means a smaller block, and a /16 contains 256 /24s. AWS reserves five addresses in every subnet, so a /24 yields 251 usable addresses and a /28 — the smallest subnet allowed — yields 11.',
  },
  'vpc-anatomy': {
    id: 'vpc-anatomy',
    title: 'Anatomy of a VPC',
    Component: VpcAnatomy,
    steps: [
      { id: 'step-1', label: 'The VPC and its CIDR' },
      { id: 'step-2', label: 'Availability Zones' },
      { id: 'step-3', label: 'Public and private subnets' },
      { id: 'step-4', label: 'Gateways' },
      { id: 'step-5', label: 'What spans what' },
    ],
    textAlternative:
      'Inside one Region sits a VPC with the CIDR 10.0.0.0/16. The VPC spans two Availability Zones, A and B. Each zone contains a public subnet — 10.0.0.0/24 in A, 10.0.1.0/24 in B — whose route table sends 0.0.0.0/0 to an internet gateway, and a private subnet — 10.0.10.0/24 and 10.0.11.0/24 — whose route table sends 0.0.0.0/0 to a NAT gateway. The NAT gateway lives in a public subnet. The internet gateway attaches to the VPC itself rather than to any subnet. A subnet never spans Availability Zones; the VPC does.',
  },
  'subnet-az-layout': {
    id: 'subnet-az-layout',
    title: 'Subnet grid across three Availability Zones',
    Component: SubnetAzLayout,
    steps: [
      { id: 'step-1', label: 'Public / web row' },
      { id: 'step-2', label: 'Private / app row' },
      { id: 'step-3', label: 'Private / data row' },
    ],
    textAlternative:
      'A three-by-three grid. The rows are tiers: public web, private app, private data. The columns are Availability Zones a, b and c. Every cell is a distinct subnet with its own /24 — 10.0.0.0/24 through 10.0.2.0/24 for the web tier, 10.0.10.0/24 through 10.0.12.0/24 for the app tier, and 10.0.20.0/24 through 10.0.22.0/24 for the data tier. Nine subnets carved from one /16 with no overlaps. Losing one Availability Zone leaves every tier with two surviving subnets.',
  },
  'route-table-decision': {
    id: 'route-table-decision',
    title: 'How a route table picks a target',
    Component: RouteTableDecision,
    steps: [
      { id: 'step-1', label: 'The lookup' },
      { id: 'step-2', label: 'The routes' },
      { id: 'step-3', label: 'What decides public vs private' },
    ],
    textAlternative:
      'A packet leaving a subnet for 54.239.28.85 is matched against every route in the associated route table by longest prefix. The table holds four routes: 10.0.0.0/16 to local, which is always present and can never be removed or overridden; 10.0.20.0/24 to a peering connection; 192.168.0.0/16 to a virtual private gateway for on-premises; and 0.0.0.0/0 to a NAT gateway. The destination matches nothing specific, so it falls through to the 0.0.0.0/0 default route and leaves via the NAT gateway. Changing that one target to an internet gateway is what makes a subnet public. A subnet with no 0.0.0.0/0 route at all is private, and unmatched traffic is silently dropped at the VPC edge.',
  },
  'nat-gateway-flow': {
    id: 'nat-gateway-flow',
    title: 'Outbound path through a NAT gateway',
    Component: NatGatewayFlow,
    steps: [
      { id: 'step-1', label: '1 · Instance sends' },
      { id: 'step-2', label: '2 · Source is rewritten' },
      { id: 'step-3', label: '3 · Out via the internet gateway' },
      { id: 'step-4', label: '4 · The reply comes home' },
      { id: 'step-5', label: 'Why inbound fails' },
    ],
    textAlternative:
      'An app instance at 10.0.10.42 in a private subnet sends a packet. Step one: its route table sends 0.0.0.0/0 to the NAT gateway sitting in the public subnet. Step two: the NAT gateway rewrites the source address from 10.0.10.42 to its own Elastic IP, 52.10.4.7, and records the translation. Step three: the packet leaves through the internet gateway. Step four: the reply arrives at the Elastic IP and is translated back to the instance, with no inbound rule required anywhere. Unsolicited inbound traffic is dropped, because the NAT gateway has no inbound mapping to translate it to. Run one NAT gateway per Availability Zone, or an AZ failure takes your outbound patching with it — and cross-AZ NAT traffic is billed.',
  },
  'nacl-vs-sg-placement': {
    id: 'nacl-vs-sg-placement',
    title: 'Where a network ACL sits versus a security group',
    Component: NaclVsSgPlacement,
    steps: [
      { id: 'step-1', label: 'Client sends' },
      { id: 'step-2', label: 'Network ACL at the subnet edge' },
      { id: 'step-3', label: 'Security group at the interface' },
      { id: 'step-4', label: 'The instance' },
      { id: 'step-5', label: 'Return traffic' },
    ],
    textAlternative:
      'Inbound traffic from a client crosses the subnet boundary first, where the network ACL evaluates it. A network ACL is stateless, its rules are numbered and evaluated in order with first match winning, it supports both allow and deny, and it applies to every instance in the subnet including instances that do not exist yet. The traffic then reaches the instance\'s elastic network interface, where the security group evaluates it. A security group is stateful and allow-only. On the way back the security group permits the reply automatically because it remembers the connection, while the network ACL does not: outbound ephemeral ports 1024 to 65535 must be allowed explicitly or the reply is dropped. Rule of thumb: the security group is the default tool, and you reach for a network ACL when you need an explicit deny or a subnet-wide blanket.',
  },
  'multi-tier-vpc': {
    id: 'multi-tier-vpc',
    title: 'Reference multi-tier VPC across two Availability Zones',
    Component: MultiTierVpc,
    steps: [
      { id: 'step-1', label: 'Two Availability Zones' },
      { id: 'step-2', label: 'Public subnets' },
      { id: 'step-3', label: 'Private app subnets' },
      { id: 'step-4', label: 'Private data subnets' },
      { id: 'step-5', label: 'The internet gateway' },
      { id: 'step-6', label: 'The security group chain' },
    ],
    textAlternative:
      'A 10.0.0.0/16 VPC spanning Availability Zones a and b. Each zone holds three subnets. The public subnets, 10.0.0.0/24 and 10.0.1.0/24, carry a load balancer node and a NAT gateway and route 0.0.0.0/0 to the internet gateway. The private app subnets, 10.0.10.0/24 and 10.0.11.0/24, route 0.0.0.0/0 to the NAT gateway in their own zone. The private data subnets, 10.0.20.0/24 and 10.0.21.0/24, have no default route at all. The internet gateway attaches to the VPC and is the only door in; only the public subnets route to it. Security groups chain by reference: sg-alb is the only permitted source into sg-app on port 8080, and sg-app is the only permitted source into sg-db on port 5432. Tiers authorise each other by security group id rather than by CIDR, so the chain survives every scale-out.',
  },

  /* ── module 1 · Architecting Fundamentals Review ────────────────── */

  'global-infrastructure': {
    id: 'global-infrastructure',
    title: 'How AWS global infrastructure nests',
    Component: GlobalInfrastructure,
    steps: [
      { id: 'step-1', label: 'The Region' },
      { id: 'step-2', label: 'Availability Zones' },
      { id: 'step-3', label: 'Local Zones' },
      { id: 'step-4', label: 'Edge locations' },
      { id: 'step-5', label: 'What each one is for' },
    ],
    textAlternative:
      'A Region — eu-west-1 — is one geographic area, and data stays inside it unless you move it. It contains three Availability Zones, a, b and c, each one or more data centres with isolated power, cooling and network, sitting milliseconds apart. A Local Zone extends the Region towards a metropolitan area. Edge locations sit outside the Region entirely: over 400 points of presence used by CloudFront, Route 53 and Global Accelerator. Each solves a different problem — the Region decides data residency, service availability and price; the Availability Zone is the unit of fault isolation, and two of them are the minimum for high availability; a Local Zone buys single-digit-millisecond latency to one metro; an edge location terminates the connection near the user so the rest of the trip runs on the AWS backbone. Zone letters are shuffled per account, so compare placement across accounts using the AZ ID such as euw1-az2.',
  },
  'shared-responsibility': {
    id: 'shared-responsibility',
    title: 'The shared responsibility model',
    Component: SharedResponsibility,
    steps: [
      { id: 'step-1', label: 'Customer data' },
      { id: 'step-2', label: 'Access management' },
      { id: 'step-3', label: 'Application and encryption' },
      { id: 'step-4', label: 'OS and network config' },
      { id: 'step-5', label: 'Platform and patching' },
      { id: 'step-6', label: 'Hypervisor and host' },
      { id: 'step-7', label: 'Physical infrastructure' },
      { id: 'step-8', label: 'Where the line moves' },
    ],
    textAlternative:
      'Seven layers, split between security IN the cloud, which is yours, and security OF the cloud, which is AWS\'s. Customer data, access management and IAM policies, and application code with its identity and encryption choices are always yours in every service. Operating system, network configuration and firewall rules are yours on EC2 but not on Lambda or S3. The managed service platform and its patching belongs to AWS on RDS, Lambda and S3 but to you on EC2. The hypervisor, host operating system and virtualisation layer, and the physical data centres, hardware and power, are always AWS\'s. The line is not fixed: the more managed the service, the more of the stack AWS owns, and the fewer things are left for you to get wrong.',
  },
  'well-architected-pillars': {
    id: 'well-architected-pillars',
    title: 'The six Well-Architected pillars as questions',
    Component: WellArchitectedPillars,
    steps: [
      { id: 'step-1', label: 'Operational excellence' },
      { id: 'step-2', label: 'Security' },
      { id: 'step-3', label: 'Reliability' },
      { id: 'step-4', label: 'Performance efficiency' },
      { id: 'step-5', label: 'Cost optimisation' },
      { id: 'step-6', label: 'Sustainability' },
      { id: 'step-7', label: 'They trade against each other' },
    ],
    textAlternative:
      'Six pillars, each written as the question it makes answerable. Operational excellence: can we run and improve this? — runbooks, small reversible changes, learning from failure. Security: who can do what, and can we prove it? — least privilege, traceability, encryption by default. Reliability: what happens when part of it breaks? — multi-AZ, automatic recovery, tested restores. Performance efficiency: are we using the right resource? — right-sizing, measuring, re-evaluating as the service catalogue changes. Cost optimisation: are we paying for outcomes or for habits? — attributing spend, matching supply to demand. Sustainability: what does this cost the planet? — fewer resources for the same result. The pillars trade against each other, and the framework exists to make that trade explicit rather than accidental.',
  },

  /* ── module 2 · Account Security ────────────────────────────────── */

  'policy-evaluation': {
    id: 'policy-evaluation',
    title: 'How IAM decides allow or deny',
    Component: PolicyEvaluation,
    steps: [
      { id: 'step-1', label: 'Start at implicit deny' },
      { id: 'step-2', label: 'Explicit deny wins' },
      { id: 'step-3', label: 'Service control policies' },
      { id: 'step-4', label: 'Resource-based policy' },
      { id: 'step-5', label: 'Boundaries and session policies' },
      { id: 'step-6', label: 'Identity-based policy' },
      { id: 'step-7', label: 'What always wins' },
    ],
    textAlternative:
      'A request begins at an implicit deny and is evaluated in a fixed order. First: is there an explicit deny anywhere? If yes, the request is denied and evaluation stops — nothing further down can overturn it. Next: do the service control policies allow it? Service control policies are an Organizations ceiling and never grant anything; if they do not allow it, the request is denied. Next: does a resource-based policy allow it? That is the only kind of policy that names a principal, and an allow here can permit the request outright. Next: do permissions boundaries and session policies allow it? If not, denied. Finally: does an identity-based policy allow it? If yes, allowed; if nothing has allowed it by this point, the implicit deny stands.',
  },
  'iam-principals': {
    id: 'iam-principals',
    title: 'Users, roles and how a session is obtained',
    Component: IamPrincipals,
    steps: [
      { id: 'step-1', label: 'Three kinds of caller' },
      { id: 'step-2', label: 'AssumeRole' },
      { id: 'step-3', label: 'The trust policy' },
      { id: 'step-4', label: 'The temporary session' },
      { id: 'step-5', label: 'The permissions policy' },
      { id: 'step-6', label: 'Two questions, two policies' },
    ],
    textAlternative:
      'Three things can become a principal: an IAM user holding long-lived access keys, a workload such as an EC2 instance, Lambda function or ECS task, and a federated identity arriving from a SAML or OIDC provider. All three reach a role through sts:AssumeRole, which is gated by that role\'s trust policy — a resource policy that lives on the role and answers the question of WHO may assume it. The result is a temporary session that expires, rotates, and is never written to disk. What that session may do is decided separately by the role\'s permissions policy, which answers WHAT. Both policies must allow: a role nobody may assume is inert, and a role anyone may assume is a liability. Only the IAM user path uses a credential that never expires, which is why it is the one being designed out.',
  },
  'organizations-scp': {
    id: 'organizations-scp',
    title: 'Organizations, OUs and service control policies',
    Component: OrganizationsScp,
    steps: [
      { id: 'step-1', label: 'Management account and root' },
      { id: 'step-2', label: 'Organizational units' },
      { id: 'step-3', label: 'Member accounts' },
      { id: 'step-4', label: 'Policies at each level' },
      { id: 'step-5', label: 'SCPs never grant' },
    ],
    textAlternative:
      'A management account sits at the root of the organization; it handles billing and should never run workloads. Beneath the root are three organizational units: Production, Development and Sandbox. Production contains prod-payments and prod-web; Development contains dev-team-a and dev-team-b; Sandbox contains sandbox-alice and sandbox-bob. A service control policy attached to an organizational unit applies to every account beneath it, and they accumulate down the tree. The Production SCP denies leaving the organization, denies disabling CloudTrail, and denies Regions outside the EU. Development adds a denial of instance types above xlarge. Sandbox adds a denial of everything except a short allow-list of services. A service control policy never grants a permission: an action is permitted only when the SCP allows it and an identity policy inside the account also allows it.',
  },

  /* ── module 4 · Compute ─────────────────────────────────────────── */

  'ec2-purchase-options': {
    id: 'ec2-purchase-options',
    title: 'Choosing an EC2 purchase option',
    Component: Ec2PurchaseOptions,
    steps: [
      { id: 'step-1', label: 'Can it be interrupted?' },
      { id: 'step-2', label: 'Will it run for a year?' },
      { id: 'step-3', label: 'Does the family need to stay flexible?' },
      { id: 'step-4', label: 'Real fleets mix them' },
    ],
    textAlternative:
      'A decision tree with three questions. First: can the workload be interrupted at two minutes\' notice? If yes, use Spot, which is up to ninety per cent cheaper. If no, ask whether it will run steadily for a year or more; if not, use On-Demand with no commitment. If it will, ask whether the instance family must stay flexible: if yes, a Compute Savings Plan; if no, Reserved Instances or an EC2 Instance Savings Plan for the deepest discount. Real fleets mix all three — a committed baseline for what runs around the clock, On-Demand for the predictable daily peak, and Spot for batch, CI and anything resumable. Commit to the trough rather than the peak, because over-committing costs more than not committing at all. Savings Plans and Reserved Instances are a billing construct and reserve no capacity.',
  },
  'compute-model-decision': {
    id: 'compute-model-decision',
    title: 'EC2 versus Fargate versus Lambda',
    Component: ComputeModelDecision,
    steps: [
      { id: 'step-1', label: 'The three options' },
      { id: 'step-2', label: 'What you manage' },
      { id: 'step-3', label: 'What you are billed for' },
      { id: 'step-4', label: 'Idle cost' },
      { id: 'step-5', label: 'Start-up time' },
      { id: 'step-6', label: 'Maximum run time' },
      { id: 'step-7', label: 'Local disk' },
      { id: 'step-8', label: 'Best when' },
      { id: 'step-9', label: 'The deciding questions' },
    ],
    textAlternative:
      'Seven rows comparing EC2, Fargate and Lambda. What you manage: the operating system, patching, scaling and capacity on EC2; the container image and task size on Fargate; the function code alone on Lambda. What you are billed for: the instance per second while it runs; the vCPU and memory you requested per second; per millisecond of execution. Idle cost: full price, full price, and zero. Start-up: seconds to minutes, tens of seconds, and milliseconds plus a cold start. Maximum run time: unbounded, unbounded, and fifteen minutes. Local disk: EBS at any size, ephemeral storage up to 200 gigabytes, and a temporary directory between 512 megabytes and 10 gigabytes. Best when: steady load, licences or special hardware; containerised work that needs control; spiky or event-driven work. The two questions that decide it are how long one unit of work runs, and what fraction of the time the compute is idle.',
  },

  /* ── module 5 · Storage ─────────────────────────────────────────── */

  'storage-decision': {
    id: 'storage-decision',
    title: 'Block, file or object',
    Component: StorageDecision,
    steps: [
      { id: 'step-1', label: 'Do many machines need it?' },
      { id: 'step-2', label: 'Shared file systems' },
      { id: 'step-3', label: 'Single-machine block storage' },
      { id: 'step-4', label: 'Object storage' },
      { id: 'step-5', label: 'What actually decides it' },
    ],
    textAlternative:
      'A decision tree driven by access pattern rather than by data volume. First question: do many machines need the data at the same time? If yes, ask whether it needs POSIX filesystem semantics — if so, EFS for Linux NFS or FSx for Windows and specialised workloads such as Lustre; if not, S3. If only one machine owns the data, ask whether it modifies parts of files in place: if yes, EBS for durable block storage, or instance store when the data is disposable and raw speed matters most; if it writes and reads whole objects, S3. Four things worth remembering: the question is the access pattern, never the volume — a petabyte read whole is S3 and a gigabyte edited in place is EBS; instance store disappears when the instance stops, not only when it terminates; EFS is slower per operation than EBS, and shared access is what you are paying for; and S3 is not a filesystem, so code that expects to seek and write in place needs something else.',
  },
  's3-storage-classes': {
    id: 's3-storage-classes',
    title: 'S3 storage classes: what you trade for the price',
    Component: S3StorageClasses,
    steps: [
      { id: 'step-1', label: 'Standard' },
      { id: 'step-2', label: 'Intelligent-Tiering' },
      { id: 'step-3', label: 'Standard-IA' },
      { id: 'step-4', label: 'One Zone-IA' },
      { id: 'step-5', label: 'Glacier Instant' },
      { id: 'step-6', label: 'Glacier Flexible' },
      { id: 'step-7', label: 'Glacier Deep Archive' },
      { id: 'step-8', label: 'The minimum-duration trap' },
    ],
    textAlternative:
      'Seven storage classes, cheaper as you go down, each trading retrieval time or a minimum commitment for the lower price. Standard: millisecond retrieval, no minimum duration, for active data or an unknown pattern. Intelligent-Tiering: millisecond retrieval, no minimum, for unknown or changing patterns — it moves objects between tiers for a small monitoring fee. Standard-Infrequent Access: millisecond retrieval, thirty-day minimum plus a per-gigabyte retrieval fee, for data read a few times a year. One Zone-Infrequent Access: the same but held in a single Availability Zone, so only for data you could rebuild. Glacier Instant Retrieval: milliseconds, ninety-day minimum, for archives that are occasionally needed immediately. Glacier Flexible Retrieval: minutes to twelve hours, ninety-day minimum. Glacier Deep Archive: twelve to forty-eight hours, one-hundred-and-eighty-day minimum, for compliance retention you hope never to read. The minimum duration is the trap — deleting a Deep Archive object after a week still bills for 180 days. Durability is eleven nines in every class; what changes is retrieval time, retrieval cost, and how many Availability Zones hold the data.',
  },

  /* ── module 6 · Database Services ───────────────────────────────── */

  'rds-multiaz-vs-replica': {
    id: 'rds-multiaz-vs-replica',
    title: 'Multi-AZ standby versus read replica',
    Component: RdsMultiAzVsReplica,
    steps: [
      { id: 'step-1', label: 'Two different mechanisms' },
      { id: 'step-2', label: 'Multi-AZ: the primary' },
      { id: 'step-3', label: 'Multi-AZ: the standby' },
      { id: 'step-4', label: 'Read replica: the split' },
      { id: 'step-5', label: 'Read replica: the lag' },
      { id: 'step-6', label: 'Which symptom points where' },
    ],
    textAlternative:
      'Two mechanisms that are constantly confused. Multi-AZ, on the left, buys availability: the application sends all traffic to a primary in one Availability Zone, which replicates synchronously to a standby in another. The standby serves nothing — it is idle capacity you cannot query — and exists purely to take over. Failover is automatic, takes roughly 60 to 120 seconds, and the endpoint name does not change, though connections drop so reconnect logic still matters. A read replica, on the right, buys throughput: the primary takes writes and replicates asynchronously to a replica with its own separate endpoint that serves read queries. Because replication is asynchronous the replica can lag, so a read immediately after a write may not see it, and promotion to primary is a manual operation rather than an automatic failover. The rule of thumb: "the database went down and we lost an hour" points to Multi-AZ, "reports are slow" points to a read replica, and most production databases want both.',
  },
  'dynamodb-partitions': {
    id: 'dynamodb-partitions',
    title: 'How the partition key decides everything',
    Component: DynamodbPartitions,
    steps: [
      { id: 'step-1', label: 'The hash' },
      { id: 'step-2', label: 'A good key spreads' },
      { id: 'step-3', label: 'A poor key concentrates' },
      { id: 'step-4', label: 'The per-partition ceiling' },
    ],
    textAlternative:
      'DynamoDB hashes the partition key of every request to choose a physical partition. With a good key — a customer identifier with many distinct values, such as CUST#8f21a4 — traffic spreads roughly evenly across partitions, and the table\'s full provisioned throughput is usable. With a poor key — a date such as 2026-03-14, a status flag, or a tenant that dwarfs the others — every request in a period lands on one partition. That partition throttles while the rest sit idle, because a single partition is capped at 3,000 read capacity units and 1,000 write capacity units per second regardless of what the table as a whole is provisioned for. The fix is either a genuinely high-cardinality partition key, or write sharding: appending a suffix such as 2026-03-14#7 to spread one logical key across several physical partitions.',
  },

  /* ── module 7 · Monitoring & Scaling ────────────────────────────── */

  'alb-request-path': {
    id: 'alb-request-path',
    title: 'How a request reaches a target through an ALB',
    Component: AlbRequestPath,
    steps: [
      { id: 'step-1', label: 'DNS and the nodes' },
      { id: 'step-2', label: 'The listener' },
      { id: 'step-3', label: 'Listener rules' },
      { id: 'step-4', label: 'Target groups' },
      { id: 'step-5', label: 'Healthy targets only' },
      { id: 'step-6', label: 'What the health check decides' },
    ],
    textAlternative:
      'A client resolves the load balancer\'s DNS name, which returns addresses for load balancer nodes — one per subnet. A listener on port 443 terminates TLS. Listener rules then match on host, path, header, method or source IP, with the first matching rule winning and a default rule last; each rule forwards to a target group. In this example /api/* goes to the api target group and everything else to the web target group. Each target group forwards only to targets currently passing its health check. That last point is the one that causes outages: the health check decides membership, so a check that hits a path requiring the database will mark every instance unhealthy during a database blip and empty the whole target group — turning a slow application into a complete outage. Check something the instance can answer alone, and monitor dependencies with alarms instead.',
  },
  'asg-scaling-loop': {
    id: 'asg-scaling-loop',
    title: 'The Auto Scaling feedback loop',
    Component: AsgScalingLoop,
    steps: [
      { id: 'step-1', label: 'Instances emit metrics' },
      { id: 'step-2', label: 'The policy compares' },
      { id: 'step-3', label: 'Desired capacity changes' },
      { id: 'step-4', label: 'A new instance launches' },
      { id: 'step-5', label: 'Why the loop overshoots' },
    ],
    textAlternative:
      'A closed feedback loop. Running instances emit metrics to CloudWatch — CPU, request count, queue depth. A scaling policy, usually target tracking, compares the metric against a target and raises or lowers the group\'s desired capacity. Lowering terminates instances; raising launches new ones from a launch template carrying the AMI, the instance role and the IMDSv2 settings. A new instance then boots, starts the application, waits out the health check grace period, and only then begins receiving traffic. That delay is the important part: roughly 30 seconds to boot, 60 to start the application and 120 of grace period means about three minutes during which the metric keeps rising and the policy keeps adding capacity — then over-corrects downward once the new instances finally take load. Shorten the delay by baking dependencies into the AMI, and damp the loop with an instance warm-up period and a sensible cooldown. Target tracking is almost always the right policy; step scaling is for when you need explicit control over the size of each adjustment.',
  },

  /* ── modules 8-10 ───────────────────────────────────────────────── */

  'cfn-stack-lifecycle': {
    id: 'cfn-stack-lifecycle',
    title: 'A CloudFormation stack update, and what happens when it fails',
    Component: CfnStackLifecycle,
    steps: [
      { id: 'step-1', label: 'Template and change set' },
      { id: 'step-2', label: 'Execute' },
      { id: 'step-3', label: 'Success' },
      { id: 'step-4', label: 'Automatic rollback' },
      { id: 'step-5', label: 'When rollback fails' },
      { id: 'step-6', label: 'Drift' },
    ],
    textAlternative:
      'A versioned, reviewed template is submitted as a change set, which shows exactly what would be added, modified, replaced or destroyed before anything happens. Executing it moves the stack to UPDATE_IN_PROGRESS. On success the stack reaches UPDATE_COMPLETE. On failure CloudFormation rolls back automatically to the last good state and reaches UPDATE_ROLLBACK_COMPLETE. If the rollback itself fails, the stack lands in UPDATE_ROLLBACK_FAILED — the one state that needs a human. Drift, meaning a change made outside CloudFormation, is invisible to this entire cycle until you detect it, and the next update may silently revert it. That is why an emergency fix made in the console is not finished until it is back in the template.',
  },
  'container-platform-choice': {
    id: 'container-platform-choice',
    title: 'ECS on EC2 versus ECS on Fargate versus EKS',
    Component: ContainerPlatformChoice,
    steps: [
      { id: 'step-1', label: 'The three options' },
      { id: 'step-2', label: 'Control plane' },
      { id: 'step-3', label: 'What you manage' },
      { id: 'step-4', label: 'Learning curve' },
      { id: 'step-5', label: 'Portability' },
      { id: 'step-6', label: 'Bin packing' },
      { id: 'step-7', label: 'Ecosystem' },
      { id: 'step-8', label: 'Reach for it when' },
      { id: 'step-9', label: 'The honest default' },
    ],
    textAlternative:
      'Seven rows comparing ECS on EC2, ECS on Fargate and EKS. Control plane: free, free, and an hourly charge. What you manage: instances and tasks; tasks only; nodes, add-ons and upgrades. Learning curve: small, smallest, large. Portability: AWS only, AWS only, and anywhere Kubernetes runs. Bin packing: yours to optimise, one task per allocation, and yours via the scheduler. Ecosystem: AWS-native, AWS-native, and operators, service meshes and Helm. Reach for ECS on EC2 when the workload is dense, steady and AWS-committed; Fargate when you want containers without instances; EKS when you already run Kubernetes. The honest default is Fargate — EKS is right when the organisation, rather than the workload, requires it.',
  },
  'tgw-hub-and-spoke': {
    id: 'tgw-hub-and-spoke',
    title: 'Peering mesh versus Transit Gateway hub',
    Component: TgwHubAndSpoke,
    steps: [
      { id: 'step-1', label: 'The peering mesh' },
      { id: 'step-2', label: 'The Transit Gateway hub' },
      { id: 'step-3', label: 'Which one' },
    ],
    textAlternative:
      'On the left, five VPCs connected by peering. Because peering is not transitive — A to B and B to C does not give you A to C — every pair needs its own connection, giving ten connections for five VPCs and growing as n times n minus one over two, so ten VPCs would need forty-five. On the right, the same five VPCs each attached once to a Transit Gateway: five attachments, with routing controlled centrally through route tables on the gateway, and adding a sixth VPC costs one attachment rather than five. Peering is cheaper for two or three VPCs with no growth planned; Transit Gateway is the answer at four or more, or whenever an on-premises network is in the mix.',
  },

  /* ── modules 11-13 ──────────────────────────────────────────────── */

  'messaging-choice': {
    id: 'messaging-choice',
    title: 'SQS versus SNS versus EventBridge versus Kinesis',
    Component: MessagingChoice,
    steps: [
      { id: 'step-1', label: 'SQS — work queue' },
      { id: 'step-2', label: 'SNS — fan-out' },
      { id: 'step-3', label: 'EventBridge — routed fan-out' },
      { id: 'step-4', label: 'Kinesis — replayable stream' },
      { id: 'step-5', label: 'The question that picks one' },
    ],
    textAlternative:
      'Four patterns. SQS is a work queue: a producer writes to a queue and several workers pull from it, and each message goes to exactly one worker — they compete. Fanning out through a queue is the classic mistake. SNS is fan-out: a producer publishes to a topic and every subscriber receives a copy; a topic feeding a queue per consumer is the durable shape. EventBridge is routed fan-out: any source publishes to a bus, and rules match on the event body so different events reach different targets — this is where AWS services publish their own events. Kinesis is a replayable stream: producers write to a stream that retains data, and each consumer reads at its own position and can replay from the beginning. The question that picks one: does each message need one handler or a copy for several? One handler means SQS; several means SNS, or EventBridge when the routing depends on the content. Do consumers need to re-read history or read at different speeds? That is Kinesis. Does order matter? SQS FIFO or Kinesis with a partition key — never standard SQS or standard SNS.',
  },
  'cloudfront-vs-global-accelerator': {
    id: 'cloudfront-vs-global-accelerator',
    title: 'CloudFront versus Global Accelerator',
    Component: CloudfrontVsGlobalAccelerator,
    steps: [
      { id: 'step-1', label: 'CloudFront caches' },
      { id: 'step-2', label: 'Global Accelerator does not' },
      { id: 'step-3', label: 'What each one buys' },
      { id: 'step-4', label: 'Choosing' },
    ],
    textAlternative:
      'Both use the AWS edge network to solve different problems. CloudFront is a caching CDN: a user reaches an edge cache, and only a cache miss travels on to the origin — a hit never reaches the origin at all. It handles HTTP and HTTPS only, runs functions at the edge, and is where WAF attaches. Global Accelerator does not cache: a user reaches an edge point of presence holding two static anycast IP addresses, and every request continues to an endpoint. It works for any TCP or UDP protocol and fails over between Regions in seconds. CloudFront buys you: serving cacheable content without touching the origin, TLS terminated at the edge, Origin Access Control keeping an S3 bucket private, WAF and signed URLs, and cheaper egress. Global Accelerator buys you: two static IPs a customer can allow-list permanently, entry to the AWS backbone at the nearest edge, support for game traffic, MQTT and VoIP, health-checked failover between Regions in seconds, and traffic dials for weighted or gradual cutover. Choose CloudFront for cacheable web content — it is the default and usually cheaper. Choose Global Accelerator for non-HTTP protocols, a static entry IP, or seconds-not-minutes Region failover. They compose: CloudFront in front of the web tier, Global Accelerator for the API.',
  },
  'dr-strategies': {
    id: 'dr-strategies',
    title: 'The four disaster recovery strategies',
    Component: DrStrategies,
    steps: [
      { id: 'step-1', label: 'Backup and restore' },
      { id: 'step-2', label: 'Pilot light' },
      { id: 'step-3', label: 'Warm standby' },
      { id: 'step-4', label: 'Multi-site active-active' },
      { id: 'step-5', label: 'RTO and RPO decide' },
    ],
    textAlternative:
      'Four strategies, rising in cost and falling in recovery time. Backup and restore: recovery time and recovery point both in hours, lowest cost, nothing runs in the second Region — you restore from backups when needed. Pilot light: recovery time minutes to hours, recovery point minutes, low cost, data replicates continuously while core services exist but are switched off. Warm standby: recovery time minutes, recovery point seconds, medium cost, a scaled-down but running copy that you scale up and cut over to. Multi-site active-active: both near zero, highest cost, both Regions serve traffic and failover is simply removing one from rotation. RTO is how long recovery may take and RPO is how much data may be lost; both are set by the business rather than by the architecture, and the strategy follows from them. A strategy nobody has ever tested is a plan rather than a capability — test the restore.',
  },
};

export const DIAGRAM_IDS = Object.keys(DIAGRAMS);

export function getDiagram(id: string): DiagramDef | undefined {
  return DIAGRAMS[id];
}
