import { describe, expect, it } from 'vitest';
import type { SearchEntry } from '@/lib/content/loader';
import { isSubsequence, scoreEntry, search } from '@/lib/search';

const entries: SearchEntry[] = [
  { id: 'm1', kind: 'module', title: 'Networking, Part 1', subtitle: 'Module 03', href: '/learn/networking-1', keywords: ['networking-1', 'vpc subnets routing'] },
  { id: 'l1', kind: 'lesson', title: 'VPC anatomy and quotas', subtitle: 'Networking, Part 1', href: '/learn/networking-1/vpc-anatomy', keywords: ['vpc', 'secondary-cidr'] },
  { id: 'l2', kind: 'lesson', title: 'Security groups and network ACLs', subtitle: 'Networking, Part 1', href: '/learn/networking-1/security-groups-and-nacls', keywords: ['nacl', 'security-group'] },
  { id: 'c1', kind: 'concept', title: 'NAT gateway', subtitle: 'Managed source NAT', href: '/learn/networking-1/route-tables-and-gateways', keywords: ['nat-gateway'] },
  { id: 'a1', kind: 'action', title: 'Review queue', subtitle: 'What is due today', href: '/review', keywords: ['spaced', 'repetition', 'due'] },
];

describe('isSubsequence', () => {
  it.each([
    ['vpca', 'vpc anatomy and quotas', true],
    ['nacl', 'security groups and network acls', true],
    ['zzz', 'anything', false],
    ['', 'anything', true],
  ])('%s in %s → %s', (needle, haystack, expected) => {
    expect(isSubsequence(needle, haystack)).toBe(expected);
  });
});

describe('scoreEntry', () => {
  it('ranks a title prefix above a keyword hit', () => {
    const prefix = scoreEntry(entries[1]!, 'vpc anatomy')!;
    const keyword = scoreEntry(entries[0]!, 'vpc')!;
    expect(prefix).toBeGreaterThan(keyword);
  });

  it('returns null when nothing matches', () => {
    expect(scoreEntry(entries[0]!, 'kubernetes')).toBeNull();
  });

  it('returns a kind weight for an empty query', () => {
    expect(scoreEntry(entries[4]!, '')).toBeGreaterThan(0);
    expect(scoreEntry(entries[4]!, '   ')).toBeGreaterThan(0);
  });

  it('is not confused by regex characters in the query', () => {
    expect(() => scoreEntry(entries[0]!, 'net(work')).not.toThrow();
    expect(scoreEntry(entries[0]!, 'net(work')).toBeNull();
  });
});

describe('search', () => {
  it('finds a lesson by subsequence, the way people type into a palette', () => {
    expect(search(entries, 'vpcanat')[0]!.id).toBe('l1');
  });

  it('finds a concept by its tag', () => {
    expect(search(entries, 'nat-gateway')[0]!.id).toBe('c1');
  });

  it('finds a lesson through a keyword that is not in the title', () => {
    expect(search(entries, 'secondary-cidr').map((e) => e.id)).toContain('l1');
  });

  it('returns everything for an empty query, actions first', () => {
    const results = search(entries, '');
    expect(results).toHaveLength(entries.length);
    expect(results[0]!.kind).toBe('action');
  });

  it('returns nothing when there is no match', () => {
    expect(search(entries, 'terraform')).toEqual([]);
  });

  it('respects the limit', () => {
    expect(search(entries, '', 2)).toHaveLength(2);
  });

  it('is deterministic for equal scores', () => {
    expect(search(entries, 'network').map((e) => e.id)).toEqual(search(entries, 'network').map((e) => e.id));
  });
});

describe('search — precision', () => {
  it('does not match unrelated entries through a loose subsequence', () => {
    // "terraform" is a subsequence of several long blurbs. Matching it would
    // be worse than returning nothing.
    expect(search(entries, 'terraform')).toEqual([]);
    expect(search(entries, 'kubernetes')).toEqual([]);
  });

  it('still matches a genuine title subsequence', () => {
    expect(search(entries, 'secgrp').map((e) => e.id)).toContain('l2');
    expect(search(entries, 'natgw').map((e) => e.id)).toContain('c1');
  });
});
