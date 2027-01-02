import { expect, test } from '@playwright/test';
import { complaints, mass, status, withoutMic } from './page';

test('nothing starts, and nobody is asked for anything, before a choice is made', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { asked: 0 });
    navigator.mediaDevices.getUserMedia = () => {
      (window as unknown as { asked: number }).asked++;
      return Promise.reject(new Error('not expected'));
    };
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Say hello to a black hole' })).toBeVisible();
  await page.waitForTimeout(2500);
  expect(await mass(page)).toBe(800_000);
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0);
});

test('the hole is drawn and evaporates, without errors and without other servers', async ({ page }) => {
  const errors = complaints(page);
  const elsewhere: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:3061/')) elsewhere.push(r.url()); });

  await withoutMic(page);
  await expect.poll(() => mass(page), { timeout: 30_000 }).toBeLessThan(780_000);

  const picture = await page.screenshot();
  const colours = await page.evaluate(async (bytes) => {
    const image = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
    if (!context) return 0;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    return new Set(new Uint32Array(data.buffer)).size;
  }, [...picture]);
  expect(colours).toBeGreaterThan(500);
  expect(errors).toEqual([]);
  expect(elsewhere).toEqual([]);
});

test('when it is gone, a new one forms', async ({ page }) => {
  await withoutMic(page);
  await expect(status(page)).toHaveText('Gone. A new one is forming', { timeout: 90_000 });
  await expect.poll(() => mass(page), { timeout: 15_000 }).toBeGreaterThan(700_000);
});

test('the page cannot send anything anywhere', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.headers()['content-security-policy']).toContain("connect-src 'none'");
  const sent = await page.evaluate(() => fetch('/', { method: 'POST', body: 'sound' }).then(() => 'sent', () => 'refused'));
  expect(sent).toBe('refused');
});
