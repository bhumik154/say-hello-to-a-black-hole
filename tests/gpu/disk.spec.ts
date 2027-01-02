import { expect, test } from '@playwright/test';
import { toLinearSrgb } from '../../src/physics/blackbody';
import { diskShift, diskTemperature } from '../../src/physics/disk';
import fixtures from '../../validation/fixtures.json' with { type: 'json' };
import { run } from './bench';

test('the disk shifts light as the reference says', async ({ page }) => {
  const shifts = await run(page, {
    use: ['disk'], body: 'return vec4(diskShift(a.x, a.y, a.z));',
    inputs: fixtures.diskShift.map(({ r, bz, rCam }) => [r, bz, rCam, 0, 0, 0, 0, 0]),
  });
  fixtures.diskShift.forEach(({ r, bz, rCam, g }, i) => {
    expect(Math.abs((shifts[i]?.[0] ?? NaN) / g - 1)).toBeLessThan(0.005);
    expect(Math.abs((shifts[i]?.[0] ?? NaN) / diskShift(r, bz, rCam) - 1)).toBeLessThan(1e-5);
  });
});

test('the disk has the right heat at every radius', async ({ page }) => {
  const radii = [2.5, 3, 3.1, 4.083, 5, 8, 11.25];
  const heat = await run(page, { use: ['disk'], body: 'return vec4(diskHeat(a.x));', inputs: radii.map((r) => [r, 0, 0, 0, 0, 0, 0, 0]) });
  radii.forEach((r, i) => expect(heat[i]?.[0]).toBeCloseTo(diskTemperature(r), 3));
});

test('hot gas has the colour and brightness of the reference', async ({ page }) => {
  const seen = await run(page, {
    use: ['disk'], body: 'return vec4(glow(a.x), 1.0);', inputs: fixtures.glow.map(({ kelvin }) => [kelvin, 0, 0, 0, 0, 0, 0, 0]),
  });
  const white = fixtures.glow.find(({ kelvin }) => kelvin === 6500)?.xyz[1] ?? NaN;
  fixtures.glow.forEach(({ xyz: [x = NaN, y = NaN, z = NaN] }, i) => {
    // a screen cannot show less than no blue, which the reddest colours would need
    const expected = toLinearSrgb([x / white, y / white, z / white]).map((c) => Math.max(c, 0));
    const brightest = Math.max(...expected);
    expected.forEach((c, channel) => expect(Math.abs((seen[i]?.[channel] ?? NaN) - c) / brightest).toBeLessThan(0.01));
  });
});

const around = (r: number) => Array.from({ length: 2048 }, (_, i) => {
  const a = (i / 2048) * 2 * Math.PI;
  return [r * Math.cos(a), r * Math.sin(a), 0, 0, 0, 0, 0, 0];
});
const streaky = {
  use: ['disk' as const], body: 'return vec4(max(1.0 + uContrast * streaks(a.xy, length(a.xy), vec2(0.0)), 0.0));',
  uniforms: { uContrast: 0.4, 'uFlow[0]': [70, 0.7, 0.13, 0.41], 'uFlow[1]': [125, 0.3, 0.77, 0.09] },
};
const average = (light: number[][]) => light.reduce((sum, [x = NaN]) => sum + x, 0) / light.length;

test('streaks move light round a ring without adding any', async ({ page }) => {
  for (const r of [3.2, 4.083, 6, 9, 11]) {
    const light = await run(page, { ...streaky, inputs: around(r) });
    expect(Math.abs(average(light) - 1)).toBeLessThan(0.03);
    expect(Math.max(...light.map(([x = NaN]) => x))).toBeGreaterThan(1.3); // there are streaks at all
  }
});

test('the streak check notices a pattern that adds light', async ({ page }) => {
  const light = await run(page, { ...streaky, inputs: around(6), sabotage: ['total - middle', 'total - 0.9 * middle'] });
  expect(Math.abs(average(light) - 1)).toBeGreaterThan(0.03);
});
