import { expect, test } from '@playwright/test';
import { CHALLENGES, PHONE, hasHorizontalOverflow, overflowingElements } from './helpers';

test('every challenge is listed, grouped by domain', async ({ page }) => {
  await page.goto('/forge');
  await expect(page.getByRole('heading', { name: 'Forge Mode', level: 1 })).toBeVisible();

  for (const domain of ['Secure', 'Resilient', 'High-Performing', 'Cost-Optimized']) {
    await expect(page.getByRole('heading', { level: 2 }).filter({ hasText: domain })).toHaveCount(1);
  }

  const links = page.locator('a[href^="/forge/"]');
  await expect(links).toHaveCount(CHALLENGES.length);
});

test('a challenge page renders without disclosing anything', async ({ page }) => {
  await page.goto('/forge/locked-out-of-the-bucket');
  await expect(page.getByRole('heading', { name: 'Locked out of the bucket' })).toBeVisible();
  await expect(page.getByText('The situation')).toBeVisible();

  // AD1/§12 — no answer key, no hint text, no reference architecture reaches
  // the browser before the run is graded.
  const html = await page.content();
  expect(html).not.toContain('constraint_flip');
  expect(html).not.toContain('Cross-account access is evaluated twice');
  expect(html).not.toContain('Count the accounts involved');
  expect(html).not.toContain('three-grant pattern');
});

test('a full run: start, answer, hint, submit, debrief', async ({ page }) => {
  await page.goto('/forge/the-hot-partition');

  await page.getByRole('button', { name: 'Start the clock' }).click();
  await expect(page.getByRole('timer')).toBeVisible();

  const cards = page.locator('article');
  await expect(cards).toHaveCount(4);

  // Answer everything with the first option shown. Because options are
  // shuffled per task, this is not a way to score well — which is the point.
  for (let i = 0; i < 4; i += 1) {
    await cards.nth(i).getByRole('radio').first().click();
  }
  await expect(page.getByText('4 of 4 answered')).toBeVisible();

  // Buying a hint reveals text that was not in the page a moment ago.
  await cards.first().getByRole('button', { name: /^Hint 1$/ }).click();
  await expect(cards.first().getByText(/^Hint 1:/)).toBeVisible();

  await page.getByRole('button', { name: 'Submit for debrief' }).click();

  await expect(page.getByRole('heading', { name: 'Your architecture, next to the reference' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Decision by decision' })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();

  // The debrief is where the reasoning arrives, and not before.
  await expect(page.getByText('DynamoDB throughput is provisioned per table')).toBeVisible();
});

test('an untimed practice run has no clock and no time bonus', async ({ page }) => {
  await page.goto('/forge/eleven-terabytes-of-nothing');
  await page.getByRole('button', { name: 'Practise untimed' }).click();

  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(page.getByText('Untimed practice')).toBeVisible();

  await page.locator('article').first().getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Submit for debrief' }).click();

  await expect(page.getByText('Time bonus')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Decision by decision' })).toBeVisible();
});

test('unanswered decisions are counted, not dropped', async ({ page }) => {
  await page.goto('/forge/the-key-that-walked');
  await page.getByRole('button', { name: 'Start the clock' }).click();

  await expect(page.getByText('4 unanswered — they score zero.')).toBeVisible();
  await page.getByRole('button', { name: 'Submit for debrief' }).click();

  await expect(page.getByText('Decisions right')).toBeVisible();
  await expect(page.getByText('0 of 4')).toBeVisible();
  await expect(page.getByText('You did not answer this one.').first()).toBeVisible();
});

test('revealing the solution is offered as the last rung', async ({ page }) => {
  await page.goto('/forge/the-nat-gateway-bill');
  await page.getByRole('button', { name: 'Start the clock' }).click();

  // This task authors a single hint, so the ladder is hint 1 then the reveal.
  const card = page.locator('article').first();
  await card.getByRole('button', { name: /^Hint 1$/ }).click();
  await expect(card.getByText(/^Hint 1:/)).toBeVisible();

  await card.getByRole('button', { name: 'Reveal the answer' }).click();
  await expect(card.getByText(/^Solution:/)).toBeVisible();

  // Ladder spent — nothing more to buy.
  await expect(card.getByRole('button', { name: /Hint|Reveal/ })).toHaveCount(0);
});

test.describe('Forge on a phone', () => {
  test.use({ viewport: PHONE, isMobile: true });

  test('the index and a run fit the viewport', async ({ page }) => {
    await page.goto('/forge');
    expect(await overflowingElements(page)).toEqual([]);
    expect(await hasHorizontalOverflow(page)).toBe(false);

    await page.goto('/forge/locked-out-of-the-bucket');
    await page.getByRole('button', { name: 'Start the clock' }).click();
    // The artefact block is the widest thing in a run; it must scroll inside
    // its own container rather than push the page.
    expect(await overflowingElements(page)).toEqual([]);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });
});
