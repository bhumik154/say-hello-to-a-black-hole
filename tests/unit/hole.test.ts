import { describe, expect, test } from 'vitest';
import { Hole, MASS_LIMIT, REFORM_DELAY, START_MASS } from '../../src/app/hole';
import { lifetime } from '../../src/physics/hawking';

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

  test('ends with no mass, then a new one forms', () => {
    const hole = started();
    run(hole, lifetime(START_MASS) + 0.1);
    expect(hole.phase).toBe('ended');
    expect(hole.mass).toBe(0);
    run(hole, REFORM_DELAY);
    expect(hole.phase).toBe('alive');
    expect(hole.mass).toBeGreaterThan(START_MASS * 0.99);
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
    run(hole, REFORM_DELAY / 2, 1);
    expect(hole.accretion).toBe(0);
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
