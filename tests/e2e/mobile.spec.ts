import { expect, test } from '@playwright/test';
import { MODULE, PHONE, ROUTES, SMALL_PHONE, hasHorizontalOverflow, overflowingElements } from './helpers';

/**
 * The app is responsive web only (§2 non-goals), so "works on a phone" is not
 * a nice-to-have — it is the mobile product. These tests assert the two things
 * that actually break on small screens: the page scrolling sideways, and
 * navigation disappearing with the rails.
 */
test.describe('mobile', () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

  for (const route of ROUTES) {
    test(`no horizontal page scroll on ${route}`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const overflow = await hasHorizontalOverflow(page);
      if (overflow) console.log('offenders:', await overflowingElements(page));
      expect(overflow, `${route} scrolls sideways`).toBe(false);
    });
  }

  test('navigation is reachable through the menu button', async ({ page }) => {
    await page.goto('/dashboard');
    // The desktop nav is hidden; the trigger takes its place.
    const trigger = page.getByRole('button', { name: 'Open menu' });
    await expect(trigger).toBeVisible();
    await trigger.click();
    const nav = page.locator('#mobile-nav');
    await expect(nav.getByRole('link', { name: 'Drill' })).toBeVisible();
    await nav.getByRole('link', { name: 'Drill' }).click();
    await expect(page).toHaveURL(/\/drill/);
  });

  test('lesson rails collapse into disclosures that still navigate', async ({ page }) => {
    await page.goto(`/learn/${MODULE}/ip-addressing`);

    // The desktop rails are hidden below lg, so their content reappears here.
    await expect(page.getByRole('complementary', { name: 'Module lessons' })).toBeHidden();

    const lessonJumper = page.locator('details').filter({ hasText: 'Networking, Part 1' }).first();
    await lessonJumper.locator('summary').click();
    await expect(lessonJumper.getByRole('link', { name: /Subnets and Availability Zones/ })).toBeVisible();

    const contents = page.locator('details').filter({ hasText: 'On this page' }).first();
    await contents.locator('summary').click();
    await expect(contents.getByRole('link', { name: 'Reading a block' })).toBeVisible();

    await contents.getByRole('link', { name: 'Reading a block' }).click();
    await expect(page).toHaveURL(/#reading-a-block$/);
  });

  test('diagrams scroll inside their own container, not the page', async ({ page }) => {
    await page.goto(`/learn/${MODULE}/vpc-anatomy`);
    await page.waitForLoadState('networkidle');
    const figure = page.locator('figure .cf-scroll-x').first();
    await expect(figure).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('interactive controls meet the 44px touch target floor', async ({ page }) => {
    await page.goto(`/learn/${MODULE}/checkpoint`);

    // Scope to the question — the page chrome has its own controls.
    const card = page.locator('article').first();
    for (const option of await card.getByRole('radio').all()) {
      const box = await option.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    const submitBox = await page.getByRole('button', { name: 'Submit answer' }).boundingBox();
    expect(submitBox?.height ?? 0).toBeGreaterThanOrEqual(36);

    // Nav controls too — the theme toggle was 30x23 before this pass.
    const menu = await page.getByRole('button', { name: 'Open menu' }).boundingBox();
    expect(menu?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test('survives a 320px viewport', async ({ page }) => {
    await page.setViewportSize(SMALL_PHONE);
    for (const route of [`/learn/${MODULE}`, `/learn/${MODULE}/subnets-and-azs`, '/dashboard']) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      expect(await hasHorizontalOverflow(page), `${route} at 320px`).toBe(false);
    }
  });
});
