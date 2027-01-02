import { describe, expect, test } from 'vitest';
import { Hole, START_MASS } from '../../src/app/hole';
import { seeded } from '../../src/app/random';
import { Ear, NoiseFloor, feedingStrength, median, rms } from '../../src/audio/level';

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

describe('feeding it by voice', () => {
  const loudness = (decibels: number) => 10 ** (decibels / 20);
  /** Talks for some seconds: four syllables a second, with a pause for breath now and then. */
  function talk(voice: number, room: number, seconds = 15) {
    const ear = new Ear(loudness(room)), hole = new Hole(), random = seeded(3);
    hole.begin();
    let total = 0;
    const frames = seconds * 60;
    for (let i = 0; i < frames; i++) {
      const t = i / 60;
      const syllable = t % 3 > 2.5 ? 0 : Math.max(Math.sin(2 * Math.PI * 4 * t), 0) * 2;
      const level = Math.hypot(loudness(voice) * syllable, loudness(room) * (0.85 + 0.3 * random()));
      const feeding = ear.hear(level, 1 / 60);
      total += feeding;
      hole.step(1 / 60, feeding);
    }
    return { feeding: total / frames, growth: hole.mass / START_MASS };
  }

  test.each([
    ['a laptop', -25, -50], ['a phone', -40, -65], ['a phone with a faint microphone', -46, -72],
  ])('talking to %s makes it grow about as well as the button', (_what, voice, room) => {
    const { feeding, growth } = talk(voice, room);
    expect(feeding).toBeGreaterThan(0.65);
    expect(growth).toBeGreaterThan(1.15);
  });
  test('talking louder feeds it more', () => {
    expect(talk(-40, -50).feeding).toBeGreaterThan(talk(-45, -50).feeding + 0.1);
  });
  test.each([-72, -60, -45])('an empty room at %i dB does not feed it', (room) => {
    expect(talk(-200, room).feeding).toBe(0);
  });
  test.each([0.05, 1])('a knock of loudness %d is over within a second', (knock) => {
    const ear = new Ear(0.0005);
    expect(ear.hear(knock, 1 / 60)).toBe(1);
    let feeding = 1;
    for (let i = 0; i < 60; i++) feeding = ear.hear(0.0005, 1 / 60);
    expect(feeding).toBe(0);
  });
});
