import { expect, test } from '@playwright/test';
import { ray, run, settings } from './bench';
import type { Job } from './harness';

const LIGHT = 'return vec4(strandLight(a.xyz, b.xyz, a.w, 0.0));';

test('the light of a strand does not depend on how the path is cut into steps', async ({ page }) => {
  const from = [-6, 5, 0.05], to = [7, 6.9, 0.05]; // through the strand, which is off the axis
  const along = (t: number) => from.map((x, i) => x + ((to[i] ?? NaN) - x) * t);
  const cuts = [0, 0.1, 0.35, 0.45, 0.47, 0.6, 1];
  const pieces = cuts.slice(1).map((t, i) => [...along(cuts[i] ?? NaN), 1, ...along(t), 0]);
  const fine = Array.from({ length: 1000 }, (_, i) => [...along(i / 1000), 1, ...along((i + 1) / 1000), 0]);
  const total = async (inputs: number[][]) =>
    (await run(page, { use: ['jets'], body: LIGHT, inputs })).reduce((sum, [x = NaN]) => sum + x, 0);
  const whole = await total([[...from, 1, ...to, 0]]);
  expect(whole).toBeGreaterThan(0.01);
  // each piece judges height and twist at its own nearest point, so cutting changes a little
  expect(Math.abs((await total(pieces)) / whole - 1)).toBeLessThan(0.15);
  expect(Math.abs((await total(fine)) / whole - 1)).toBeLessThan(0.15);
});

test('looking straight down a jet gives a finite, modest light', async ({ page }) => {
  const inputs = [0, 1e-7, 1e-4, 0.01].map((off) => [off, 19, off, 1, 0, 2, 0, 0]);
  for (const [light = NaN] of await run(page, { use: ['jets'], body: LIGHT, inputs })) {
    expect(light).toBeGreaterThanOrEqual(0);
    expect(light).toBeLessThan(20);
  }
});

test('jets start outside the hole and end before the nearest camera', async ({ page }) => {
  const across = (y: number) => [-5, y, 0.1, 1, 5, y, 0.1, 0];
  const light = await run(page, { use: ['jets'], body: LIGHT, inputs: [1, 1.9, 6, 30].map(across) });
  expect(light.map(([x]) => x)).toEqual([0, 0, expect.any(Number), 0]);
  expect(light[2]?.[0]).toBeGreaterThan(0.001);
});

test('rays that skip the jets would not have met any', async ({ page }) => {
  const inputs: number[][] = [];
  for (const elevation of [0.05, 0.23, 0.9, 1.5]) for (let i = 0; i < 3000; i++) {
    inputs.push([...ray(21.6, elevation, 0.9 * Math.sqrt((i + 0.5) / 3000), i * 2.39996).slice(0, 7), 1]);
  }
  const job = { use: ['jets', 'geodesic'] as Job['use'], uniforms: settings('medium'), inputs,
    body: 'jetLight = vec4(0.0); Path p = followLight(a.xyz, b.xyz, b.w); return jetLight;' };
  const skipping = await run(page, job);
  const all = await run(page, { ...job, sabotage: ['JET_REACH = 3.25', 'JET_REACH = 1e9'] });
  const total = (light: number[]) => light.reduce((sum, x) => sum + x, 0);
  expect(all.some((light) => total(light) > 0.1)).toBe(true);
  // the bell curve never quite reaches zero, hence the small allowance
  skipping.forEach((light, i) => expect(total(all[i] ?? []) - total(light)).toBeLessThan(0.01));
});
