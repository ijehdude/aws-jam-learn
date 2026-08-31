import type { Page } from '@playwright/test';

export const MODULE = 'networking-1';

/** Every authored module, so a new one cannot ship untested. */
export const AUTHORED_MODULES = [
  'orientation',
  'fundamentals',
  'account-security',
  'networking-1',
  'compute',
  'storage',
  'databases',
  'monitoring-scaling',
  'automation',
  'containers',
  'networking-2',
  'serverless',
  'edge',
  'backup-recovery',
  'capstone',
];

/** Every Forge challenge, so a new one cannot ship untested either. */
export const CHALLENGES = [
  'a-cache-hit-rate-of-nine-percent',
  'eleven-terabytes-of-nothing',
  'four-hours-and-no-budget',
  'locked-out-of-the-bucket',
  'paying-for-idle',
  'the-boundary-that-was-not',
  'the-failover-that-did-not',
  'the-hot-partition',
  'the-key-that-walked',
  'the-nat-gateway-bill',
  'the-queue-that-ate-itself',
  'the-report-that-takes-forty-minutes',
];

export const ROUTES = [
  '/',
  '/dashboard',
  '/placement',
  `/learn/${MODULE}`,
  `/learn/${MODULE}/ip-addressing`,
  `/learn/${MODULE}/security-groups-and-nacls`,
  `/learn/${MODULE}/lab`,
  `/learn/${MODULE}/checkpoint`,
  '/learn/account-security/policy-evaluation',
  '/learn/compute/purchase-options',
  '/learn/databases/dynamodb-key-design',
  '/learn/monitoring-scaling/lab',
  '/drill',
  '/review',
  '/forge',
  '/forge/locked-out-of-the-bucket',
  '/reference',
  '/reference/amazon-vpc',
  '/learn/capstone',
  '/learn/capstone/lab',
  '/settings',
  '/login',
];

export const PHONE = { width: 390, height: 844 };
export const SMALL_PHONE = { width: 320, height: 568 };

/** Supabase-dependent journeys are skipped when no project is attached. */
export function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** True when any element pushes the document wider than the viewport. */
export async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const doc = document.documentElement;
    return doc.scrollWidth > doc.clientWidth + 1;
  });
}

/** Elements that overflow the viewport horizontally, for a useful failure message. */
export async function overflowingElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const offenders: string[] = [];
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0) continue;
      if (rect.right > width + 1 || rect.left < -1) {
        const styles = getComputedStyle(el);
        // A scroll container is allowed to be wider than its box.
        const parent = el.parentElement;
        const parentScrolls =
          parent && ['auto', 'scroll'].includes(getComputedStyle(parent).overflowX);
        if (parentScrolls || ['auto', 'scroll'].includes(styles.overflowX)) continue;
        offenders.push(`${el.tagName.toLowerCase()}.${(el.className || '').toString().slice(0, 40)}`);
      }
    }
    return offenders.slice(0, 8);
  });
}

/** Scoped to the question card — the page chrome has radios of its own. */
export async function answerFirstOption(page: Page): Promise<void> {
  await page.locator('article').first().getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Submit answer' }).click();
}
