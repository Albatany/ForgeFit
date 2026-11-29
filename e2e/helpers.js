export async function createProfile(page, name = 'Demo Lifter') {
  await page.goto('/');
  await page.getByLabel(/your name/i).fill(name);
  await page.getByRole('button', { name: /create my profile/i }).click();
  await page.waitForSelector('#content .page-head');
}
export async function addSampleData(page) {
  await page.getByRole('button', { name: /add sample data/i }).first().click();
  await page.locator('#modal').getByRole('button', { name: /add sample data/i }).click();
  await page.waitForSelector('.session-row');
  // Sample data unlocks achievements; that dialog opens a moment later and would cover the next click.
  const unlock = page.getByRole('dialog', { name: /new achievement/i });
  if (await unlock.waitFor({ timeout: 3000 }).then(() => true, () => false)) await unlock.getByRole('button', { name: /close dialog/i }).click();
}
export const noHorizontalOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
