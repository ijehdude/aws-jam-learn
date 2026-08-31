import { describe, expect, it } from 'vitest';
import {
  NODE_TIER,
  emptyTierDesign,
  nodesOfTier,
  tierBuilderStateSchema,
  tierTargetSchema,
  validateTierDesign,
  type TierBuilderState,
  type TierTarget,
} from '@/lib/canvas/tier-builder';

const TARGET: TierTarget = tierTargetSchema.parse({
  azs: ['eu-west-1a', 'eu-west-1b'],
  tiers: { alb: {}, app: {}, data: {} },
});

/** The design modules 6 and 7 are teaching towards. */
function referenceDesign(): TierBuilderState {
  return {
    nodes: [
      { id: 'alb-a', kind: 'alb', az: 'eu-west-1a', placement: 'public', securityGroupId: 'sg-alb' },
      { id: 'alb-b', kind: 'alb', az: 'eu-west-1b', placement: 'public', securityGroupId: 'sg-alb' },
      { id: 'app-a', kind: 'asg', az: 'eu-west-1a', placement: 'private', securityGroupId: 'sg-app' },
      { id: 'app-b', kind: 'asg', az: 'eu-west-1b', placement: 'private', securityGroupId: 'sg-app' },
      { id: 'db-a', kind: 'rds-primary', az: 'eu-west-1a', placement: 'private', securityGroupId: 'sg-db' },
      { id: 'db-b', kind: 'rds-standby', az: 'eu-west-1b', placement: 'private', securityGroupId: 'sg-db' },
    ],
    securityGroups: [
      { id: 'sg-alb', name: 'sg-alb', ingress: [{ source: { type: 'cidr', value: '0.0.0.0/0' }, port: 443 }] },
      { id: 'sg-app', name: 'sg-app', ingress: [{ source: { type: 'sg', securityGroupId: 'sg-alb' }, port: 8080 }] },
      { id: 'sg-db', name: 'sg-db', ingress: [{ source: { type: 'sg', securityGroupId: 'sg-app' }, port: 5432 }] },
    ],
  };
}

const codes = (state: TierBuilderState, target: TierTarget = TARGET) =>
  validateTierDesign(state, target).violations.map((v) => v.code);

describe('tier metadata', () => {
  it('maps every node kind to a tier', () => {
    expect(NODE_TIER.alb).toBe('alb');
    expect(NODE_TIER.asg).toBe('app');
    expect(NODE_TIER['rds-replica']).toBe('data');
  });

  it('selects nodes by tier', () => {
    expect(nodesOfTier(referenceDesign(), 'data')).toHaveLength(2);
  });

  it('parses a state round-trip', () => {
    expect(() => tierBuilderStateSchema.parse(referenceDesign())).not.toThrow();
  });
});

describe('validateTierDesign', () => {
  it('passes the reference design with no violations at all', () => {
    const result = validateTierDesign(referenceDesign(), TARGET);
    expect(result.violations).toEqual([]);
    expect(result.passed).toBe(true);
  });

  it('reports every missing tier on an empty canvas', () => {
    const found = codes(emptyTierDesign());
    expect(found).toEqual(expect.arrayContaining(['alb-missing', 'app-missing', 'data-missing']));
    expect(validateTierDesign(emptyTierDesign(), TARGET).passed).toBe(false);
  });

  it('catches a single-AZ load balancer and app tier', () => {
    const state = referenceDesign();
    state.nodes = state.nodes.map((n) => ({ ...n, az: 'eu-west-1a' }));
    const found = codes(state);
    expect(found).toContain('alb-single-az');
    expect(found).toContain('app-single-az');
    expect(found).toContain('rds-standby-same-az');
  });

  it('catches a single-AZ database', () => {
    const state = referenceDesign();
    state.nodes = state.nodes.filter((n) => n.kind !== 'rds-standby');
    const violation = validateTierDesign(state, TARGET).violations.find((v) => v.code === 'rds-no-standby');
    expect(violation).toBeDefined();
    expect(violation!.message).toMatch(/a read replica is not a failover target/);
  });

  it('rejects two writers', () => {
    const state = referenceDesign();
    state.nodes.push({ id: 'db-c', kind: 'rds-primary', az: 'eu-west-1b', placement: 'private', securityGroupId: 'sg-db' });
    expect(codes(state)).toContain('rds-multiple-primaries');
  });

  it('requires a read replica only when the target asks for one', () => {
    const target = tierTargetSchema.parse({
      azs: ['eu-west-1a', 'eu-west-1b'],
      tiers: { alb: {}, app: {}, data: { requireReplica: true } },
    });
    expect(codes(referenceDesign(), target)).toContain('rds-no-replica');

    const withReplica = referenceDesign();
    withReplica.nodes.push({ id: 'ro', kind: 'rds-replica', az: 'eu-west-1b', placement: 'private', securityGroupId: 'sg-db' });
    expect(codes(withReplica, target)).not.toContain('rds-no-replica');
  });

  it('warns when a read replica shares a zone with its primary', () => {
    const state = referenceDesign();
    state.nodes.push({ id: 'ro', kind: 'rds-replica', az: 'eu-west-1a', placement: 'private', securityGroupId: 'sg-db' });
    const violation = validateTierDesign(state, TARGET).violations.find((v) => v.code === 'replica-same-az');
    expect(violation?.severity).toBe('warning');
  });

  it('catches a database in a public subnet', () => {
    const state = referenceDesign();
    state.nodes = state.nodes.map((n) => (n.kind === 'rds-primary' ? { ...n, placement: 'public' as const } : n));
    const violation = validateTierDesign(state, TARGET).violations.find((v) => v.code === 'data-wrong-placement');
    expect(violation?.message).toMatch(/no business being reachable/);
  });

  it('catches a load balancer hidden in a private subnet', () => {
    const state = referenceDesign();
    state.nodes = state.nodes.map((n) => (n.kind === 'alb' ? { ...n, placement: 'private' as const } : n));
    expect(codes(state)).toContain('alb-wrong-placement');
  });

  it('catches a node with no security group', () => {
    const state = referenceDesign();
    state.nodes[2]!.securityGroupId = null;
    expect(codes(state)).toContain('node-no-security-group');
  });

  it('catches an open CIDR behind the load balancer', () => {
    const state = referenceDesign();
    state.securityGroups[1]!.ingress = [{ source: { type: 'cidr', value: '0.0.0.0/0' }, port: 8080 }];
    const found = codes(state);
    expect(found).toContain('open-ingress-behind-alb');
    expect(found).toContain('app-not-chained');
  });

  it('warns when a tier authorises a range instead of naming a group', () => {
    const state = referenceDesign();
    state.securityGroups[2]!.ingress = [
      { source: { type: 'sg', securityGroupId: 'sg-app' }, port: 5432 },
      { source: { type: 'cidr', value: '10.0.10.0/24' }, port: 5432 },
    ];
    const violation = validateTierDesign(state, TARGET).violations.find((v) => v.code === 'cidr-instead-of-reference');
    expect(violation?.severity).toBe('warning');
    expect(violation!.message).toMatch(/stops covering the tier the moment it gains a subnet/);
  });

  it('warns about extra open ports on the load balancer', () => {
    const state = referenceDesign();
    state.securityGroups[0]!.ingress.push({ source: { type: 'cidr', value: '0.0.0.0/0' }, port: 22 });
    const violation = validateTierDesign(state, TARGET).violations.find((v) => v.code === 'alb-extra-open-port');
    expect(violation?.severity).toBe('warning');
  });

  it('catches a broken chain into the app tier', () => {
    const state = referenceDesign();
    state.securityGroups[1]!.ingress = [];
    expect(codes(state)).toContain('app-not-chained');
  });

  it('catches a broken chain into the data tier', () => {
    const state = referenceDesign();
    state.securityGroups[2]!.ingress = [];
    expect(codes(state)).toContain('data-not-chained');
  });

  it('catches a chain on the wrong port', () => {
    const state = referenceDesign();
    state.securityGroups[2]!.ingress = [{ source: { type: 'sg', securityGroupId: 'sg-app' }, port: 3306 }];
    expect(codes(state)).toContain('data-not-chained');
  });

  it('catches the database being reachable straight from the load balancer', () => {
    const state = referenceDesign();
    state.securityGroups[2]!.ingress.push({ source: { type: 'sg', securityGroupId: 'sg-alb' }, port: 5432 });
    const violation = validateTierDesign(state, TARGET).violations.find((v) => v.code === 'data-reachable-from-alb');
    expect(violation!.message).toMatch(/skips the application tier entirely/);
  });

  it('does not flag a chain that points at a group that does not exist', () => {
    const state = referenceDesign();
    state.securityGroups[1]!.ingress = [{ source: { type: 'sg', securityGroupId: 'sg-ghost' }, port: 8080 }];
    expect(codes(state)).toContain('app-not-chained');
  });
});

describe('validateTierDesign — partial canvases', () => {
  it('flags an ALB-to-database rule even before an app tier exists', () => {
    const state: TierBuilderState = {
      nodes: [
        { id: 'alb-a', kind: 'alb', az: 'eu-west-1a', placement: 'public', securityGroupId: 'sg-alb' },
        { id: 'db-a', kind: 'rds-primary', az: 'eu-west-1a', placement: 'private', securityGroupId: 'sg-db' },
      ],
      securityGroups: [
        { id: 'sg-alb', name: 'sg-alb', ingress: [{ source: { type: 'cidr', value: '0.0.0.0/0' }, port: 443 }] },
        { id: 'sg-db', name: 'sg-db', ingress: [{ source: { type: 'sg', securityGroupId: 'sg-alb' }, port: 5432 }] },
      ],
    };
    // The rule is wrong the moment it exists, not only once the design is finished.
    expect(codes(state)).toContain('data-reachable-from-alb');
  });

  it('does not invent chain errors for tiers that have not been placed yet', () => {
    const state: TierBuilderState = {
      nodes: [{ id: 'alb-a', kind: 'alb', az: 'eu-west-1a', placement: 'public', securityGroupId: 'sg-alb' }],
      securityGroups: [
        { id: 'sg-alb', name: 'sg-alb', ingress: [{ source: { type: 'cidr', value: '0.0.0.0/0' }, port: 443 }] },
      ],
    };
    const found = codes(state);
    expect(found).not.toContain('app-not-chained');
    expect(found).not.toContain('data-not-chained');
    expect(found).toContain('app-missing');
  });
});
