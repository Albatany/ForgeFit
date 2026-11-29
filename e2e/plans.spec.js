import { test, expect } from '@playwright/test';
import { createProfile, noHorizontalOverflow } from './helpers.js';

test('plans compare honestly and switch period and currency', async ({ page }) => {
  await createProfile(page, 'Planner');
  await page.goto('/#plans');
  await expect(page.locator('#content h1')).toHaveText('Plans');
  await expect(page.getByRole('note')).toContainText('Test payments only');
  const table = page.locator('.plan-table');
  await expect(table.locator('thead')).toContainText('Free');
  await expect(table.locator('tfoot')).toContainText('Your plan');

  await page.getByRole('button', { name: 'USD' }).click();
  await expect(table.locator('thead')).toContainText('$15');
  await page.getByRole('button', { name: 'Yearly' }).click();
  await expect(table.locator('thead')).toContainText('$150');
  await expect(table.locator('thead')).toContainText('two months free');
  await page.getByRole('button', { name: 'IDR' }).click();
  await expect(table.locator('thead')).toContainText(/IDR\s?500,000/);
  // The choice is a profile preference, so it survives a reload.
  await page.reload();
  await expect(page.getByRole('button', { name: 'IDR' })).toHaveAttribute('aria-pressed', 'true');
  expect(await noHorizontalOverflow(page)).toBe(true);
});

test('account screen offers sign-in without touching local data', async ({ page }) => {
  await createProfile(page, 'Offline Only');
  await page.goto('/#account');
  await expect(page.locator('#content h1')).toHaveText('Account');
  await page.getByRole('button', { name: 'Email link' }).click();
  await expect(page.locator('#au-pass')).toHaveCount(0);
  await page.locator('#au-email').fill('not-an-email');
  await page.getByRole('button', { name: 'Email me a link' }).click();
  await expect(page.locator('.form-error')).toHaveText('Enter a valid email address.');
  expect(await noHorizontalOverflow(page)).toBe(true);
});

test('leaderboard asks to sign in and shares nothing before that', async ({ page }) => {
  const sent = [];
  page.on('request', r => { if (r.url().includes('/rest/v1/') || r.url().includes('/functions/v1/')) sent.push(r.url()); });
  await createProfile(page, 'Board Watcher');
  await page.goto('/#leaderboard');
  await expect(page.locator('#content h1')).toHaveText('Leaderboard');
  await expect(page.getByRole('link', { name: /sign in or create an account/i })).toBeVisible();
  expect(sent).toEqual([]);
});
