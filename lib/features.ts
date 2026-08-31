/**
 * Feature flags (§12, §14). Server-side only by design: none of these are
 * NEXT_PUBLIC, so a flag cannot be flipped from a browser and the server
 * component that reads one passes the resolved boolean down as a prop.
 */
function flag(name: string): boolean {
  return (process.env[name] ?? '').trim().toLowerCase() === 'true';
}

/** The anonymous Forge leaderboard. Off unless explicitly enabled. */
export function isLeaderboardEnabled(): boolean {
  return flag('FEATURE_LEADERBOARD');
}
