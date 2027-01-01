import { expect, test, type Page } from '@playwright/test';

const mass = async (page: Page) => parseFloat((await page.locator('#massOut').textContent()) ?? '');
const status = (page: Page) => page.locator('#micOut');

test.describe('without a microphone', () => {
  test('the hole appears and slowly evaporates, with no errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    await page.goto('/');
    await expect(status(page)).toHaveText('mic unavailable, evaporation only');
    await expect(page.locator('#loader')).toHaveCount(0);
    await expect.poll(() => mass(page), { timeout: 30_000 }).toBeLessThan(7.8e5);

    const picture = await page.locator('#app canvas').screenshot();
    const colours = await page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
      if (!context) return 0;
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, image.width, image.height);
      return new Set(new Uint32Array(data.buffer)).size;
    }, picture.toString('base64'));
    expect(colours).toBeGreaterThan(500);
    expect(errors).toEqual([]);
  });

  test('when it is gone, a new one forms', async ({ page }) => {
    await page.goto('/');
    await expect(status(page)).toHaveText('evaporated, a new one is forming', { timeout: 90_000 });
    await expect.poll(() => mass(page), { timeout: 15_000 }).toBeGreaterThan(7e5);
  });
});

test.describe('with a microphone', () => {
  test.use({ permissions: ['microphone'] });

  test('sound feeds the hole', async ({ page }) => {
    const warnings: string[] = [];
    page.on('console', (m) => { if (m.type() === 'warning') warnings.push(m.text()); });
    await page.goto('/');
    await expect(status(page)).toHaveText(/quiet|feeding|unavailable/, { timeout: 30_000 });
    expect(warnings.filter((w) => w.startsWith('No microphone'))).toEqual([]);
    // the browser's fake microphone beeps once a second
    await expect(status(page)).toHaveText('feeding', { timeout: 30_000 });
  });
});
