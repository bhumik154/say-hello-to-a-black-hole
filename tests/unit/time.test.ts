import { describe, expect, test } from 'vitest';
import { Hole, MASS_LIMIT, START_MASS } from '../../src/app/hole';
import { FixedStep } from '../../src/app/loop';
import { BRAKING, pace, TimeControl, type Speed } from '../../src/app/time';
import { lifetime } from '../../src/physics/hawking';

/** Runs a whole life the way the page does, and says how long it took to watch. */
function watch(speed: Speed, fps: number, mass = START_MASS) {
  const hole = new Hole();
  hole.begin();
  hole.mass = mass;
  const clock = new FixedStep(1 / 120);
  let seconds = 0;
  while (hole.phase === 'alive') {
    for (let i = clock.advance(1 / fps); i > 0; i--) hole.step(clock.seconds * pace(speed, lifetime(hole.mass)), 0);
    seconds += 1 / fps;
  }
  return { hole, seconds };
}

describe('the speed of time', () => {
  test('is what was chosen while there is plenty left', () => {
    for (const speed of [0, 1, 10, 60] as const) expect(pace(speed, 1000)).toBe(speed);
  });

  test('is never slower than real, up to the very end', () => {
    for (const left of [100, 1.5, 0.1, 0.001, 0]) expect(pace(1, left)).toBe(1);
    expect(pace(60, 0)).toBe(1);
  });

  test('comes back to normal for the end, without a jump', () => {
    expect(pace(10, BRAKING * 10)).toBe(10);
    expect(pace(10, BRAKING * 9.99)).toBeCloseTo(9.99, 6);
    expect(pace(10, BRAKING)).toBe(1);
  });

  test('stands still when paused, even at the very end', () => {
    expect(pace(0, 0)).toBe(0);
  });

  for (const speed of [1, 10, 60] as const) {
    test.each([30, 60, 120])(`at ${speed}x the hole still lives its own 43 s, at %i frames a second`, (fps) => {
      expect(watch(speed, fps).hole.life.lived).toBeCloseTo(lifetime(START_MASS), 6);
    });
  }

  test('at 1x it takes 43 s to watch, and a full hole at 60x about half a minute', () => {
    expect(watch(1, 60).seconds).toBeCloseTo(lifetime(START_MASS), 1);
    const { seconds } = watch(60, 60, MASS_LIMIT);
    expect(seconds).toBeGreaterThan(20);
    expect(seconds).toBeLessThan(32);
  });
});

describe('choosing the speed', () => {
  test('opening the panel pauses, closing it goes on', () => {
    const time = new TimeControl();
    expect(time.speed).toBe(1);
    time.opened();
    expect(time.speed).toBe(0);
    time.closed();
    expect(time.speed).toBe(1);
  });
  test('a speed that was chosen stays after closing', () => {
    const time = new TimeControl();
    time.opened();
    time.speed = 10;
    time.closed();
    expect(time.speed).toBe(10);
  });
  // At 60 times the speed a cough would fill the hole.
  test('a voice only counts at normal speed', () => {
    const time = new TimeControl();
    expect(time.feeding(0.7, 0)).toBe(0.7);
    for (const speed of [0, 10, 60] as const) {
      time.speed = speed;
      expect(time.feeding(1, 0)).toBe(0);
      expect(time.speed).toBe(speed);
    }
  });
  test('holding the button goes back to normal speed and feeds', () => {
    const time = new TimeControl();
    time.speed = 60;
    expect(time.feeding(0, 0.8)).toBe(0.8);
    expect(time.speed).toBe(1);
  });
});
