import { expect, test } from '@playwright/test';
import { PHONE, hasHorizontalOverflow, overflowingElements, supabaseConfigured } from './helpers';

test('the capstone has no lessons and says why', async ({ page }) => {
  await page.goto('/learn/capstone');
  await expect(page.getByRole('heading', { name: /Capstone/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No lessons here' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lessons', level: 2, exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Open the lab/ })).toBeVisible();
});

test('the capstone lab runs all three canvases', async ({ page }) => {
  await page.goto('/learn/capstone/lab');
  await expect(page.getByRole('heading', { name: 'The acquisition' })).toBeVisible();

  // Every step is listed; three of them are builds, one per canvas.
  const content = await page.content();
  for (const stage of ['Lay out the network', 'Place the application', 'Replace the nightly CSV']) {
    expect(content).toContain(stage);
  }
});

test('settings offers export and delete, and warns before deleting', async ({ page }) => {
  await page.goto('/settings');

  if (!supabaseConfigured()) {
    // Signed out: the page still renders and points at sign-in rather than
    // showing controls that cannot work.
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Sign in' })).toBeVisible();
    return;
  }

  await expect(page.getByRole('link', { name: 'Download JSON' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.locator('code', { hasText: 'delete my account' })).toBeVisible();

  // The confirm button stays disabled until the phrase matches exactly.
  const confirm = page.getByRole('button', { name: 'Delete permanently' });
  await expect(confirm).toBeDisabled();
  await page.getByRole('textbox').fill('delete');
  await expect(confirm).toBeDisabled();
});

test('the service reference is statically generated with structured data', async ({ page }) => {
  await page.goto('/reference/amazon-dynamodb');
  await expect(page.getByRole('heading', { name: 'Amazon DynamoDB', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Choose it when' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Look elsewhere when' })).toBeVisible();

  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  const parsed = JSON.parse(jsonLd ?? '{}');
  expect(parsed['@type']).toBe('TechArticle');
  expect(parsed.disambiguatingDescription).toContain('Not affiliated');
});

test.describe('the new routes on a phone', () => {
  test.use({ viewport: PHONE, isMobile: true });

  for (const route of ['/learn/capstone', '/learn/capstone/lab', '/settings', '/reference/amazon-s3']) {
    test(`${route} fits the viewport`, async ({ page }) => {
      await page.goto(route);
      expect(await overflowingElements(page)).toEqual([]);
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  }
});
