import { expect, test, type Page } from '@playwright/test';
import { complaints, status, withoutMic } from './page';

// Small, because CI draws this without a graphics chip, and then a large window takes seconds a frame.
test.use({ viewport: { width: 450, height: 300 } });

/** The picture without the words on top of it. */
async function picture(page: Page): Promise<Buffer> {
  // through the page's own script, since the security policy refuses style sheets from outside
  const words = (opacity: string) => page.evaluate(async (opacity) => {
    document.querySelector('main')?.style.setProperty('opacity', opacity);
    // a slow machine could otherwise take the picture before the change is on the screen
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  }, opacity);
  await words('0');
  const shot = await page.screenshot();
  await words('1');
  return shot;
}
/** CI draws a few frames a second, too few to see something glide. tests/unit/glide.test.ts covers that. */
const SMOOTH = !process.env.CI;

type Box = [left: number, top: number, right: number, bottom: number];

/** Average brightness, 0 to 255, of parts of the screen given as fractions of it. */
async function brightness<Names extends string>(page: Page, boxes: Record<Names, Box>): Promise<Record<Names, number>> {
  const shot = (await picture(page)).toString('base64');
  return page.evaluate(async ([shot, boxes]) => {
    const bytes = Uint8Array.from(atob(shot), (c) => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
    if (!pen) throw new Error('no canvas');
    pen.drawImage(image, 0, 0);
    return Object.fromEntries(Object.entries(boxes).map(([name, [l, t, r, b]]) => {
      const { data } = pen.getImageData(l * image.width, t * image.height, (r - l) * image.width, (b - t) * image.height);
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)) / 3;
      return [name, sum / (data.length / 4)];
    })) as Record<Names, number>;
  }, [shot, boxes as Record<string, Box>] as const) as Promise<Record<Names, number>>;
}

/** How much more red than blue there is in the disk: 1 is neutral. */
async function warmth(page: Page): Promise<number> {
  const shot = (await picture(page)).toString('base64');
  return page.evaluate(async ([shot, [l, t, r, b]]) => {
    const bytes = Uint8Array.from(atob(shot), (c) => c.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
    if (!pen) throw new Error('no canvas');
    pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(l * image.width, t * image.height, (r - l) * image.width, (b - t) * image.height);
    let red = 0, blue = 0;
    for (let i = 0; i < data.length; i += 4) { red += data[i] ?? 0; blue += data[i + 2] ?? 0; }
    return red / blue;
  }, [shot, RIGHT] as const);
}

const SHADOW: Box = [0.515, 0.41, 0.545, 0.47];
const LEFT: Box = [0.22, 0.35, 0.42, 0.72];
const RIGHT: Box = [0.6, 0.25, 0.8, 0.6];
const SKY: Box = [0.72, 0.01, 0.86, 0.12];

test('a dark shadow, with the gas coming towards us brighter than the gas going away', async ({ page }) => {
  const problems = complaints(page);
  await withoutMic(page);
  await page.waitForTimeout(1500);
  const seen = await brightness(page, { shadow: SHADOW, left: LEFT, right: RIGHT, sky: SKY });
  expect(seen.shadow).toBeLessThan(12);
  expect(seen.left).toBeGreaterThan(1.5 * seen.right);
  expect(seen.right).toBeGreaterThan(8);
  expect(seen.sky).toBeGreaterThan(3);
  expect(problems).toEqual([]);
});

test('feeding lights up the disk but not the shadow', async ({ page }) => {
  await withoutMic(page);
  await page.waitForTimeout(1500);
  const quiet = await brightness(page, { disk: RIGHT });
  await page.keyboard.down('Space');
  await expect.poll(async () => (await brightness(page, { disk: RIGHT })).disk, { timeout: 30_000 }).toBeGreaterThan(1.3 * quiet.disk);
  expect((await brightness(page, { shadow: SHADOW })).shadow).toBeLessThan(25);
});

test('the same sky comes back after the graphics were lost', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // or the view would still be gliding into place
  await withoutMic(page);
  // A shrinking hole bends less starlight out of this corner, which changes it a lot within seconds.
  await page.getByRole('button', { name: 'Explore' }).click();
  await expect(status(page)).toHaveText('Paused. Hold the button to go on');
  await page.waitForTimeout(2500);
  const before = await brightness(page, { sky: SKY });
  await page.evaluate(async () => {
    const switcher = document.querySelector<HTMLCanvasElement>('#app canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    switcher?.loseContext();
    await new Promise((done) => setTimeout(done, 500));
    switcher?.restoreContext();
  });
  await expect(page.getByRole('heading', { name: 'The picture stopped' })).toBeHidden();
  await page.waitForTimeout(2500); // the page fades back in
  const after = await brightness(page, { sky: SKY });
  expect(Math.abs(after.sky / before.sky - 1)).toBeLessThan(0.03);
});

test('the disk can be gold or white, and the choice is remembered', async ({ page }) => {
  const problems = complaints(page);
  const choice = (name: string) => page.getByRole('group', { name: 'Disk colour' }).getByRole('button', { name });
  await withoutMic(page);
  await page.waitForTimeout(1500);
  await expect(choice('Gold')).toHaveAttribute('aria-pressed', 'true');
  const gold = await warmth(page);
  expect(gold).toBeGreaterThan(1.8);

  await choice('White').click();
  await expect(choice('White')).toHaveAttribute('aria-pressed', 'true');
  await expect(choice('Gold')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => warmth(page), { timeout: 30_000 }).toBeLessThan(0.8 * gold);

  await page.keyboard.down('Space'); // still feeds, rather than pressing the switch again
  await expect(page.locator('#status')).toHaveText('Feeding');
  await page.keyboard.up('Space');

  await withoutMic(page);
  await expect(choice('White')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => warmth(page), { timeout: 30_000 }).toBeLessThan(0.8 * gold);
  expect(problems).toEqual([]);
});

test('changing colour passes through the shades in between', async ({ page }) => {
  test.skip(!SMOOTH, 'needs more than a few frames a second');
  await withoutMic(page);
  await page.waitForTimeout(1500);
  const gold = await warmth(page);
  const thumb = () => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.look') ?? document.body, '::before').transform).e);
  const start = await thumb();
  await page.getByRole('button', { name: 'White' }).click();
  const shades: number[] = [], places: number[] = [];
  for (let i = 0; i < 12; i++) {
    places.push(await thumb());
    shades.push(await warmth(page));
  }
  await page.waitForTimeout(1500);
  const white = await warmth(page), end = await thumb();
  const between = (values: number[], a: number, b: number) => values.filter((x) => (x - a) / (b - a) > 0.05 && (x - a) / (b - a) < 0.95).length;
  expect(white).toBeLessThan(0.8 * gold);
  expect(between(shades, gold, white)).toBeGreaterThan(1);
  expect(end).toBeGreaterThan(start + 30);
  expect(between(places, start, end)).toBeGreaterThan(0);
});

test('the words take on the colour of the gas', async ({ page }) => {
  /** Red minus blue, 0 to 255: above 0 is warm. */
  const tint = (selector: string) => page.locator(selector).evaluate((element) => {
    const pen = new OffscreenCanvas(1, 1).getContext('2d');
    if (!pen) throw new Error('no canvas');
    pen.fillStyle = getComputedStyle(element).color;
    pen.fillRect(0, 0, 1, 1);
    const [red = NaN, , blue = NaN] = pen.getImageData(0, 0, 1, 1).data;
    return red - blue;
  });
  await page.goto('/');
  const title = await tint('h1');
  expect(title).toBeGreaterThan(50);
  await withoutMic(page);
  const number = await tint('#mass'), small = await tint('#status');
  expect(number).toBeGreaterThan(50);
  expect(small).toBeGreaterThan(10);
  expect(small).toBeLessThan(number); // small print stays closer to white

  await page.getByRole('button', { name: 'White' }).click();
  const onTheWay: number[] = [];
  for (let i = 0; i < 15; i++) { onTheWay.push(await tint('#mass')); await page.waitForTimeout(40); }
  if (SMOOTH) expect(onTheWay.filter((x) => x > 5 && x < number - 5).length).toBeGreaterThan(1);
  await expect.poll(() => tint('#mass'), { timeout: 30_000 }).toBeLessThan(5);

  await page.goto('/');
  expect(await tint('h1'), 'no flash of gold for someone who chose white').toBeLessThan(5);
});
