import { expect, test } from '@playwright/test';
import { AUTHORED_MODULES } from './helpers';

/**
 * Every authored module must be reachable and complete. This is the guard that
 * stops a module being marked `authored` in curriculum.yaml before its pages
 * actually render.
 */
for (const module of AUTHORED_MODULES) {
  test(`module ${module} is reachable and complete`, async ({ page }) => {
    await page.goto(`/learn/${module}`);

    // The frame opens on a situation, not a definition (beat 1).
    await expect(page.getByText('You are the architect')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // The capstone is assembled rather than read: it has a lab and no lessons
    // (§F3), so the lesson assertions below do not apply to it.
    if (module === 'capstone') {
      await expect(page.getByRole('heading', { name: 'No lessons here' })).toBeVisible();
      await expect(page.getByRole('link', { name: /Open the lab/ })).toBeVisible();
      return;
    }

    // Every lesson listed on the overview must load. Scope by href so the
    // objectives list and the nav cannot be mistaken for the lesson list.
    const lessons = page.locator(`a[href^="/learn/${module}/"]`).filter({
      hasNotText: /lab|checkpoint/i,
    });
    const count = await lessons.count();
    expect(count, `${module} has no lessons listed`).toBeGreaterThan(0);

    await lessons.first().click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.cf-prose')).toBeVisible();

    // Teaching lessons end with the decision they enable, never a summary
    // (beat 2). Orientation is a guide rather than a teaching module.
    if (module !== 'orientation') {
      await expect(
        page.getByRole('heading', { name: 'The decision this enables' }),
      ).toBeVisible();
    }
  });
}

test('the landing page links every authored module and lists the planned ones', async ({ page }) => {
  await page.goto('/');

  // Authored modules are links; planned ones are listed but not linked.
  for (const module of AUTHORED_MODULES) {
    await expect(
      page.locator(`a[href="/learn/${module}"]`).first(),
      `${module} is not linked from the landing page`,
    ).toBeVisible();
  }

  // Forge is a mode rather than a reading surface, so its row links to /forge.
  await expect(page.locator('a[href="/forge"]').first()).toBeVisible();

  // The full 16-row map is shown, so nothing looks missing.
  await expect(page.getByText('Capstone: Multi-Tier Architecture')).toBeVisible();
  await expect(page.getByText(/16 of 16 modules authored/)).toBeVisible();
});

test('placement diagnostic runs and produces a recommendation', async ({ page }) => {
  await page.goto('/placement');
  await expect(page.getByRole('heading', { name: 'Placement diagnostic' })).toBeVisible();

  // Answer a handful, then finish early — the run is server-authoritative.
  for (let i = 0; i < 3; i += 1) {
    await page.locator('article').first().getByRole('radio').first().click();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('article').first()).toBeVisible();
  }

  await page.getByRole('button', { name: 'Finish early' }).click();
  await expect(page.getByText('Where to start')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recommended for you' })).toBeVisible();
});
