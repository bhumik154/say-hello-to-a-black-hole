import { expect, test, type Page } from '@playwright/test';
import { complaints, mass, status, withoutMic } from './page';

const summary = (page: Page) => page.locator('#summary');
const again = (page: Page) => page.getByRole('button', { name: 'Make a new one' });

/** Runs the hole to its end as fast as the page allows. */
async function hurry(page: Page) {
  await page.getByRole('button', { name: 'Explore' }).click();
  await page.getByRole('button', { name: '60x' }).click();
}

test('it slows back to normal for the end, tells how it went, and waits', async ({ page }) => {
  const problems = complaints(page);
  await withoutMic(page);
  await hurry(page);
  await expect(status(page)).toHaveText('Back to normal speed for the end', { timeout: 60_000 });
  await expect(summary(page)).toBeVisible({ timeout: 60_000 });
  await expect(summary(page)).toContainText('43 s');
  await expect(summary(page)).toContainText('Nothing. You left it alone');
  await expect(summary(page)).toContainText('121 years');
  const title = page.locator('#summaryTitle');
  await expect(title).toBeFocused();
  const line = (await title.textContent()) ?? '';
  await expect(page.getByRole('region', { name: line })).toBeVisible();

  await page.waitForTimeout(3000);
  await expect(summary(page)).toBeVisible();
  await again(page).click();
  await expect(summary(page)).toBeHidden();
  await expect.poll(() => mass(page)).toBeGreaterThan(700_000);
  await expect(page.getByRole('button', { name: 'Hold to feed' })).toBeFocused();
  await expect(status(page)).toHaveText('Evaporating. Hold the button to feed it');

  // the next hole goes with another line
  await hurry(page);
  await expect(summary(page)).toBeVisible({ timeout: 60_000 });
  await expect(title).not.toHaveText(line);
  await expect(title).not.toBeEmpty();
  expect(problems).toEqual([]);
});

test('a space bar still held down at the end does not skip the summary', async ({ page }) => {
  await withoutMic(page);
  // Most of its life at top speed, and then the button, which goes back to normal speed.
  await hurry(page);
  await expect.poll(() => mass(page), { timeout: 60_000, intervals: [50] }).toBeLessThan(380_000);
  await page.keyboard.down('Space');
  await expect(summary(page)).toBeVisible({ timeout: 90_000 });
  for (let i = 0; i < 10; i++) await page.keyboard.down('Space'); // what a held key does
  await page.keyboard.up('Space');
  await page.waitForTimeout(800);
  await expect(summary(page)).toBeVisible();
  // and the keyboard can still go on from here
  await page.keyboard.press('Tab');
  await expect(again(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(summary(page)).toBeHidden();
});

test('exploring pauses the hole, by keyboard alone', async ({ page }) => {
  await withoutMic(page);
  const opener = page.getByRole('button', { name: 'Explore' });
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('complementary', { name: 'Explore' })).toBeVisible();
  await expect(status(page)).toHaveText('Paused. Hold the button to go on');
  await expect(page.getByRole('button', { name: 'Pause' })).toHaveAttribute('aria-pressed', 'true');
  const paused = await mass(page);
  await page.waitForTimeout(1500);
  expect(await mass(page)).toBe(paused);

  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect.poll(() => mass(page), { timeout: 15_000 }).toBeLessThan(paused);
});

test('the help also holds up the ending', async ({ page }) => {
  await withoutMic(page);
  await hurry(page);
  await expect(status(page)).toHaveText('Back to normal speed for the end', { timeout: 60_000 });
  await page.getByRole('button', { name: 'Help' }).click();
  const left = await page.locator('#timeLeft').textContent();
  await page.waitForTimeout(2500);
  expect(await page.locator('#timeLeft').textContent()).toBe(left);
  await page.keyboard.press('Escape');
  await expect(summary(page)).toBeVisible({ timeout: 60_000 });
});

test('losing the graphics during the ending holds it up, and it carries on after', async ({ page }) => {
  await withoutMic(page);
  await hurry(page);
  await expect(status(page)).toHaveText('Back to normal speed for the end', { timeout: 60_000 });
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('#app canvas')?.getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_lose_context');
    Object.assign(window, { giveBack: () => extension?.restoreContext() });
    extension?.loseContext();
  });
  await expect(page.getByRole('heading', { name: 'The picture stopped' })).toBeVisible();
  const left = await page.locator('#timeLeft').textContent();
  await page.waitForTimeout(1500);
  expect(await page.locator('#timeLeft').textContent()).toBe(left);
  await page.evaluate(() => { (window as unknown as { giveBack: () => void }).giveBack(); });
  await expect(summary(page)).toBeVisible({ timeout: 60_000 });
});

test('without motion there is no flash, and no word about one', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await withoutMic(page);
  await hurry(page);
  await expect(summary(page)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('The flash was made up.')).toBeHidden();
});
