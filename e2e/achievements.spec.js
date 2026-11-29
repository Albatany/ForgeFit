import { test, expect } from '@playwright/test';
import { createProfile, noHorizontalOverflow } from './helpers.js';

test('sample history unlocks achievements once, with a celebration and a list', async ({ page }) => {
  await createProfile(page, 'Achiever');
  await page.getByRole('button', { name: /add sample data/i }).first().click();
  await page.locator('#modal').getByRole('button', { name: /add sample data/i }).click();
  const dialog = page.locator('#modal');
  await expect(dialog.getByRole('heading', { name: /new achievement/i })).toBeVisible();
  await expect(dialog).toContainText('First rep');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await page.goto('/#achievements');
  await expect(page.locator('#content h1')).toHaveText('Achievements');
  await expect(page.locator('.ach').first()).toBeVisible();
  const before = await page.locator('.ach-summary .meta').textContent();
  await page.reload();
  await expect(page.locator('#toast')).not.toContainText(/from your history/);
  await page.goto('/#achievements');
  await expect(page.locator('.ach-summary .meta')).toHaveText(before);
  expect(await noHorizontalOverflow(page)).toBe(true);
});
