import { expect, test } from '@playwright/test';
import { mass, withoutMic } from './page';

test('without WebGL 2 there is a picture and a way forward', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'This is a picture of it' })).toBeVisible();
  await expect(page.getByText('hardware acceleration')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload the page' })).toBeVisible();
  const picture = await page.request.get('/poster.jpg');
  expect(picture.headers()['content-type']).toBe('image/jpeg');
});

test('losing the graphics stops the clock, and getting them back carries on', async ({ page }) => {
  await withoutMic(page);
  await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('#app canvas')?.getContext('webgl2');
    const switcher = gl?.getExtension('WEBGL_lose_context');
    Object.assign(window, { switcher });
    switcher?.loseContext();
  });
  await expect(page.getByRole('heading', { name: 'The picture stopped' })).toBeVisible();
  const stopped = await mass(page);
  await page.waitForTimeout(1500);
  expect(await mass(page)).toBe(stopped);

  await page.evaluate(() => (window as unknown as { switcher: WEBGL_lose_context }).switcher.restoreContext());
  await expect(page.getByRole('heading', { name: 'The picture stopped' })).toBeHidden();
  await expect.poll(() => mass(page), { timeout: 15_000 }).toBeLessThan(stopped);
  expect(stopped).toBeGreaterThan(500_000);
});
