import { describe, expect, test } from 'vitest';
import { diskShift, diskTemperature, heating } from '../../src/physics/disk';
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

test('a disk fed four times as much gives off four times the power', () => {
  expect(heating(0)).toBe(1);
  expect(heating(3) ** 4).toBeCloseTo(4, 12);
});
