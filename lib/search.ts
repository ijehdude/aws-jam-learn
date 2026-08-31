/**
 * Ranking for the command palette (§F9). Pure — no I/O, no React.
 *
 * Subsequence matching, not substring: "vpcanat" finds "VPC anatomy and
 * quotas", which is how people actually type into a palette.
 */
import type { SearchEntry, SearchKind } from '@/lib/content/loader';

const KIND_WEIGHT: Record<SearchKind, number> = {
  action: 6,
  module: 5,
  lesson: 4,
  concept: 3,
  lab: 2,
  checkpoint: 2,
  service: 3,
};

export interface ScoredEntry {
  entry: SearchEntry;
  score: number;
}

/**
 * Scores one candidate. Returns null when the query does not match at all.
 *  - an exact prefix on the title is worth the most
 *  - a word-boundary hit next
 *  - a plain substring in the title, subtitle or keywords next
 *  - a subsequence of the title last
 */
export function scoreEntry(entry: SearchEntry, query: string): number | null {
  const q = query.trim().toLowerCase();
  if (q.length === 0) return KIND_WEIGHT[entry.kind];

  const title = entry.title.toLowerCase();
  const haystack = [title, entry.subtitle, ...entry.keywords].join(' ').toLowerCase();

  let score: number | null = null;

  if (title.startsWith(q)) score = 100;
  else if (new RegExp(`\\b${escapeRegExp(q)}`).test(title)) score = 80;
  else if (title.includes(q)) score = 60;
  else if (haystack.includes(q)) score = 40;
  // Subsequence matching is deliberately limited to the title. Applied to the
  // whole haystack it matches almost anything — "terraform" found six results
  // scattered across unrelated blurbs — which is worse than no result at all.
  else if (isSubsequence(q, title)) score = 25;

  if (score === null) return null;

  // Shorter titles win ties — they are usually the more specific target.
  return score + KIND_WEIGHT[entry.kind] - Math.min(9, title.length / 12);
}

export function search(entries: readonly SearchEntry[], query: string, limit = 12): SearchEntry[] {
  const scored: ScoredEntry[] = [];
  for (const entry of entries) {
    const score = scoreEntry(entry, query);
    if (score !== null) scored.push({ entry, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
    .slice(0, limit)
    .map((s) => s.entry);
}

export function isSubsequence(needle: string, haystack: string): boolean {
  if (needle.length === 0) return true;
  let i = 0;
  for (const char of haystack) {
    if (char === needle[i]) i += 1;
    if (i === needle.length) return true;
  }
  return false;
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
