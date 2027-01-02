import { describe, expect, test } from 'vitest';
import { Hole, MASS_LIMIT, START_MASS } from '../../src/app/hole';
import { FixedStep } from '../../src/app/loop';
import { FINALE, pace, pictureSpeed, SLOWEST, TimeControl, type Speed } from '../../src/app/time';
import { lifetime } from '../../src/physics/hawking';

/** Runs a whole life the way the page does, and says how long it took to watch. */
function watch(speed: Speed, fps: number, mass = START_MASS) {
  const hole = new Hole();
  hole.begin();
  hole.mass = mass;
  const clock = new FixedStep(1 / 120);
  let seconds = 0, finale = 0;
  while (hole.phase === 'alive') {
    for (let i = clock.advance(1 / fps); i > 0; i--) {
      const left = lifetime(hole.mass);
      hole.step(clock.seconds * pace(speed, left), 0);
    }
    seconds += 1 / fps;
    if (lifetime(hole.mass) < FINALE) finale += 1 / fps;
  }
  return { hole, seconds, finale };
}

describe('the speed of time', () => {
  test('is what was chosen while there is plenty left', () => {
    for (const speed of [0, 1, 10, 60] as const) expect(pace(speed, 1000)).toBe(speed);
  });

  test('slows down for the end without a jump', () => {
    expect(pace(1, FINALE)).toBe(1);
    expect(pace(1, FINALE * 0.999)).toBeCloseTo(0.999, 6);
    expect(pace(1, 0)).toBe(SLOWEST);
    expect(pace(60, 0)).toBe(SLOWEST);
  });

  test('stands still when paused, even at the very end', () => {
    expect(pace(0, 0)).toBe(0);
  });

  test.each([30, 60, 120])('the last moments take about 7.6 s to watch at %i frames a second', (fps) => {
    expect(Math.abs(watch(1, fps).finale - 7.6)).toBeLessThan(0.2);
  });

  for (const speed of [1, 10, 60] as const) {
    test.each([30, 60, 120])(`at ${speed}x the hole still lives its own 43 s, at %i frames a second`, (fps) => {
      expect(watch(speed, fps).hole.life.lived).toBeCloseTo(lifetime(START_MASS), 6);
    });
  }

  test('a full hole can be seen to its end in about half a minute', () => {
    const { seconds } = watch(60, 60, MASS_LIMIT);
    expect(seconds).toBeGreaterThan(28);
    expect(seconds).toBeLessThan(36);
  });
});

describe('the speed of the picture', () => {
  // Faster gas would flicker, which can trigger seizures.
  test('never goes above normal', () => {
    expect(pictureSpeed(60)).toBe(1);
    expect(pictureSpeed(1)).toBe(1);
  });
  test('slows down with time, but never looks frozen', () => {
    expect(pictureSpeed(0.5)).toBe(0.5);
    expect(pictureSpeed(SLOWEST)).toBe(0.25);
  });
  test('goes on while the hole is paused, so there is something to look at', () => {
    expect(pictureSpeed(0)).toBe(1);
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
