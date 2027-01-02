import { expect, test } from 'vitest';
import { COMFORT_RATIO, followDistance, orbit, startDistance } from '../../src/app/camera';

test('a growing hole never fills the view: the camera backs away with it', () => {
  let distance = 21.6, radius = 1;
  for (; radius < 3; radius += 0.01) distance = followDistance(distance, radius, radius + 0.01);
  expect(distance / radius).toBeGreaterThanOrEqual(COMFORT_RATIO * 0.999);
});

test('early growth is visible because the camera does not move yet', () => {
  expect(followDistance(21.6, 1, 1.05)).toBe(21.6);
});

test('a visitor who zoomed in close keeps the same view of a growing hole', () => {
  expect(followDistance(5, 1, 1.2) / 1.2).toBeCloseTo(5, 12);
});

test('a shrinking hole does not drag the camera in', () => {
  expect(followDistance(21.6, 1, 0.3)).toBe(21.6);
  expect(followDistance(5, 1, 0.3)).toBe(5);
});

/** How much of the half width of the view a disk edge at 11.25 radii takes up, seen side on. */
const widthUsed = (aspect: number) =>
  11.25 / (startDistance(aspect) * aspect * Math.tan((27.5 * Math.PI) / 180));

test.each([375 / 812, 360 / 640, 768 / 1024, 1, 16 / 10, 21 / 9])('the whole disk fits at aspect %f', (aspect) => {
  expect(widthUsed(aspect)).toBeLessThan(1);
});

test('a wide screen keeps the original distance', () => {
  expect(startDistance(16 / 10)).toBeCloseTo(Math.hypot(5, 21), 12);
});

test('turning around the hole keeps the distance', () => {
  const [x, y, z] = orbit([0, 5, 21], 0.5, 0.2);
  expect(Math.hypot(x, y, z)).toBeCloseTo(Math.hypot(5, 21), 12);
  expect(Math.atan2(x, z)).toBeCloseTo(0.5, 12);
});

test('looking up stops short of straight overhead, where the view would flip', () => {
  const [x, y, z] = orbit([0, 5, 21], 0, 10);
  expect(y).toBeGreaterThan(21);
  expect(Math.hypot(x, z)).toBeGreaterThan(0);
});
