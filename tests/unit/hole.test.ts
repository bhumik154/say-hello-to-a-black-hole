import { describe, expect, test } from 'vitest';
import { Hole, MASS_LIMIT, START_MASS } from '../../src/app/hole';
import { evaporationRate, lifetime } from '../../src/physics/hawking';

const STEP = 1 / 120;
const run = (hole: Hole, seconds: number, feeding = 0, step = STEP) => {
  for (let i = 0; i < Math.round(seconds / step); i++) hole.step(step, feeding);
};
const started = () => { const h = new Hole(); h.begin(); return h; };

describe('a hole before the visitor is ready', () => {
  test('keeps all its mass', () => {
    const hole = new Hole();
    run(hole, 60, 1);
    expect(hole.phase).toBe('waiting');
    expect(hole.mass).toBe(START_MASS);
  });
});

describe('a hole left alone', () => {
  test.each([1 / 30, 1 / 60, 1 / 120])('lives for its Hawking lifetime with a %f s step', (step) => {
    const hole = started();
    let t = 0;
    while (hole.phase === 'alive') { hole.step(step, 0); t += step; }
    expect(Math.abs(t - lifetime(START_MASS))).toBeLessThanOrEqual(step * 1.001);
  });

  test('ends with no mass, and stays gone until asked for a new one', () => {
    const hole = started();
    run(hole, lifetime(START_MASS) + 0.1);
    expect(hole.phase).toBe('ended');
    expect(hole.mass).toBe(0);
    run(hole, 30, 1);
    expect(hole.phase).toBe('ended');
    hole.again();
    expect(hole.phase).toBe('alive');
    expect(hole.mass).toBe(START_MASS);
  });

  test('asking for a new one does nothing while this one lives', () => {
    const hole = started();
    run(hole, 10);
    const { mass } = hole;
    hole.again();
    expect(hole.mass).toBe(mass);
  });

  test('beginning twice does not reset it', () => {
    const hole = started();
    run(hole, 10);
    const { mass } = hole;
    hole.begin();
    expect(hole.mass).toBe(mass);
  });
});

describe('feeding', () => {
  test('makes the hole grow', () => {
    const hole = started();
    run(hole, 5, 1);
    expect(hole.mass).toBeGreaterThan(START_MASS);
  });

  test('builds up smoothly instead of jumping', () => {
    const hole = started();
    hole.step(STEP, 1);
    const first = hole.accretion;
    run(hole, 5, 1);
    expect(first).toBeLessThan(hole.accretion * 0.05);
  });

  test('stops at the mass limit and says so', () => {
    const hole = started();
    run(hole, 30, 1);
    expect(hole.full).toBe(false);
    run(hole, 90, 1);
    expect(hole.full).toBe(true);
    expect(hole.mass).toBeLessThanOrEqual(MASS_LIMIT);
    expect(hole.mass).toBeGreaterThan(MASS_LIMIT * 0.99);
  });

  test('a full hole that goes quiet starts losing mass again', () => {
    const hole = started();
    run(hole, 120, 1);
    run(hole, 20, 0);
    expect(hole.full).toBe(false);
    expect(hole.mass).toBeLessThan(MASS_LIMIT);
  });

  test('a new hole does not inherit the last one\'s feeding', () => {
    const hole = started();
    while (hole.phase === 'alive') hole.step(STEP, 0);
    run(hole, 1, 1);
    hole.again();
    expect(hole.accretion).toBe(0);
    expect(hole.fed).toBe(0);
  });
});

describe('the record of a life', () => {
  const toTheEnd = (hole: Hole) => { while (hole.phase === 'alive') hole.step(STEP, 0); };

  test('left alone: 43 s, nothing eaten, never heavier than at the start', () => {
    const hole = started();
    toTheEnd(hole);
    expect(hole.life.lived).toBeCloseTo(lifetime(START_MASS), 6);
    expect(hole.life.eaten).toBe(0);
    expect(hole.life.heaviest).toBe(START_MASS);
  });

  test('counts what it ate, also when it is full and turns most of it away', () => {
    const hole = started();
    let lost = 0;
    for (let i = 0; i < 120 / STEP; i++) { lost += evaporationRate(hole.mass) * STEP; hole.step(STEP, 1); }
    expect(hole.full).toBe(true);
    expect(hole.life.heaviest).toBe(MASS_LIMIT);
    // what went in is what is there now, plus what boiled away
    expect(Math.abs((START_MASS + hole.life.eaten - hole.mass) / lost - 1)).toBeLessThan(0.001);
  });

  test('starts afresh with a new hole', () => {
    const hole = started();
    run(hole, 5, 1);
    toTheEnd(hole);
    expect(hole.life.eaten).toBeGreaterThan(0);
    hole.again();
    expect(hole.life).toEqual({ lived: 0, eaten: 0, heaviest: START_MASS });
  });
});

describe('the point of no return', () => {
  test('comes where the loudest voice can no longer keep up', () => {
    const hole = started();
    expect(hole.doomed).toBe(false);
    hole.mass = 395_000;
    expect(hole.doomed).toBe(false);
    hole.mass = 385_000;
    expect(hole.doomed).toBe(true);
    run(hole, 2, 1);
    hole.mass = 385_000;
    run(hole, 1, 1);
    expect(hole.mass).toBeLessThan(385_000);
  });
});

describe('the light of a fed disk', () => {
  test('follows the voice within a second or two, up and down', () => {
    const hole = started();
    expect(hole.fed).toBe(0);
    run(hole, 0.5, 1);
    expect(hole.fed).toBeGreaterThan(0.5);
    run(hole, 3, 1);
    expect(hole.fed).toBeCloseTo(3, 0);
    run(hole, 4, 0);
    expect(hole.fed).toBeLessThan(0.05);
  });

  test('fades when the hole is full and turns food away', () => {
    const hole = started();
    hole.mass = MASS_LIMIT;
    run(hole, 5, 1);
    expect(hole.full).toBe(true);
    expect(hole.fed).toBeLessThan(0.05);
  });

  // Flashes faster than 3 a second can trigger seizures, so choppy sound must not cause them.
  test.each([3, 5, 10])('does not flash when sound comes and goes %i times a second', (rate) => {
    const hole = started();
    let low = Infinity, high = 0;
    for (let i = 0; i < 8 / STEP; i++) {
      hole.step(STEP, Math.sin(2 * Math.PI * rate * i * STEP) > 0 ? 1 : 0);
      if (i * STEP > 5) { low = Math.min(low, 1 + hole.fed); high = Math.max(high, 1 + hole.fed); }
    }
    expect(high / low).toBeLessThan(1.1);
  });
});
