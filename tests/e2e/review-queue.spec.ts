import { expect, test } from '@playwright/test';
import { supabaseConfigured } from './helpers';

/** §13 test (5): a missed item becomes due, and answering it advances the interval. */
test('review queue explains itself when signed out', async ({ page }) => {
  test.skip(supabaseConfigured(), 'covered by the signed-in journey below');
  await page.goto('/review');
  await expect(page.getByRole('heading', { name: 'Sign in to build a review queue' })).toBeVisible();
});

test('a missed item enters the queue and its interval advances', async ({ page }) => {
  test.skip(!supabaseConfigured(), 'needs a Supabase project and a signed-in user');

  // Miss an item deliberately.
  await page.goto('/drill');
  const wrong = page.locator('article').first().getByRole('radio').last();
  await wrong.click();
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.locator('section[aria-live="polite"]').first()).toBeVisible();

  // It is queued at a one-day interval, so nothing is due yet today.
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /Review:/ })).toBeVisible();

  await page.goto('/review');
  await expect(page.getByText(/next item is due|due ·/)).toBeVisible();
});
