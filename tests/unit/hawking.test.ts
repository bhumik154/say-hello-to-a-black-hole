import { describe, expect, test } from 'vitest';
import { evaporate, evaporationRate, lifetime, power, temperature } from '../../src/physics/hawking';
import { fixtures, relativeError } from './reference';

describe.each(fixtures.hawking)('Hawking radiation at $massKg kg', (ref) => {
  test('temperature matches the reference', () => {
    expect(relativeError(temperature(ref.massKg), ref.temperatureK)).toBeLessThan(1e-9);
  });
  test('power matches the reference', () => {
    expect(relativeError(power(ref.massKg), ref.powerW)).toBeLessThan(1e-9);
  });
  test('mass loss rate matches the reference', () => {
    expect(relativeError(evaporationRate(ref.massKg), ref.lossKgPerS)).toBeLessThan(1e-9);
  });
  test('lifetime matches the reference', () => {
    expect(relativeError(lifetime(ref.massKg), ref.lifetimeS)).toBeLessThan(1e-9);
  });
});

describe('evaporating over a time step', () => {
  const mass = 8e5;

  test('one long step equals many short ones', () => {
    let m = mass;
    for (let i = 0; i < 4000; i++) m = evaporate(m, 0.01);
    expect(relativeError(m, evaporate(mass, 40))).toBeLessThan(1e-9);
  });

  test('a short step loses mass at the instantaneous rate', () => {
    const dt = 1e-4;
    expect(relativeError((mass - evaporate(mass, dt)) / dt, evaporationRate(mass))).toBeLessThan(1e-4);
  });

  test('mass is still left just before the lifetime is up', () => {
    expect(evaporate(mass, lifetime(mass) * 0.9999)).toBeGreaterThan(0);
  });

  test('nothing is left, and nothing negative, once the lifetime is over', () => {
    expect(evaporate(mass, lifetime(mass) * 1.0001)).toBe(0);
    expect(evaporate(0, 1)).toBe(0);
  });
});
