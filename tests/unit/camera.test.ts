import { expect, test } from 'vitest';
import { COMFORT_RATIO, followDistance } from '../../src/app/camera';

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
