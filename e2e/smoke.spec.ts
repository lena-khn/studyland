import { expect, test } from '@playwright/test';

test('guest can onboard, start a timer that survives refresh, and open build mode', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('one study session at a time');
  await page.getByRole('link', { name: /start studying/i }).first().click();
  await page.getByPlaceholder('Display name').fill('Tester');
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel(/age group/i).selectOption('adult');
  await page.getByRole('button', { name: /reveal my land/i }).click();
  await page.getByRole('button', { name: /start building/i }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole('button', { name: /start focus/i }).first().click();
  await expect(page.getByRole('button', { name: /pause/i }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /pause/i }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Build' }).first().click();
  await expect(page.getByRole('toolbar', { name: /construction tools/i })).toBeVisible();
});
