import { expect, test } from '@playwright/test';

test('a visitor can play the demo without an account', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Build your dream world by studying.');
  await page.locator('#demo').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Start a sample session' }).click();
  await page.getByRole('button', { name: 'Puffy Armchair' }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Put it in the room' }).click();
  await expect(page.getByText('Every session leaves something behind.')).toBeVisible();
});

test('a guest can set up, place a first decoration, and keep a running timer through a refresh', async ({ page }) => {
  const crashes: string[] = [];
  page.on('pageerror', (e) => crashes.push(e.message));
  await page.goto('/onboarding');
  await page.getByRole('button', { name: /get started/i }).click();
  await page.getByLabel('Display name').fill('Tester');
  await page.getByLabel('Display name').press('Enter');
  await page.getByRole('radio', { name: /Gentle/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: /that’s me/i }).click();
  await page.getByRole('button', { name: /choose mochi/i }).click();
  await page.getByRole('radio', { name: '18 or older' }).click();
  await page.getByRole('button', { name: /reveal my land/i }).click();
  await page.getByRole('button', { name: /skip to decorating/i }).click({ timeout: 20_000 });
  await page.getByRole('button', { name: /flower bed/i }).click();
  await expect(page).toHaveURL(/\/app$/);
  // the address alone isn't proof: the land has to be there, not the error screen
  await expect(page.getByRole('heading', { level: 1, name: 'My Land' })).toBeVisible();
  expect(crashes).toEqual([]);

  // notifications: reachable from home, read when opened, and gone once deleted
  await page.getByRole('link', { name: /Notifications, \d+ unread/ }).click();
  await expect(page).toHaveTitle('Notifications · StudyLand');
  await page.getByRole('link', { name: 'Open: Welcome to your land!' }).click();
  await page.goto('/app/notifications');
  await expect(page.getByText('Welcome to your land!')).toBeVisible();
  await page.getByRole('button', { name: 'Clear read' }).click();
  await expect(page.getByText('Welcome to your land!')).toBeHidden();

  await page.goto('/app/focus');
  await expect(page.getByRole('timer').first()).toContainText('15');
  await page.getByRole('button', { name: 'Start focus' }).click();
  await expect(page.getByRole('button', { name: /pause/i }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /pause/i }).first()).toBeVisible();
});
