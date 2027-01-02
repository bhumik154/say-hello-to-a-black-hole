import { expect, test } from '@playwright/test';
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
