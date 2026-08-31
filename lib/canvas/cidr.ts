/**
 * Minimal IPv4 CIDR maths for the VPC Designer validator. Pure.
 * Deliberately IPv4-only — the Phase 1 canvas does not model IPv6.
 */

export interface Cidr {
  /** Network address as an unsigned 32-bit integer. */
  network: number;
  prefix: number;
}

export class CidrError extends Error {}

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/;

function maskOf(address: number, prefix: number): number {
  if (prefix === 0) return 0;
  return (address & (((0xffffffff << (32 - prefix)) >>> 0) >>> 0)) >>> 0;
}

export function parseCidr(input: string): Cidr {
  const match = IPV4_RE.exec(input.trim());
  if (!match) throw new CidrError(`"${input}" is not a valid IPv4 CIDR block`);
  const octets = [match[1], match[2], match[3], match[4]].map((o) => Number(o));
  const prefix = Number(match[5]);
  if (octets.some((o) => o > 255)) throw new CidrError(`"${input}" has an octet above 255`);
  if (prefix > 32) throw new CidrError(`"${input}" has a prefix longer than /32`);
  const raw = ((octets[0]! << 24) | (octets[1]! << 16) | (octets[2]! << 8) | octets[3]!) >>> 0;
  return { network: maskOf(raw, prefix), prefix };
}

export function tryParseCidr(input: string): Cidr | null {
  try {
    return parseCidr(input);
  } catch {
    return null;
  }
}

export function formatCidr(cidr: Cidr): string {
  const n = cidr.network;
  return `${(n >>> 24) & 255}.${(n >>> 16) & 255}.${(n >>> 8) & 255}.${n & 255}/${cidr.prefix}`;
}

export function addressCount(cidr: Cidr): number {
  return 2 ** (32 - cidr.prefix);
}

/** AWS reserves five addresses in every subnet. */
export const AWS_RESERVED_PER_SUBNET = 5;

export function usableAddresses(cidr: Cidr): number {
  return Math.max(0, addressCount(cidr) - AWS_RESERVED_PER_SUBNET);
}

/** True when `outer` fully contains `inner`. */
export function contains(outer: Cidr, inner: Cidr): boolean {
  if (inner.prefix < outer.prefix) return false;
  return maskOf(inner.network, outer.prefix) === outer.network;
}

export function overlaps(a: Cidr, b: Cidr): boolean {
  return contains(a, b) || contains(b, a);
}

export const MIN_VPC_PREFIX = 16;
export const MAX_VPC_PREFIX = 28;

export function isPrivateRange(cidr: Cidr): boolean {
  return ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16']
    .map(parseCidr)
    .some((r) => contains(r, cidr));
}
