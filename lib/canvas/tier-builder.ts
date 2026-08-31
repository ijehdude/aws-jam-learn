/**
 * Tier Builder validator (PRD §F4 canvas 2 — modules 6, 7 and the capstone).
 * Pure: no I/O, no React.
 *
 * It checks the three things that decide whether a multi-tier design actually
 * survives contact with a bad afternoon: zone redundancy, public/private
 * placement, and whether the security groups chain by reference rather than by
 * address range.
 */
import { z } from 'zod';
import type { ValidationResult, Violation } from './types';

/* ────────────────────────────── state ────────────────────────────── */

export const NODE_KINDS = ['alb', 'asg', 'rds-primary', 'rds-standby', 'rds-replica', 'cache'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const NODE_LABELS: Record<NodeKind, string> = {
  alb: 'Application Load Balancer',
  asg: 'Auto Scaling group',
  'rds-primary': 'RDS primary',
  'rds-standby': 'RDS standby',
  'rds-replica': 'Read replica',
  cache: 'ElastiCache node',
};

/** Which tier each node kind belongs to, for placement and chaining rules. */
export const NODE_TIER: Record<NodeKind, 'alb' | 'app' | 'data'> = {
  alb: 'alb',
  asg: 'app',
  'rds-primary': 'data',
  'rds-standby': 'data',
  'rds-replica': 'data',
  cache: 'data',
};

export type Placement = 'public' | 'private';

export interface TierNode {
  id: string;
  kind: NodeKind;
  az: string;
  placement: Placement;
  securityGroupId: string | null;
}

export type IngressSource =
  | { type: 'sg'; securityGroupId: string }
  | { type: 'cidr'; value: string };

export interface IngressRule {
  source: IngressSource;
  port: number;
}

export interface TierSecurityGroup {
  id: string;
  name: string;
  ingress: IngressRule[];
}

export interface TierBuilderState {
  nodes: TierNode[];
  securityGroups: TierSecurityGroup[];
}

export const tierBuilderStateSchema = z.object({
  nodes: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(NODE_KINDS),
      az: z.string(),
      placement: z.enum(['public', 'private']),
      securityGroupId: z.string().nullable(),
    }),
  ),
  securityGroups: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      ingress: z.array(
        z.object({
          source: z.union([
            z.object({ type: z.literal('sg'), securityGroupId: z.string() }).strict(),
            z.object({ type: z.literal('cidr'), value: z.string() }).strict(),
          ]),
          port: z.number().int(),
        }),
      ),
    }),
  ),
});

/* ────────────────────────────── target ───────────────────────────── */

export const tierTargetSchema = z.object({
  azs: z.array(z.string()).min(2),
  tiers: z.object({
    alb: z
      .object({
        minAzs: z.number().int().min(1).default(2),
        placement: z.enum(['public', 'private']).default('public'),
        /** The ALB is the only tier allowed a public CIDR source. */
        publicPort: z.number().int().default(443),
      })
      .default({}),
    app: z
      .object({
        minAzs: z.number().int().min(1).default(2),
        placement: z.enum(['public', 'private']).default('private'),
        port: z.number().int().default(8080),
      })
      .default({}),
    data: z
      .object({
        placement: z.enum(['public', 'private']).default('private'),
        port: z.number().int().default(5432),
        requireStandby: z.boolean().default(true),
        /** Read replicas are optional unless a lab step asks for one. */
        requireReplica: z.boolean().default(false),
      })
      .default({}),
  }),
});
export type TierTarget = z.infer<typeof tierTargetSchema>;

/* ──────────────────────────── validation ─────────────────────────── */

function err(code: string, message: string, subjects?: string[]): Violation {
  return subjects ? { code, message, subjects, severity: 'error' } : { code, message, severity: 'error' };
}
function warn(code: string, message: string, subjects?: string[]): Violation {
  return subjects ? { code, message, subjects, severity: 'warning' } : { code, message, severity: 'warning' };
}

const OPEN_CIDRS = new Set(['0.0.0.0/0', '::/0']);

export function nodesOfTier(state: TierBuilderState, tier: 'alb' | 'app' | 'data'): TierNode[] {
  return state.nodes.filter((n) => NODE_TIER[n.kind] === tier);
}

function distinctAzs(nodes: TierNode[]): Set<string> {
  return new Set(nodes.map((n) => n.az));
}

function groupOf(state: TierBuilderState, id: string | null): TierSecurityGroup | undefined {
  return id ? state.securityGroups.find((g) => g.id === id) : undefined;
}

/** The single security group a tier's nodes share, if they agree on one. */
function tierGroupIds(state: TierBuilderState, tier: 'alb' | 'app' | 'data'): Set<string> {
  return new Set(
    nodesOfTier(state, tier)
      .map((n) => n.securityGroupId)
      .filter((id): id is string => id !== null),
  );
}

export function validateTierDesign(state: TierBuilderState, target: TierTarget): ValidationResult {
  const violations: Violation[] = [];

  const alb = nodesOfTier(state, 'alb');
  const app = nodesOfTier(state, 'app');
  const data = nodesOfTier(state, 'data');

  /* ── 1. tiers exist ── */
  if (alb.length === 0) {
    violations.push(err('alb-missing', 'There is no load balancer, so nothing can reach the application tier from outside the VPC.'));
  }
  if (app.length === 0) {
    violations.push(err('app-missing', 'There is no application tier. Add an Auto Scaling group.'));
  }
  if (data.length === 0) {
    violations.push(err('data-missing', 'There is no database. Add an RDS primary.'));
  }

  /* ── 2. zone redundancy ── */
  const albAzs = distinctAzs(alb);
  if (alb.length > 0 && albAzs.size < target.tiers.alb.minAzs) {
    violations.push(
      err(
        'alb-single-az',
        `The load balancer only has nodes in ${[...albAzs].join(', ')}. An ALB with subnets in one zone has no answer to that zone failing — give it a subnet in at least ${target.tiers.alb.minAzs} zones.`,
      ),
    );
  }

  const appAzs = distinctAzs(app);
  if (app.length > 0 && appAzs.size < target.tiers.app.minAzs) {
    violations.push(
      err(
        'app-single-az',
        `Every application instance is in ${[...appAzs].join(', ')}. Lose that zone and the whole tier goes with it — spread the Auto Scaling group across at least ${target.tiers.app.minAzs} zones.`,
      ),
    );
  }

  /* ── 3. database redundancy ── */
  const primary = state.nodes.find((n) => n.kind === 'rds-primary');
  const standby = state.nodes.find((n) => n.kind === 'rds-standby');
  const replica = state.nodes.find((n) => n.kind === 'rds-replica');

  if (state.nodes.filter((n) => n.kind === 'rds-primary').length > 1) {
    violations.push(err('rds-multiple-primaries', 'There is more than one RDS primary. A Multi-AZ deployment has exactly one writer.'));
  }

  if (primary && target.tiers.data.requireStandby) {
    if (!standby) {
      violations.push(
        err(
          'rds-no-standby',
          'The database is single-AZ. Enable Multi-AZ so a standby in another zone can take over — a read replica is not a failover target.',
        ),
      );
    } else if (standby.az === primary.az) {
      violations.push(
        err(
          'rds-standby-same-az',
          `The standby is in ${standby.az}, the same zone as the primary. A standby that shares a zone with its primary fails at the same moment it does.`,
          [standby.id],
        ),
      );
    }
  }

  if (target.tiers.data.requireReplica && !replica) {
    violations.push(err('rds-no-replica', 'This design needs a read replica to carry the reporting load off the writer.'));
  }

  if (replica && primary && replica.az === primary.az) {
    violations.push(
      warn(
        'replica-same-az',
        `The read replica shares a zone with the primary. It still offloads reads, and it adds no availability — put it in another zone if that is part of what you wanted.`,
        [replica.id],
      ),
    );
  }

  /* ── 4. public / private placement ── */
  for (const [tier, nodes, want] of [
    ['alb', alb, target.tiers.alb.placement],
    ['app', app, target.tiers.app.placement],
    ['data', data, target.tiers.data.placement],
  ] as const) {
    for (const node of nodes) {
      if (node.placement === want) continue;
      violations.push(
        err(
          `${tier}-wrong-placement`,
          want === 'private'
            ? `${NODE_LABELS[node.kind]} in ${node.az} sits in a public subnet. Nothing in this tier accepts connections from the internet, so it has no business being reachable from one.`
            : `${NODE_LABELS[node.kind]} in ${node.az} sits in a private subnet, so the internet cannot reach it — and this is the tier that is supposed to be reachable.`,
          [node.id],
        ),
      );
    }
  }

  /* ── 5. security group chaining ── */
  const albGroups = tierGroupIds(state, 'alb');
  const appGroups = tierGroupIds(state, 'app');

  for (const node of state.nodes) {
    if (!node.securityGroupId || !groupOf(state, node.securityGroupId)) {
      violations.push(
        err('node-no-security-group', `${NODE_LABELS[node.kind]} in ${node.az} has no security group attached.`, [node.id]),
      );
    }
  }

  // The ALB is the only tier that should carry an open CIDR source.
  for (const group of state.securityGroups) {
    const isAlbGroup = albGroups.has(group.id);
    for (const rule of group.ingress) {
      if (rule.source.type !== 'cidr') continue;

      if (OPEN_CIDRS.has(rule.source.value)) {
        if (!isAlbGroup) {
          violations.push(
            err(
              'open-ingress-behind-alb',
              `${group.name} allows ${rule.source.value} on port ${rule.port}. Only the load balancer should accept traffic from the internet — everything behind it should name the tier in front of it instead.`,
              [group.id],
            ),
          );
        } else if (rule.port !== target.tiers.alb.publicPort) {
          violations.push(
            warn(
              'alb-extra-open-port',
              `${group.name} is open to the internet on port ${rule.port} as well as ${target.tiers.alb.publicPort}. Every extra open port is a standing invitation — close the ones you are not serving.`,
              [group.id],
            ),
          );
        }
      } else if (!isAlbGroup) {
        violations.push(
          warn(
            'cidr-instead-of-reference',
            `${group.name} authorises the range ${rule.source.value} rather than naming a security group. That rule stops covering the tier the moment it gains a subnet, and it authorises anything else that lands in the range.`,
            [group.id],
          ),
        );
      }
    }
  }

  // App tier must be reachable from the ALB group, on the app port, by reference.
  if (alb.length > 0 && app.length > 0) {
    const appChained = [...appGroups].some((id) => {
      const group = groupOf(state, id);
      return group?.ingress.some(
        (r) => r.source.type === 'sg' && albGroups.has(r.source.securityGroupId) && r.port === target.tiers.app.port,
      );
    });
    if (!appChained) {
      violations.push(
        err(
          'app-not-chained',
          `Nothing lets the load balancer reach the application tier on port ${target.tiers.app.port}. Add an inbound rule to the app security group with the load balancer's security group as the source — not a CIDR range.`,
        ),
      );
    }
  }

  // Data tier must be reachable from the app group, on the db port, by reference.
  if (app.length > 0 && data.length > 0) {
    const dataGroups = tierGroupIds(state, 'data');
    const dataChained = [...dataGroups].some((id) => {
      const group = groupOf(state, id);
      return group?.ingress.some(
        (r) => r.source.type === 'sg' && appGroups.has(r.source.securityGroupId) && r.port === target.tiers.data.port,
      );
    });
    if (!dataChained) {
      violations.push(
        err(
          'data-not-chained',
          `Nothing lets the application tier reach the database on port ${target.tiers.data.port}. Name the app security group as the source on the database's inbound rule.`,
        ),
      );
    }

  }

  // The database must never be reachable straight from the load balancer.
  // Checked independently of whether an app tier has been placed yet: the rule
  // is wrong the moment it exists, and a half-built canvas should still say so.
  if (data.length > 0 && albGroups.size > 0) {
    const dataGroups = tierGroupIds(state, 'data');
    const dataFromAlb = [...dataGroups].some((id) => {
      const group = groupOf(state, id);
      return group?.ingress.some((r) => r.source.type === 'sg' && albGroups.has(r.source.securityGroupId));
    });
    if (dataFromAlb) {
      violations.push(
        err(
          'data-reachable-from-alb',
          'The database accepts traffic directly from the load balancer security group. That skips the application tier entirely and turns a compromised front door into database access.',
        ),
      );
    }
  }

  return { passed: violations.every((v) => v.severity !== 'error'), violations };
}

export function emptyTierDesign(): TierBuilderState {
  return { nodes: [], securityGroups: [] };
}
