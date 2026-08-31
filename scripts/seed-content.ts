/**
 * Pushes the content mirrors to Supabase (PRD §9, §15). Idempotent — safe to
 * run on every deploy.
 *
 * The mirrors exist so attempts can foreign-key to items and so queries can
 * aggregate. They carry NO answer keys: stems, options, `why` text and
 * `constraint_flip` all stay in /content and are only ever read server-side.
 */
import {
  contentHash,
  getAuthoredModuleSlugs,
  getChallenges,
  getCurriculumModules,
  getItemsForModule,
  getModuleMeta,
  maxPointsFor,
} from '../lib/content/loader';
import { getAdminSupabase } from '../lib/supabase/admin';

async function main() {
  const supabase = getAdminSupabase();
  const authored = getAuthoredModuleSlugs();

  const moduleRows = getCurriculumModules().map((module) => {
    // Forge is authored but has no module folder — its content lives in
    // content/forge and is mirrored into forge_challenges below.
    const meta = authored.includes(module.slug) ? getModuleMeta(module.slug) : null;
    return {
      slug: module.slug,
      number: module.number,
      title: module.title,
      estimated_minutes: meta?.estimatedMinutes ?? null,
      domains: meta?.domains ?? [],
    };
  });

  const { error: moduleError } = await supabase.from('modules').upsert(moduleRows, { onConflict: 'slug' });
  if (moduleError) throw new Error(`modules upsert failed: ${moduleError.message}`);
  console.log(`  modules   ${moduleRows.length} upserted`);

  const itemRows = authored.flatMap((slug) =>
    getItemsForModule(slug).map((item) => ({
      id: item.id,
      module_slug: item.module,
      domain: item.domain,
      type: item.type,
      difficulty: item.difficulty,
      concepts: item.concepts,
      content_hash: contentHash(item),
    })),
  );

  if (itemRows.length > 0) {
    const { error: itemError } = await supabase.from('items').upsert(itemRows, { onConflict: 'id' });
    if (itemError) throw new Error(`items upsert failed: ${itemError.message}`);
  }
  console.log(`  items     ${itemRows.length} upserted`);

  // Like items, this mirror carries no answer key: a title, a domain and the
  // points on offer, which is everything forge_runs needs to foreign-key to
  // and everything a leaderboard query needs to label a row.
  const challengeRows = getChallenges().map((challenge) => ({
    id: challenge.id,
    title: challenge.title,
    domain: challenge.domain,
    difficulty: challenge.difficulty,
    time_limit_s: challenge.timeLimitSeconds,
    max_points: maxPointsFor(challenge),
  }));

  if (challengeRows.length > 0) {
    const { error: forgeError } = await supabase
      .from('forge_challenges')
      .upsert(challengeRows, { onConflict: 'id' });
    if (forgeError) throw new Error(`forge_challenges upsert failed: ${forgeError.message}`);
  }
  console.log(`  forge     ${challengeRows.length} challenges upserted\n\n  seed complete.`);
}

main().catch((error) => {
  console.error(`\nseed-content failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
