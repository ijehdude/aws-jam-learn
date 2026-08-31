import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { PHONE, ROUTES } from './helpers';

/** §13: zero serious or critical violations on every route, in both themes. */
for (const route of ROUTES) {
  for (const theme of ['light', 'dark'] as const) {
    test(`a11y: ${route} (${theme})`, async ({ page }) => {
      await page.goto(route);
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      await page.waitForLoadState('networkidle');

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        blocking,
        blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`).join('\n'),
      ).toEqual([]);
    });
  }
}

test.describe('a11y on a phone', () => {
  test.use({ viewport: PHONE, isMobile: true });

  for (const route of ['/dashboard', '/learn/networking-1/security-groups-and-nacls', '/learn/networking-1/lab']) {
    test(`a11y: ${route} (mobile)`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(blocking.map((v) => v.id)).toEqual([]);
    });
  }
});
