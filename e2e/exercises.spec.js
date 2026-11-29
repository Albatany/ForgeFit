import { test, expect } from '@playwright/test';
import { createProfile, noHorizontalOverflow } from './helpers.js';

test('pick a muscle, open an exercise, see its simulation and safety notes', async ({ page }) => {
  await createProfile(page, 'Muscle');
  await page.goto('/#exercises');
  await page.getByRole('button', { name: 'Chest', exact: true }).first().click();
  await expect(page.locator('.figures .m.selected').first()).toBeVisible();
  await page.getByRole('link', { name: /barbell bench press/i }).first().click();
  await expect(page.locator('#content h1')).toHaveText('Barbell bench press');
  await expect(page.locator('[data-sim-host] svg')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Safety' })).toBeVisible();
  await expect(page.locator('.sources a').first()).toHaveAttribute('href', /exrx\.net/);
  expect(await noHorizontalOverflow(page)).toBe(true);
});

test('Free shows a locked animation for a Plus exercise but keeps the safety text', async ({ page }) => {
  await createProfile(page, 'Locked');
  await page.goto('/#exercise/incline-dumbbell-press');
  await expect(page.locator('.sim-lock')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Common mistakes' })).toBeVisible();
});

test('unverified exercise says so and has no animation', async ({ page }) => {
  await createProfile(page, 'Unverified');
  await page.goto('/#exercise/3-4-sit-up');
  await expect(page.getByText('Not yet verified')).toBeVisible();
  await expect(page.locator('[data-sim-host]')).toHaveCount(0);
});
