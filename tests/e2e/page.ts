import { expect, type Page } from '@playwright/test';

export const status = (page: Page) => page.locator('#status');
export const message = (page: Page) => page.locator('#message');

export const mass = async (page: Page) =>
  Number(((await page.locator('#mass').textContent()) ?? '').replace(/[^\d]/g, ''));

export async function withoutMic(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue without a mic' }).click();
  await expect(status(page)).toHaveText('Evaporating. Hold the button to feed it');
}

/** Collects anything the browser complains about. */
export function complaints(page: Page): string[] {
  const list: string[] = [];
  page.on('pageerror', (e) => list.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()); });
  return list;
}

/** Replaces the browser's answer to the microphone question. */
export async function micAnswers(page: Page, errorName: string, permission: string) {
  await page.addInitScript(([name, state]) => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', name));
    navigator.permissions.query = () => Promise.resolve({ state } as PermissionStatus);
  }, [errorName, permission] as const);
}

/** Keeps hold of every microphone the page is given, to check that it lets go. */
export async function watchMics(page: Page) {
  await page.addInitScript(() => {
    const given: MediaStreamTrack[] = [];
    Object.assign(window, { given });
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (wanted) => {
      const stream = await ask(wanted);
      given.push(...stream.getTracks());
      return stream;
    };
  });
  return () => page.evaluate(() =>
    (window as unknown as { given: MediaStreamTrack[] }).given.map((track) => track.readyState));
}
