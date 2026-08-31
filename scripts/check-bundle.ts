/**
 * Post-build safety net (PRD §12, §13).
 *
 *  1. No answer key ever reaches a client chunk.
 *  2. No server-only env var name leaks into the client bundle.
 *
 * Both are grep-level checks on `.next/static` — crude on purpose, because the
 * failure they guard against is catastrophic and silent.
 */
import fs from 'node:fs';
import path from 'node:path';

const STATIC_DIR = path.join(process.cwd(), '.next', 'static');

const ANSWER_KEY_MARKERS = ['"correct":true', '"correct": true', 'constraint_flip', 'constraintFlip:"'];

const SERVER_ONLY_ENV = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'ANTHROPIC_API_KEY',
  'AI_MODEL_PRIMARY',
  'AI_MODEL_CHEAP',
  'AI_DAILY_TOKEN_BUDGET',
];

if (!fs.existsSync(STATIC_DIR)) {
  console.error('\ncheck-bundle: .next/static not found — run `next build` first.\n');
  process.exit(1);
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(js|mjs|json|txt)$/.test(entry.name) ? [full] : [];
  });
}

const files = walk(STATIC_DIR);
const failures: string[] = [];

for (const file of files) {
  const contents = fs.readFileSync(file, 'utf8');
  const relative = path.relative(process.cwd(), file);

  for (const marker of ANSWER_KEY_MARKERS) {
    if (contents.includes(marker)) {
      failures.push(`answer key marker ${JSON.stringify(marker)} found in ${relative}`);
    }
  }

  for (const name of SERVER_ONLY_ENV) {
    if (contents.includes(name)) {
      failures.push(`server-only env var name "${name}" found in ${relative}`);
    }
  }
}

console.log(`\ncheck-bundle — scanned ${files.length} client chunk(s)`);

if (failures.length > 0) {
  console.error(`\n  ${failures.length} failure(s):\n`);
  for (const failure of failures) console.error(`    ${failure}`);
  console.error('\ncheck-bundle failed. Answer keys and server secrets must never ship to the client.\n');
  process.exit(1);
}

console.log('  no answer keys or server-only env names in any client chunk.\n');
