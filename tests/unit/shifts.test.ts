import { describe, expect, test } from 'vitest';
import { diskShift, diskTemperature, heating } from '../../src/physics/disk';
import { infallShift } from '../../src/physics/infall';
import { fixtures, relativeError } from './reference';

describe('light from the disk', () => {
  test.each(fixtures.diskShift)('shift at r=$r, b=$bz', ({ r, bz, rCam, g }) => {
    expect(relativeError(diskShift(r, bz, rCam), g)).toBeLessThan(1e-12);
  });
  test('the disk is dark at its inner edge', () => {
    expect(diskTemperature(3)).toBe(0);
    expect(diskTemperature(2.5)).toBe(0);
  });
  test('the hottest gas is a little outside the inner edge, scaled to 1', () => {
    const peak = 3 * (7 / 6) ** 2; // from setting the derivative to zero
    expect(diskTemperature(peak)).toBeCloseTo(1, 12);
    expect(diskTemperature(peak * 0.98)).toBeLessThan(1);
    expect(diskTemperature(peak * 1.02)).toBeLessThan(1);
  });
});

describe('a signal from something falling in', () => {
  test.each(fixtures.infallShift)('shift at r=$r after a drop from $r0', ({ r, r0, rCam, g }) => {
    expect(relativeError(infallShift(r, r0, rCam), g)).toBeLessThan(1e-9);
  });
  test('nothing is heard from the horizon or inside it', () => {
    expect(infallShift(1, 10, 21.6)).toBe(0);
    expect(infallShift(0.5, 10, 21.6)).toBe(0);
  });
});

test('a disk fed four times as much gives off four times the power', () => {
  expect(heating(0)).toBe(1);
  expect(heating(3) ** 4).toBeCloseTo(4, 12);
});
