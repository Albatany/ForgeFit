import { test, expect } from '@playwright/test';
import { createProfile, addSampleData, noHorizontalOverflow } from './helpers.js';

test('create profile, sample data, every screen renders without overflow', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await createProfile(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Demo');
  await addSampleData(page);
  for (const route of ['overview', 'workouts', 'exercises', 'progress', 'activity', 'settings', 'about']) {
    await page.goto(`/#${route}`);
    await expect(page.locator('#content h1')).toBeVisible();
    expect(await noHorizontalOverflow(page), `${route} overflows`).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('log a workout from a plan and see it in history', async ({ page }) => {
  await createProfile(page, 'Logger');
  await addSampleData(page);
  await page.goto('/#workouts');
  await page.getByRole('button', { name: /start workout/i }).first().click();
  const dialog = page.locator('#modal');
  await expect(dialog.getByRole('button', { name: /save session/i })).toBeVisible();
  await dialog.locator('.check').first().click();
  await dialog.getByRole('button', { name: /save session/i }).click();
  await expect(page.locator('#toast')).toContainText(/session saved/i);
  await page.goto('/#activity');
  await expect(page.locator('#history-results .badge')).toContainText('21');
});

test('workout draft survives a reload', async ({ page }) => {
  await createProfile(page, 'Draft');
  await addSampleData(page);
  await page.goto('/#workouts');
  await page.getByRole('button', { name: /start workout/i }).first().click();
  await page.locator('#modal .check').first().click();
  await page.waitForTimeout(400);
  page.on('dialog', d => d.accept());
  await page.reload();
  await expect(page.locator('.banner-live')).toBeVisible();
  await page.getByRole('button', { name: /resume/i }).click();
  await expect(page.locator('#modal .set-row.completed')).toHaveCount(1);
});

test('two profiles stay separate', async ({ page }) => {
  await createProfile(page, 'Ana');
  await addSampleData(page);
  await page.goto('/#settings');
  await page.getByRole('button', { name: /switch profile/i }).first().click();
  await page.getByRole('button', { name: /add a profile/i }).click();
  await page.locator('#modal').getByLabel(/your name/i).fill('Budi');
  await page.locator('#modal').getByRole('button', { name: /create my profile/i }).click();
  await expect(page.locator('#content h1')).toContainText('Budi');
  await page.goto('/#activity');
  await expect(page.locator('#history-results .badge')).toContainText('0');
  await page.goto('/#workouts');
  await expect(page.locator('.plan-card')).toHaveCount(0);
});

test('switch language to Indonesian', async ({ page }) => {
  await createProfile(page, 'Bahasa');
  await page.goto('/#settings');
  await page.getByLabel('Language').selectOption('id');
  await page.locator('form[data-form="prefs"] button[type=submit]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await page.goto('/#progress');
  await expect(page.locator('#content h1')).toHaveText('Progres');
});
