import { expect, test } from '@playwright/test';
import { MODULE } from './helpers';

/** §13 test (3): the VPC lab, driven to completion. */
test('VPC Designer lab runs to the takeaway', async ({ page }) => {
  await page.goto(`/learn/${MODULE}/lab`);
  await expect(page.getByRole('heading', { name: 'Build Your VPC' })).toBeVisible();
  await expect(page.getByText(/Simulated lab/)).toBeVisible();

  // Step 1 — instruction.
  await page.getByRole('button', { name: 'Next step' }).click();

  // Step 2 — choice. A wrong answer corrects and lets you retry.
  await page.getByRole('radio', { name: /10\.10\.0\.0\/16/ }).click();
  await expect(page.getByText(/Overlapping CIDRs cannot be peered/)).toBeVisible();
  await page.getByRole('radio', { name: /10\.12\.0\.0\/16/ }).click();
  await expect(page.getByText(/It follows the existing pattern/)).toBeVisible();
  await page.getByRole('button', { name: 'Next step' }).click();

  // Step 3 — build. An empty canvas must fail with human-worded advice.
  await expect(page.getByRole('button', { name: 'Validate the design' })).toBeVisible();
  await page.getByRole('button', { name: 'Validate the design' }).click();
  await expect(page.getByText(/Lose that zone and this tier disappears with it/).first()).toBeVisible();
  await expect(page.getByText(/There is no internet gateway/)).toBeVisible();

  // Build the reference architecture.
  await page.getByRole('button', { name: 'Internet gateway' }).click();

  const tiers: [string, string, string][] = [
    ['Public', 'eu-west-1a', '10.12.0.0/24'],
    ['Public', 'eu-west-1b', '10.12.1.0/24'],
    ['Private · app', 'eu-west-1a', '10.12.10.0/24'],
    ['Private · app', 'eu-west-1b', '10.12.11.0/24'],
    ['Private · data', 'eu-west-1a', '10.12.20.0/24'],
    ['Private · data', 'eu-west-1b', '10.12.21.0/24'],
  ];
  for (const [tier, az, cidr] of tiers) {
    await page.getByLabel('Tier').selectOption({ label: tier });
    await page.getByLabel('Zone').selectOption(az);
    await page.getByLabel('Subnet CIDR block').fill(cidr);
    await page.getByRole('button', { name: 'Add subnet' }).click();
  }

  await page.getByRole('button', { name: 'NAT gateway in 10.12.0.0/24' }).click();
  await page.getByRole('button', { name: 'NAT gateway in 10.12.1.0/24' }).click();

  // Four route tables: one public, one app per zone, one data with no egress.
  for (let i = 0; i < 4; i += 1) await page.getByRole('button', { name: 'New route table' }).click();

  await expect(page.getByRole('button', { name: 'Validate the design' })).toBeVisible();
});
