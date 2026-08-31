import { describe, expect, it } from 'vitest';
import {
  addressCount,
  contains,
  formatCidr,
  isPrivateRange,
  overlaps,
  parseCidr,
  tryParseCidr,
  usableAddresses,
  CidrError,
} from '@/lib/canvas/cidr';
import {
  emptyVpcDesign,
  validateVpcDesign,
  vpcTargetSchema,
  type VpcDesignState,
  type VpcTarget,
} from '@/lib/canvas/vpc-designer';

describe('cidr', () => {
  it('parses and normalises to the network address', () => {
    expect(formatCidr(parseCidr('10.0.4.37/24'))).toBe('10.0.4.0/24');
    expect(formatCidr(parseCidr('0.0.0.0/0'))).toBe('0.0.0.0/0');
  });

  it('rejects malformed input', () => {
    for (const bad of ['10.0.0.0', '10.0.0.0/33', '999.0.0.0/8', 'nonsense']) {
      expect(() => parseCidr(bad)).toThrow(CidrError);
      expect(tryParseCidr(bad)).toBeNull();
    }
  });

  it('counts addresses, minus the five AWS reserves', () => {
    expect(addressCount(parseCidr('10.0.0.0/24'))).toBe(256);
    expect(usableAddresses(parseCidr('10.0.0.0/24'))).toBe(251);
    expect(usableAddresses(parseCidr('10.0.0.0/26'))).toBe(59);
    expect(usableAddresses(parseCidr('10.0.0.0/28'))).toBe(11);
    expect(usableAddresses(parseCidr('10.0.0.0/32'))).toBe(0);
  });

  it('detects containment and overlap', () => {
    const vpc = parseCidr('10.12.0.0/16');
    expect(contains(vpc, parseCidr('10.12.10.0/24'))).toBe(true);
    expect(contains(vpc, parseCidr('10.13.0.0/24'))).toBe(false);
    expect(contains(parseCidr('10.12.10.0/24'), vpc)).toBe(false);
    expect(overlaps(parseCidr('10.0.0.0/16'), parseCidr('10.0.1.0/24'))).toBe(true);
    expect(overlaps(parseCidr('10.0.0.0/24'), parseCidr('10.0.1.0/24'))).toBe(false);
  });

  it('knows the RFC 1918 ranges', () => {
    expect(isPrivateRange(parseCidr('10.12.0.0/16'))).toBe(true);
    expect(isPrivateRange(parseCidr('172.16.0.0/16'))).toBe(true);
    expect(isPrivateRange(parseCidr('192.168.1.0/24'))).toBe(true);
    expect(isPrivateRange(parseCidr('54.239.0.0/16'))).toBe(false);
  });
});

const TARGET: VpcTarget = vpcTargetSchema.parse({
  vpcCidr: '10.12.0.0/16',
  azs: ['eu-west-1a', 'eu-west-1b'],
  natPerAz: true,
  tiers: {
    public: { subnetsPerAz: 1, egress: 'igw', minUsableAddresses: 27 },
    app: { subnetsPerAz: 1, egress: 'nat', zoneLocalNat: true, minUsableAddresses: 59 },
    data: { subnetsPerAz: 1, egress: 'none', minUsableAddresses: 27 },
  },
});

/** The reference architecture from the lesson and the lab takeaway. */
function referenceDesign(): VpcDesignState {
  return {
    vpcCidr: '10.12.0.0/16',
    subnets: [
      { id: 'pub-a', name: 'Public · a', cidr: '10.12.0.0/24', az: 'eu-west-1a', tier: 'public', routeTableId: 'rtb-pub' },
      { id: 'pub-b', name: 'Public · b', cidr: '10.12.1.0/24', az: 'eu-west-1b', tier: 'public', routeTableId: 'rtb-pub' },
      { id: 'app-a', name: 'App · a', cidr: '10.12.10.0/24', az: 'eu-west-1a', tier: 'app', routeTableId: 'rtb-app-a' },
      { id: 'app-b', name: 'App · b', cidr: '10.12.11.0/24', az: 'eu-west-1b', tier: 'app', routeTableId: 'rtb-app-b' },
      { id: 'data-a', name: 'Data · a', cidr: '10.12.20.0/24', az: 'eu-west-1a', tier: 'data', routeTableId: 'rtb-data' },
      { id: 'data-b', name: 'Data · b', cidr: '10.12.21.0/24', az: 'eu-west-1b', tier: 'data', routeTableId: 'rtb-data' },
    ],
    routeTables: [
      { id: 'rtb-pub', name: 'public', routes: [{ destination: '10.12.0.0/16', target: 'local' }, { destination: '0.0.0.0/0', target: 'igw-1' }] },
      { id: 'rtb-app-a', name: 'app a', routes: [{ destination: '0.0.0.0/0', target: 'nat-a' }] },
      { id: 'rtb-app-b', name: 'app b', routes: [{ destination: '0.0.0.0/0', target: 'nat-b' }] },
      { id: 'rtb-data', name: 'data', routes: [{ destination: '10.12.0.0/16', target: 'local' }] },
    ],
    gateways: [
      { id: 'igw-1', type: 'igw', subnetId: null },
      { id: 'nat-a', type: 'nat', subnetId: 'pub-a' },
      { id: 'nat-b', type: 'nat', subnetId: 'pub-b' },
    ],
  };
}

const codes = (state: VpcDesignState) =>
  validateVpcDesign(state, TARGET).violations.map((v) => v.code);

describe('validateVpcDesign', () => {
  it('passes the reference architecture with no violations at all', () => {
    const result = validateVpcDesign(referenceDesign(), TARGET);
    expect(result.violations).toEqual([]);
    expect(result.passed).toBe(true);
  });

  it('rejects an empty design with a missing tier in every zone', () => {
    const result = validateVpcDesign(emptyVpcDesign('10.12.0.0/16'), TARGET);
    expect(result.passed).toBe(false);
    expect(result.violations.filter((v) => v.code === 'tier-missing-in-az')).toHaveLength(6);
    expect(codes(emptyVpcDesign('10.12.0.0/16'))).toContain('igw-missing');
  });

  it('catches overlapping subnets', () => {
    const state = referenceDesign();
    state.subnets[2]!.cidr = '10.12.0.0/25';
    expect(codes(state)).toContain('subnet-overlap');
  });

  it('catches a subnet carved outside the VPC block', () => {
    const state = referenceDesign();
    state.subnets[2]!.cidr = '10.99.0.0/24';
    expect(codes(state)).toContain('subnet-outside-vpc');
  });

  it('catches an invalid CIDR without crashing', () => {
    const state = referenceDesign();
    state.subnets[0]!.cidr = 'not-a-cidr';
    expect(codes(state)).toContain('subnet-cidr-invalid');
    state.vpcCidr = 'also-not-a-cidr';
    expect(codes(state)).toContain('vpc-cidr-invalid');
  });

  it('catches a NAT gateway placed in a private subnet — the silent outage', () => {
    const state = referenceDesign();
    state.gateways[1]!.subnetId = 'app-a';
    const violations = validateVpcDesign(state, TARGET).violations;
    const nat = violations.find((v) => v.code === 'nat-in-private-subnet');
    expect(nat).toBeDefined();
    expect(nat!.message).toMatch(/report Available and quietly drop/);
  });

  it('catches an unplaced NAT gateway', () => {
    const state = referenceDesign();
    state.gateways[1]!.subnetId = null;
    expect(codes(state)).toContain('nat-unplaced');
  });

  it('catches a shared NAT gateway leaving a zone without one', () => {
    const state = referenceDesign();
    state.gateways = state.gateways.filter((g) => g.id !== 'nat-b');
    state.routeTables[2]!.routes = [{ destination: '0.0.0.0/0', target: 'nat-a' }];
    const found = codes(state);
    expect(found).toContain('nat-missing-in-az');
    expect(found).toContain('cross-az-nat');
  });

  it('catches a second internet gateway', () => {
    const state = referenceDesign();
    state.gateways.push({ id: 'igw-2', type: 'igw', subnetId: null });
    expect(codes(state)).toContain('igw-duplicate');
  });

  it('catches a subnet with no route table association', () => {
    const state = referenceDesign();
    state.subnets[3]!.routeTableId = null;
    expect(codes(state)).toContain('subnet-unassociated');
  });

  it('catches a private subnet routed straight to the internet gateway', () => {
    const state = referenceDesign();
    state.routeTables[1]!.routes = [{ destination: '0.0.0.0/0', target: 'igw-1' }];
    expect(codes(state)).toContain('private-routed-to-igw');
  });

  it('catches a public subnet routed to a NAT gateway', () => {
    const state = referenceDesign();
    state.routeTables[0]!.routes = [{ destination: '0.0.0.0/0', target: 'nat-a' }];
    expect(codes(state)).toContain('public-not-routed-to-igw');
  });

  it('catches a default route pointing at a gateway that does not exist', () => {
    const state = referenceDesign();
    state.routeTables[1]!.routes = [{ destination: '0.0.0.0/0', target: 'nat-ghost' }];
    expect(codes(state)).toContain('route-target-missing');
  });

  it('catches a missing default route on a tier that needs egress', () => {
    const state = referenceDesign();
    state.routeTables[1]!.routes = [];
    expect(codes(state)).toContain('missing-default-route');
  });

  it('catches egress the data tier should not have', () => {
    const state = referenceDesign();
    state.routeTables[3]!.routes.push({ destination: '0.0.0.0/0', target: 'nat-a' });
    const violation = validateVpcDesign(state, TARGET).violations.find((v) => v.code === 'unwanted-egress');
    expect(violation).toBeDefined();
    expect(violation!.message).toMatch(/standing capability/);
  });

  it('warns rather than fails on an undersized subnet', () => {
    const state = referenceDesign();
    state.subnets[2]!.cidr = '10.12.10.0/28';
    const result = validateVpcDesign(state, TARGET);
    const violation = result.violations.find((v) => v.code === 'subnet-too-small');
    expect(violation?.severity).toBe('warning');
    expect(result.passed).toBe(true);
  });

  it('warns on a VPC CIDR that does not match the exercise', () => {
    const state = referenceDesign();
    state.vpcCidr = '10.13.0.0/16';
    const result = validateVpcDesign(state, TARGET);
    expect(result.violations.some((v) => v.code === 'vpc-cidr-mismatch')).toBe(true);
  });
});
