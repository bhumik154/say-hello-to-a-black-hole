import { describe, expect, test } from 'vitest';
import { seeded } from '../../src/app/random';
import { makeStreaks } from '../../src/render/streaks';

test('the same seed gives the same numbers, spread evenly from 0 to 1', () => {
  const [a, b, c] = [seeded(7), seeded(7), seeded(8)];
  const first = Array.from({ length: 10_000 }, a);
  expect(Array.from({ length: 10_000 }, b)).toEqual(first);
  expect(c()).not.toBe(first[0]);
  expect(first.every((x) => x >= 0 && x < 1)).toBe(true);
  expect(first.reduce((s, x) => s + x) / first.length).toBeCloseTo(0.5, 1);
});

describe('streaks in the gas', () => {
  const [width, height] = [256, 128];
  const streaks = makeStreaks(width, height, seeded(1));
  const row = (y: number) => streaks.subarray(y * width, (y + 1) * width);

  test('add nothing to the brightness of any ring, on average', () => {
    for (let y = 0; y < height; y++) expect(Math.abs(row(y).reduce((s, x) => s + x, 0) / width)).toBeLessThan(1e-6);
  });

  test('vary by about 1', () => {
    const spread = Math.sqrt(streaks.reduce((s, x) => s + x * x, 0) / streaks.length);
    expect(spread).toBeCloseTo(1, 5);
  });

  test('have no seam, round the ring or across it', () => {
    const jump = (pairs: [number, number][]) => pairs.reduce((s, [a, b]) => s + Math.abs((streaks[a] ?? NaN) - (streaks[b] ?? NaN)), 0) / pairs.length;
    const ys = Array.from({ length: height }, (_, y) => y), xs = Array.from({ length: width }, (_, x) => x);
    expect(jump(ys.map((y) => [y * width, (y + 1) * width - 1]))).toBeLessThan(2 * jump(ys.map((y) => [y * width + 40, y * width + 41])));
    expect(jump(xs.map((x) => [x, (height - 1) * width + x]))).toBeLessThan(2 * jump(xs.map((x) => [40 * width + x, 41 * width + x])));
  });
});
