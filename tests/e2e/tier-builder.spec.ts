import { expect, test } from '@playwright/test';

/**
 * §14 Phase 2: the Tier Builder canvas (modules 6 and 7).
 * Drives an empty canvas to the reference design the validator expects.
 */
test('Tier Builder validates a correct three-tier design', async ({ page }) => {
  await page.goto('/learn/databases/lab');

  // Step 1 → 2, answer the choice, → 3 (the build step).
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByRole('radio', { name: /Multi-AZ for the zone failure/ }).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByRole('button', { name: 'Validate the design' })).toBeVisible();

  // An empty canvas must fail with human-worded advice, not a rule name.
  await page.getByRole('button', { name: 'Validate the design' }).click();
  await expect(page.getByText(/There is no load balancer/)).toBeVisible();
  await expect(page.getByText(/There is no database/)).toBeVisible();

  for (const name of ['sg-alb', 'sg-app', 'sg-db']) {
    await page.getByLabel('New security group name').fill(name);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
  }

  const components: [string, string, string][] = [
    ['Application Load Balancer', 'eu-west-1a', 'public'],
    ['Application Load Balancer', 'eu-west-1b', 'public'],
    ['Auto Scaling group', 'eu-west-1a', 'private'],
    ['Auto Scaling group', 'eu-west-1b', 'private'],
    ['RDS primary', 'eu-west-1a', 'private'],
    ['RDS standby', 'eu-west-1b', 'private'],
  ];
  for (const [type, az, subnet] of components) {
    await page.getByLabel('Type', { exact: true }).selectOption({ label: type });
    await page.getByLabel('Zone', { exact: true }).selectOption(az);
    await page.getByLabel('Subnet', { exact: true }).selectOption(subnet);
    await page.getByRole('button', { name: 'Place component' }).click();
  }

  // Single-AZ database is caught before the groups are even attached.
  await page.getByRole('button', { name: 'Validate the design' }).click();
  await expect(page.getByText(/has no security group attached/).first()).toBeVisible();

  const groups = ['sg-alb', 'sg-alb', 'sg-app', 'sg-app', 'sg-db', 'sg-db'];
  for (let i = 0; i < groups.length; i += 1) {
    await page.getByLabel(/^Security group for /).nth(i).selectOption(groups[i]!);
  }

  // Un-chained tiers are a distinct, specific failure.
  await page.getByRole('button', { name: 'Validate the design' }).click();
  await expect(page.getByText(/Nothing lets the load balancer reach the application tier/)).toBeVisible();

  const chain: [string, string, string][] = [
    ['sg-alb', '0.0.0.0/0', '443'],
    ['sg-app', 'sg-alb', '8080'],
    ['sg-db', 'sg-app', '5432'],
  ];
  for (const [group, source, port] of chain) {
    const card = page.locator('li').filter({ hasText: new RegExp(`^${group}`) }).first();
    await card.getByLabel(`Source for ${group}`).selectOption(source);
    await card.getByLabel(`Port for ${group}`).fill(port);
    await card.getByRole('button', { name: 'Allow' }).click();
  }

  await page.getByRole('button', { name: 'Validate the design' }).click();
  await expect(page.getByText('This design holds up')).toBeVisible();
});

test('Tier Builder rejects a database reachable straight from the load balancer', async ({ page }) => {
  await page.goto('/learn/monitoring-scaling/lab');
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByRole('button', { name: 'Validate the design' })).toBeVisible();

  for (const name of ['sg-alb', 'sg-db']) {
    await page.getByLabel('New security group name').fill(name);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
  }
  // An ALB has to exist for the validator to know which group is the ALB's.
  await page.getByLabel('Type', { exact: true }).selectOption({ label: 'Application Load Balancer' });
  await page.getByLabel('Subnet', { exact: true }).selectOption('public');
  await page.getByRole('button', { name: 'Place component' }).click();

  await page.getByLabel('Type', { exact: true }).selectOption({ label: 'RDS primary' });
  await page.getByLabel('Subnet', { exact: true }).selectOption('private');
  await page.getByRole('button', { name: 'Place component' }).click();

  await page.getByLabel(/^Security group for /).nth(0).selectOption('sg-alb');
  await page.getByLabel(/^Security group for /).nth(1).selectOption('sg-db');

  const card = page.locator('li').filter({ hasText: /^sg-db/ }).first();
  await card.getByLabel('Source for sg-db').selectOption('sg-alb');
  await card.getByLabel('Port for sg-db').fill('5432');
  await card.getByRole('button', { name: 'Allow' }).click();

  await page.getByRole('button', { name: 'Validate the design' }).click();
  await expect(page.getByText(/skips the application tier entirely/)).toBeVisible();
});
