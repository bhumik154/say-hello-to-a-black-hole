import { describe, expect, test } from 'vitest';
import { NoiseFloor, feedingStrength, median, rms } from '../../src/audio/level';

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

describe('a moving room level', () => {
  const follow = (floor: NoiseFloor, level: number, seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) floor.follow(level, 1 / 60);
    return floor.level;
  };

  test('talking while the room is measured does no harm: the first pause corrects it', () => {
    const floor = new NoiseFloor(0.2);
    expect(follow(floor, 0.01, 2)).toBeLessThan(0.011);
  });
  test('a long loud hello still counts as loud after 20 seconds', () => {
    const floor = new NoiseFloor(0.01);
    expect(feedingStrength(0.2, follow(floor, 0.2, 20))).toBe(1);
  });
  test('a fan that stays on stops feeding the hole within a minute', () => {
    const floor = new NoiseFloor(0.01);
    expect(feedingStrength(0.03, floor.level)).toBeGreaterThan(0);
    expect(feedingStrength(0.03, follow(floor, 0.03, 60))).toBe(0);
  });
  test('a muted microphone does not make it infinitely sensitive', () => {
    expect(follow(new NoiseFloor(0.01), 0, 60)).toBeGreaterThan(0);
  });
});
