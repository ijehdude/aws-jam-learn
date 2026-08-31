/**
 * VPC Designer validator (PRD §F4 canvas 1). Pure — no I/O, no React.
 *
 * The target spec is the same object the `multi-tier-vpc` diagram describes,
 * so the lesson and the lab cannot drift apart (PRD §7).
 */
import { z } from 'zod';
import { contains, formatCidr, overlaps, tryParseCidr, usableAddresses } from './cidr';
import type { ValidationResult, Violation } from './types';

/* ────────────────────────────── state ────────────────────────────── */

export const TIERS = ['public', 'app', 'data'] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABELS: Record<Tier, string> = {
  public: 'Public',
  app: 'Private · app',
  data: 'Private · data',
};

export interface RouteEntry {
  destination: string;
  /** `local`, an igw id, or a nat id. */
  target: string;
}

export interface RouteTable {
  id: string;
  name: string;
  routes: RouteEntry[];
}

export interface Subnet {
  id: string;
  name: string;
  cidr: string;
  az: string;
  tier: Tier;
  routeTableId: string | null;
}

export interface Gateway {
  id: string;
  type: 'igw' | 'nat';
  /** NAT gateways live in a subnet; internet gateways attach to the VPC. */
  subnetId: string | null;
}

export interface VpcDesignState {
  vpcCidr: string;
  subnets: Subnet[];
  routeTables: RouteTable[];
  gateways: Gateway[];
}

export const vpcDesignStateSchema = z.object({
  vpcCidr: z.string(),
  subnets: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      cidr: z.string(),
      az: z.string(),
      tier: z.enum(TIERS),
      routeTableId: z.string().nullable(),
    }),
  ),
  routeTables: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      routes: z.array(z.object({ destination: z.string(), target: z.string() })),
    }),
  ),
  gateways: z.array(
    z.object({ id: z.string(), type: z.enum(['igw', 'nat']), subnetId: z.string().nullable() }),
  ),
});

/* ────────────────────────────── target ───────────────────────────── */

export type EgressRequirement = 'igw' | 'nat' | 'none';

export const vpcTargetSchema = z.object({
  vpcCidr: z.string(),
  azs: z.array(z.string()).min(1),
  natPerAz: z.boolean().default(false),
  tiers: z.record(
    z.enum(TIERS),
    z.object({
      subnetsPerAz: z.number().int().min(1).default(1),
      egress: z.enum(['igw', 'nat', 'none']),
      /** When true, an app tier must use the NAT gateway in its own AZ. */
      zoneLocalNat: z.boolean().default(false),
      minUsableAddresses: z.number().int().min(0).default(0),
    }),
  ),
});
export type VpcTarget = z.infer<typeof vpcTargetSchema>;

/* ──────────────────────────── validation ─────────────────────────── */

const DEFAULT_ROUTE = '0.0.0.0/0';

function err(code: string, message: string, subjects?: string[]): Violation {
  return subjects ? { code, message, subjects, severity: 'error' } : { code, message, severity: 'error' };
}

function warn(code: string, message: string, subjects?: string[]): Violation {
  return subjects ? { code, message, subjects, severity: 'warning' } : { code, message, severity: 'warning' };
}

function tableFor(state: VpcDesignState, subnet: Subnet): RouteTable | undefined {
  return state.routeTables.find((t) => t.id === subnet.routeTableId);
}

function defaultRouteOf(table: RouteTable | undefined): RouteEntry | undefined {
  return table?.routes.find((r) => r.destination === DEFAULT_ROUTE);
}

export function validateVpcDesign(state: VpcDesignState, target: VpcTarget): ValidationResult {
  const violations: Violation[] = [];
  const vpc = tryParseCidr(state.vpcCidr);

  /* ── 1. addressing ── */
  if (!vpc) {
    violations.push(err('vpc-cidr-invalid', `"${state.vpcCidr}" is not a valid IPv4 CIDR block.`));
  } else if (formatCidr(vpc) !== formatCidr(tryParseCidr(target.vpcCidr)!)) {
    violations.push(
      warn(
        'vpc-cidr-mismatch',
        `This exercise assumes the VPC is ${target.vpcCidr}. Yours is ${formatCidr(vpc)}, which will make the subnet plan below hard to compare.`,
      ),
    );
  }

  for (const subnet of state.subnets) {
    const cidr = tryParseCidr(subnet.cidr);
    if (!cidr) {
      violations.push(err('subnet-cidr-invalid', `${subnet.name} has an address (${subnet.cidr}) that is not a valid CIDR block.`, [subnet.id]));
      continue;
    }
    if (vpc && !contains(vpc, cidr)) {
      violations.push(
        err('subnet-outside-vpc', `${subnet.name} (${subnet.cidr}) falls outside the VPC range ${state.vpcCidr}. A subnet must be carved from the VPC's own block.`, [subnet.id]),
      );
    }
  }

  for (let i = 0; i < state.subnets.length; i += 1) {
    for (let j = i + 1; j < state.subnets.length; j += 1) {
      const a = state.subnets[i]!;
      const b = state.subnets[j]!;
      const ca = tryParseCidr(a.cidr);
      const cb = tryParseCidr(b.cidr);
      if (ca && cb && overlaps(ca, cb)) {
        violations.push(
          err('subnet-overlap', `${a.name} (${a.cidr}) and ${b.name} (${b.cidr}) overlap. Two subnets cannot share address space — give each one a distinct block.`, [a.id, b.id]),
        );
      }
    }
  }

  /* ── 2. AZ coverage per tier ── */
  for (const [tierName, spec] of Object.entries(target.tiers) as [Tier, VpcTarget['tiers'][Tier]][]) {
    if (!spec) continue;
    for (const az of target.azs) {
      const inZone = state.subnets.filter((s) => s.tier === tierName && s.az === az);
      if (inZone.length < spec.subnetsPerAz) {
        violations.push(
          err(
            'tier-missing-in-az',
            `${TIER_LABELS[tierName]} has no subnet in ${az}. Lose that zone and this tier disappears with it — every tier needs a subnet in each of ${target.azs.join(' and ')}.`,
          ),
        );
      }
      for (const subnet of inZone) {
        const cidr = tryParseCidr(subnet.cidr);
        if (cidr && spec.minUsableAddresses > 0 && usableAddresses(cidr) < spec.minUsableAddresses) {
          violations.push(
            warn(
              'subnet-too-small',
              `${subnet.name} (${subnet.cidr}) leaves ${usableAddresses(cidr)} usable addresses after AWS's five reservations — this tier needs room for at least ${spec.minUsableAddresses}.`,
              [subnet.id],
            ),
          );
        }
      }
    }
  }

  /* ── 3. gateways ── */
  const igws = state.gateways.filter((g) => g.type === 'igw');
  const nats = state.gateways.filter((g) => g.type === 'nat');
  const needsIgw = Object.values(target.tiers).some((t) => t?.egress === 'igw');
  const needsNat = Object.values(target.tiers).some((t) => t?.egress === 'nat');

  if (needsIgw && igws.length === 0) {
    violations.push(err('igw-missing', 'There is no internet gateway. Nothing can reach the internet, in either direction, until one is attached to the VPC.'));
  }
  if (igws.length > 1) {
    violations.push(err('igw-duplicate', 'A VPC accepts exactly one internet gateway. Remove the extra one — a single gateway is already redundant across the whole Region.'));
  }

  const publicSubnetIds = new Set(state.subnets.filter((s) => s.tier === 'public').map((s) => s.id));
  for (const nat of nats) {
    if (!nat.subnetId) {
      violations.push(err('nat-unplaced', 'A NAT gateway has not been placed in a subnet. It needs to live in a specific public subnet in a specific AZ.', [nat.id]));
      continue;
    }
    if (!publicSubnetIds.has(nat.subnetId)) {
      const host = state.subnets.find((s) => s.id === nat.subnetId);
      violations.push(
        err(
          'nat-in-private-subnet',
          `The NAT gateway sits in ${host?.name ?? 'a private subnet'}, which has no route to the internet gateway. It will report Available and quietly drop everything you send it. Move it to a public subnet.`,
          [nat.id],
        ),
      );
    }
  }

  if (needsNat && target.natPerAz) {
    for (const az of target.azs) {
      const natsInZone = nats.filter((n) => {
        const host = state.subnets.find((s) => s.id === n.subnetId);
        return host?.az === az;
      });
      if (natsInZone.length === 0) {
        violations.push(
          err(
            'nat-missing-in-az',
            `No NAT gateway in ${az}. With a single shared gateway, losing its zone takes outbound access away from every private subnet — including the ones in zones that are still healthy.`,
          ),
        );
      }
    }
  }

  /* ── 4. routing per tier ── */
  for (const subnet of state.subnets) {
    const spec = target.tiers[subnet.tier];
    if (!spec) continue;
    const table = tableFor(state, subnet);
    if (!table) {
      violations.push(
        err(
          'subnet-unassociated',
          `${subnet.name} is not associated with a route table, so it silently falls back to the VPC's main route table. Associate one explicitly — implicit associations are how unrelated subnets change behaviour by accident.`,
          [subnet.id],
        ),
      );
      continue;
    }

    const def = defaultRouteOf(table);
    const requirement: EgressRequirement = spec.egress;

    if (requirement === 'none') {
      if (def) {
        violations.push(
          err(
            'unwanted-egress',
            `${subnet.name} has a ${DEFAULT_ROUTE} route to ${def.target}. This tier needs no outbound access, and an unused route is a standing capability — remove it.`,
            [subnet.id],
          ),
        );
      }
      continue;
    }

    if (!def) {
      violations.push(
        err(
          'missing-default-route',
          `${subnet.name} has no ${DEFAULT_ROUTE} route, so nothing in it can reach anything outside the VPC — patch downloads will hang and then time out.`,
          [subnet.id],
        ),
      );
      continue;
    }

    const targetGateway = state.gateways.find((g) => g.id === def.target);
    if (!targetGateway) {
      violations.push(err('route-target-missing', `${subnet.name} routes ${DEFAULT_ROUTE} to "${def.target}", which does not exist.`, [subnet.id]));
      continue;
    }

    if (requirement === 'igw' && targetGateway.type !== 'igw') {
      violations.push(
        err('public-not-routed-to-igw', `${subnet.name} is meant to be public, but its default route points at a NAT gateway. A subnet is public only when ${DEFAULT_ROUTE} points at an internet gateway.`, [subnet.id]),
      );
    }

    if (requirement === 'nat') {
      if (targetGateway.type !== 'nat') {
        violations.push(
          err(
            'private-routed-to-igw',
            `${subnet.name} routes ${DEFAULT_ROUTE} straight to the internet gateway, which makes it a public subnet. Point it at a NAT gateway instead so it can reach out without becoming reachable.`,
            [subnet.id],
          ),
        );
      } else if (spec.zoneLocalNat) {
        const natHost = state.subnets.find((s) => s.id === targetGateway.subnetId);
        if (natHost && natHost.az !== subnet.az) {
          violations.push(
            warn(
              'cross-az-nat',
              `${subnet.name} is in ${subnet.az} but uses the NAT gateway in ${natHost.az}. That works, adds cross-AZ data transfer charges to every byte, and ties this zone's egress to another zone's health.`,
              [subnet.id],
            ),
          );
        }
      }
    }
  }

  return { passed: violations.every((v) => v.severity !== 'error'), violations };
}

/* ─────────────────────── starting state for the lab ──────────────── */

export function emptyVpcDesign(vpcCidr: string): VpcDesignState {
  return { vpcCidr, subnets: [], routeTables: [], gateways: [] };
}
