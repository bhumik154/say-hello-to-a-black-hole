import { expect, test, type Locator } from '@playwright/test';
import { mass, message, micAnswers, status, withoutMic } from './page';

test('the whole visit works from the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Say hello' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Hold to feed' })).toBeFocused();

  await page.keyboard.down('Space');
  await expect(status(page)).toHaveText('Feeding');
  await page.keyboard.up('Space');
  await expect(status(page)).not.toHaveText('Feeding', { timeout: 10_000 });
});

test('switching to another window lets go of the button', async ({ page }) => {
  await withoutMic(page);
  await page.keyboard.down('Space');
  await expect(status(page)).toHaveText('Feeding');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(status(page)).not.toHaveText('Feeding', { timeout: 10_000 });
});

test('the help pauses the hole and hands the focus back', async ({ page }) => {
  await withoutMic(page);
  await page.getByRole('button', { name: 'Help' }).click();
  await expect(page.getByRole('dialog', { name: 'How it works' })).toBeVisible();
  const paused = await mass(page);
  await page.waitForTimeout(2500);
  expect(await mass(page)).toBe(paused);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Help' })).toBeFocused();
  await expect.poll(() => mass(page), { timeout: 15_000 }).toBeLessThan(paused);

  await page.getByRole('button', { name: 'Help' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
});

for (const [name, width, height] of [['a tiny window', 400, 300], ['a small phone', 320, 568], ['a phone', 375, 812], ['a phone on its side', 740, 360]] as const) {
  test(`everything fits on ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const visible = async (names: string[]) => {
      const boxes = [];
      for (const label of names) {
        const box = await page.getByRole('button', { name: label, exact: true }).boundingBox();
        expect(box, label).not.toBeNull();
        if (!box) continue;
        expect(box.x, label).toBeGreaterThanOrEqual(0);
        expect(box.y, label).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, label).toBeLessThanOrEqual(width);
        expect(box.y + box.height, label).toBeLessThanOrEqual(height);
        expect(box.height, `${label} is big enough to tap`).toBeGreaterThanOrEqual(44);
        boxes.push({ label, ...box });
      }
      for (const a of boxes) for (const b of boxes) {
        const apart = a === b || a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart, `${a.label} and ${b.label} overlap`).toBe(true);
      }
    };
    await micAnswers(page, 'NotAllowedError', 'denied');
    await page.goto('/');
    await visible(['Say hello', 'Continue without a mic']);
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Say hello' }).click();
    await expect(message(page)).toBeVisible();
    await visible(['Hold to feed', 'Turn on mic', 'Close']);
    const note = await message(page).boundingBox();
    const feed = await page.getByRole('button', { name: 'Hold to feed' }).boundingBox();
    expect((note?.y ?? 0) + (note?.height ?? 0), 'the message covers the feed button').toBeLessThanOrEqual(feed?.y ?? 0);

    await message(page).getByRole('button', { name: 'Close' }).click();
    await visible(['Explore', 'Help', 'Gold', 'White', 'Hold to feed', 'Turn on mic']);
    await expect(status(page)).toBeInViewport({ ratio: 1 });

    await page.getByText('More numbers').click();
    const apart = async (a: Locator, b: Locator, what: string) => {
      const [p, q] = [await a.boundingBox(), await b.boundingBox()];
      if (!p || !q) throw new Error('not on screen');
      expect(p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y, what).toBe(true);
    };
    const numbers = page.locator('.numbers dl'), readout = page.locator('.readout');
    for (const name of ['Explore', 'Help', 'Gold', 'White']) {
      const button = page.getByRole('button', { name });
      await apart(numbers, button, `the numbers cover ${name}`);
      await apart(readout, button, `the readout is under ${name}`);
    }
    await page.getByText('More numbers').click();

    await page.getByRole('button', { name: 'Explore' }).click();
    await visible(['Pause', '1x', '10x', '60x'].map(String));
    await page.getByRole('button', { name: '60x' }).click();
    await expect(page.getByRole('button', { name: 'Make a new one' })).toBeInViewport({ ratio: 1, timeout: 60_000 });
    await expect(page.getByRole('heading', { name: 'It is gone' })).toBeInViewport({ ratio: 1 });
  });
}
