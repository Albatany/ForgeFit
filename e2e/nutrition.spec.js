import { test, expect } from '@playwright/test';
import { noHorizontalOverflow } from './helpers.js';

test('profile with body data gets calorie targets, a cardio summary and recovery', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(/your name/i).fill('Nutri');
  await page.locator('#pf-sex').selectOption('female');
  await page.locator('#pf-year').fill('1995');
  await page.locator('#pf-height').fill('165');
  await page.locator('#pf-weight').fill('62');
  await page.getByRole('button', { name: /create my profile/i }).click();
  await expect(page.locator('#fuel-h')).toBeVisible();
  await expect(page.locator('.panel .big-num').first()).toContainText(/\d/);

  await page.goto('/#workouts');
  await page.getByRole('button', { name: /log cardio/i }).click();
  await page.locator('#c-act').selectOption('run');
  await page.locator('#c-min').fill('30');
  await page.locator('#c-km').fill('5');
  await page.getByRole('button', { name: /save cardio/i }).click();
  const dialog = page.locator('#modal');
  await expect(dialog.getByRole('heading', { name: /session saved/i })).toBeVisible();
  await expect(dialog).toContainText(/kcal/);
  await expect(dialog).toContainText('5 km');

  await page.goto('/#nutrition');
  await expect(page.locator('#content h1')).toHaveText('Nutrition');
  await expect(page.locator('.lock, .locked-box')).toBeVisible();
  await page.getByText('Why this number?').first().click();
  await expect(page.getByText(/Mifflin-St Jeor/)).toBeVisible();
  expect(await noHorizontalOverflow(page)).toBe(true);
});
