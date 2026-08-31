import { expect, test } from '@playwright/test';
import { MODULE, supabaseConfigured } from './helpers';

/**
 * §13 test (2): read lesson → inline decision → checkpoint → mastery moves.
 * The mastery assertion needs an account; without one the journey is still
 * exercised end to end and the persistence half is skipped explicitly.
 */
test('lesson → inline decision → checkpoint', async ({ page }) => {
  await page.goto(`/learn/${MODULE}`);
  await expect(page.getByRole('heading', { name: 'Networking, Part 1' })).toBeVisible();
  // Beat 1 — the module opens on a situation, not a definition.
  await expect(page.getByText('You are the architect')).toBeVisible();

  await page.getByRole('link', { name: 'Addressing and CIDR' }).click();
  await expect(page.getByRole('heading', { name: 'Addressing and CIDR', level: 1 })).toBeVisible();

  // Every diagram carries a text alternative — not optional (§7).
  await expect(page.getByText('Text alternative').first()).toBeVisible();

  // The inline <Decision> drill reveals its reasoning immediately, unscored.
  const decision = page.locator('section', { hasText: 'Decide' }).first();
  await decision.getByRole('button', { name: /\/28 — 16 addresses/ }).click();
  await expect(decision.getByText('Not this time')).toBeVisible();
  await expect(decision.getByText(/A \/28 leaves 11 usable/)).toBeVisible();

  await page.goto(`/learn/${MODULE}/checkpoint`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('checkpoint');

  // Answer the first item and assert the three-block feedback contract (§F3).
  // Scope to the question card — the page chrome has radios of its own.
  const card = page.locator('article').first();
  await card.getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Submit answer' }).click();

  const feedback = page.locator('section[aria-live="polite"]').first();
  await expect(feedback).toBeVisible();
  await expect(feedback.getByText('Why this is right')).toBeVisible();
  await expect(feedback.getByText('Why the alternatives lose — and when they would win')).toBeVisible();
  await expect(feedback.getByText('When this wins:').first()).toBeVisible();

  // Feedback is below the question, never in a modal — the stem stays readable.
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('mastery moves after a checkpoint attempt', async ({ page }) => {
  test.skip(!supabaseConfigured(), 'needs a Supabase project and a signed-in user');

  await page.goto('/dashboard');
  const before = await page.getByRole('img', { name: /Overall readiness/ }).getAttribute('aria-label');

  await page.goto(`/learn/${MODULE}/checkpoint`);
  await page.locator('article').first().getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.locator('section[aria-live="polite"]').first()).toBeVisible();

  await page.goto('/dashboard');
  const after = await page.getByRole('img', { name: /Overall readiness/ }).getAttribute('aria-label');
  expect(after).not.toBe(before);
});
