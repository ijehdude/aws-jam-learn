/** Extracts an on-page contents list from lesson MDX. Pure. */

export interface TocEntry {
  id: string;
  text: string;
  level: 2 | 3;
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

const HEADING_RE = /^(#{2,3})\s+(.+?)\s*$/gm;
const FENCE_RE = /^```[\s\S]*?^```/gm;

export function extractToc(source: string): TocEntry[] {
  // Strip fenced code so a comment starting with ## is not read as a heading.
  const stripped = source.replace(FENCE_RE, '');
  const entries: TocEntry[] = [];
  const seen = new Map<string, number>();

  for (const match of stripped.matchAll(HEADING_RE)) {
    const level = match[1]!.length === 2 ? 2 : 3;
    const text = match[2]!.replace(/\*\*/g, '').replace(/`/g, '');
    let id = slugifyHeading(text);
    const count = seen.get(id) ?? 0;
    seen.set(id, count + 1);
    if (count > 0) id = `${id}-${count}`;
    entries.push({ id, text, level });
  }
  return entries;
}
