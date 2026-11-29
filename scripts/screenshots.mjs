// Captures the README screenshots from a production build with clearly labelled sample data.
// Usage: npm run build && npx vite preview --port 4175 --strictPort & node scripts/screenshots.mjs
import { chromium, devices } from '@playwright/test';

const base = process.env.SHOT_URL || 'http://127.0.0.1:4175';
const out = 'docs/screenshots';
const browser = await chromium.launch();

async function setUp(context) {
  const page = await context.newPage();
  await page.goto(`${base}/`);
  await page.getByLabel(/your name/i).fill('Alex');
  await page.locator('#pf-sex').selectOption('female');
  await page.locator('#pf-year').fill('1994');
  await page.locator('#pf-height').fill('168');
  await page.locator('#pf-weight').fill('64');
  await page.getByRole('button', { name: /create my profile/i }).click();
  await page.waitForSelector('#content .page-head');
  await page.getByRole('button', { name: /add sample data/i }).first().click();
  await page.locator('#modal').getByRole('button', { name: /add sample data/i }).click();
  await page.waitForSelector('.session-row');
  const unlock = page.getByRole('dialog', { name: /new achievement/i });
  if (await unlock.waitFor({ timeout: 3000 }).then(() => true, () => false)) await unlock.getByRole('button', { name: /close dialog/i }).click();
  return page;
}
const shot = async (page, hash, name) => {
  await page.goto(`${base}/#${hash}`);
  await page.addStyleTag({ content: '#toast { display: none !important; }' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/${name}.png` });
};

const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
const d = await setUp(desktop);
await shot(d, 'overview', 'overview-desktop');
await shot(d, 'exercise/barbell-bench-press', 'exercise-desktop');
await shot(d, 'nutrition', 'nutrition-desktop');
await shot(d, 'progress', 'progress-desktop');
await shot(d, 'plans', 'plans-desktop');

const phone = await browser.newContext({ ...devices['Pixel 7'], reducedMotion: 'reduce' });
const p = await setUp(phone);
await shot(p, 'overview', 'overview-phone');
await shot(p, 'achievements', 'achievements-phone');
await browser.close();
console.log('screenshots written to docs/screenshots/');
