import { expect, test } from '@playwright/test';
import { mass, message, micAnswers, status, watchMics } from './page';

test.describe('allowed', () => {
  test.use({ permissions: ['microphone'] });

  test('sound feeds the hole, and turning it off lets go of the microphone', async ({ page }) => {
    const mics = await watchMics(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Say hello' }).click();
    await expect(page.getByText('Stay quiet for a moment')).toBeVisible();
    // the browser's fake microphone beeps once a second
    await expect(status(page)).toHaveText('Feeding', { timeout: 30_000 });
    expect(await mics()).toEqual(['live']);

    await page.getByRole('button', { name: 'Turn off mic' }).click();
    expect(await mics()).toEqual(['ended']);
    await expect(status(page)).toHaveText('Evaporating. Hold the button to feed it', { timeout: 10_000 });
  });

  test('unplugging it is explained, and it can be turned on again', async ({ page }) => {
    await watchMics(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Say hello' }).click();
    await expect(status(page)).toHaveText(/Feeding|Make some noise/, { timeout: 30_000 });
    await page.evaluate(() => {
      const [track] = (window as unknown as { given: MediaStreamTrack[] }).given;
      track?.dispatchEvent(new Event('ended'));
    });
    await expect(message(page)).toContainText('disconnected');
    await page.getByRole('button', { name: 'Turn on mic' }).click();
    await expect(message(page)).toBeHidden();
    await expect(status(page)).toHaveText('Feeding', { timeout: 30_000 });
  });

  test('an answer that comes after moving on is not used', async ({ page }) => {
    const mics = await watchMics(page);
    await page.addInitScript(() => {
      const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async (wanted) => {
        await new Promise((resolve) => Object.assign(window, { answer: resolve }));
        return ask(wanted);
      };
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Say hello' }).click();
    await expect(page.getByText('Choose Allow when your browser asks.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue without a mic' }).click();
    await page.evaluate(() => (window as unknown as { answer: () => void }).answer());
    await expect.poll(mics).toEqual(['ended']);
    await expect(page.getByRole('button', { name: 'Turn on mic' })).toBeVisible();
  });
});

for (const [when, error, permission, words] of [
  ['refused', 'NotAllowedError', 'denied', 'microphone is blocked'],
  ['the question is closed', 'NotAllowedError', 'prompt', 'still off'],
  ['there is no microphone', 'NotFoundError', 'granted', 'No microphone found'],
  ['another program has it', 'NotReadableError', 'granted', 'Another program'],
  ['the browser cannot', 'NotSupportedError', 'denied', 'does not let pages'],
] as const) {
  test(`${when}: it says so, and the button still feeds the hole`, async ({ page }) => {
    await micAnswers(page, error, permission);
    await page.goto('/');
    await page.getByRole('button', { name: 'Say hello' }).click();
    await expect(message(page)).toContainText(words);

    const before = await mass(page);
    await page.getByRole('button', { name: 'Hold to feed' }).hover();
    await page.mouse.down();
    await expect(status(page)).toHaveText('Feeding');
    await expect.poll(() => mass(page), { timeout: 20_000 }).toBeGreaterThan(before);
    await page.mouse.up();
    await expect(status(page)).toHaveText('Evaporating. Hold the button to feed it', { timeout: 10_000 });
    await message(page).getByRole('button', { name: 'Close' }).click();
    await expect(message(page)).toBeHidden();
  });
}
