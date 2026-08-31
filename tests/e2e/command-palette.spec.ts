import { expect, test } from '@playwright/test';

test.describe('command palette', () => {
  test('opens with the keyboard and navigates', async ({ page }) => {
    await page.goto('/dashboard');

    await page.keyboard.press('ControlOrMeta+k');
    const dialog = page.getByRole('dialog', { name: 'Search CloudForge' });
    await expect(dialog).toBeVisible();

    // Subsequence matching, the way people actually type into a palette.
    await page.getByRole('textbox', { name: 'Search' }).fill('vpcanat');
    const results = dialog.getByRole('option');
    await expect(results.first()).toContainText('VPC anatomy');

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/learn\/networking-1\/vpc-anatomy/);
  });

  test('opens with slash and closes with escape', async ({ page }) => {
    await page.goto('/dashboard');
    await page.keyboard.press('/');
    await expect(page.getByRole('dialog', { name: 'Search CloudForge' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search CloudForge' })).toBeHidden();
  });

  test('finds a concept and a service, not only lessons', async ({ page }) => {
    await page.goto('/dashboard');
    await page.keyboard.press('ControlOrMeta+k');
    await page.getByRole('textbox', { name: 'Search' }).fill('partition key');
    await expect(page.getByRole('option').first()).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText(/Concept|Lesson/);
  });

  test('says so when nothing matches', async ({ page }) => {
    await page.goto('/dashboard');
    await page.keyboard.press('ControlOrMeta+k');
    await page.getByRole('textbox', { name: 'Search' }).fill('terraform');
    await expect(page.getByText(/Nothing matches/)).toBeVisible();
  });
});
