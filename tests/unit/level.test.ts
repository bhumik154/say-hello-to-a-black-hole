import { describe, expect, test } from 'vitest';
import { feedingStrength, median, rms } from '../../src/audio/level';

describe('microphone level', () => {
  test('loudness of silence is zero and of a full sine is 1/sqrt(2)', () => {
    expect(rms(new Float32Array(1024))).toBe(0);
    const sine = Float32Array.from({ length: 1024 }, (_, i) => Math.sin((2 * Math.PI * 8 * i) / 1024));
    expect(rms(sine)).toBeCloseTo(Math.SQRT1_2, 5);
  });

  test('the room level ignores one loud knock', () => {
    expect(median([0.01, 0.9, 0.011, 0.012, 0.009])).toBe(0.011);
  });

  test('no samples means a silent room', () => {
    expect(median([])).toBe(0);
  });
});

describe('feeding strength', () => {
  test('background noise does not feed the hole', () => {
    expect(feedingStrength(0.02, 0.02)).toBe(0);
    expect(feedingStrength(0.031, 0.02)).toBe(0);
  });
  test('rises with loudness and stops at full', () => {
    const quiet = feedingStrength(0.05, 0.02), loud = feedingStrength(0.1, 0.02);
    expect(quiet).toBeGreaterThan(0);
    expect(loud).toBeGreaterThan(quiet);
    expect(feedingStrength(1, 0.02)).toBe(1);
  });
  test('a perfectly silent room does not make it infinitely sensitive', () => {
    expect(feedingStrength(0.001, 0)).toBeLessThan(0.1);
  });
});
