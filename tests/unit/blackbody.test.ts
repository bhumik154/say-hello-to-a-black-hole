import { describe, expect, test } from 'vitest';
import { glowTable, toLinearSrgb, visible } from '../../src/physics/blackbody';
import { fixtures, relativeError } from './reference';

describe('the colour of something hot', () => {
  test.each(fixtures.glow)('at $kelvin K matches the reference', ({ kelvin, xyz }) => {
    visible(kelvin).forEach((value, i) => expect(relativeError(value, xyz[i] ?? NaN)).toBeLessThan(0.001));
  });

  test.each([2500, 4500, 6500, 10000])('at %i K matches the published blackbody colours', (t) => {
    // Kim et al. 2002, a standard fit to the Planckian locus
    const x = t < 4000
      ? -0.2661239e9 / t ** 3 - 0.2343589e6 / t ** 2 + 0.8776956e3 / t + 0.17991
      : -3.0258469e9 / t ** 3 + 2.1070379e6 / t ** 2 + 0.2226347e3 / t + 0.24039;
    const y = t < 4000
      ? -0.9549476 * x ** 3 - 1.37418593 * x ** 2 + 2.09137015 * x - 0.16748867
      : 3.081758 * x ** 3 - 5.8733867 * x ** 2 + 3.75112997 * x - 0.37001483;
    const [X, Y, Z] = visible(t);
    expect(X / (X + Y + Z)).toBeCloseTo(x, 2);
    expect(Y / (X + Y + Z)).toBeCloseTo(y, 2);
  });

  test('sRGB white comes out as equal parts', () => {
    toLinearSrgb([0.95047, 1, 1.08883]).forEach((c) => expect(c).toBeCloseTo(1, 3));
  });
});

test('reading between the entries of the table is accurate', () => {
  const table = glowTable(512, 800, 20000);
  const at = (kelvin: number) => {
    const place = (Math.log(kelvin / 800) / Math.log(20000 / 800)) * 511;
    const i = Math.floor(place), part = place - i;
    return [0, 1, 2].map((c) => (table[i * 4 + c] ?? NaN) * (1 - part) + (table[i * 4 + 4 + c] ?? NaN) * part);
  };
  const white = visible(6500)[1];
  for (const kelvin of [1503, 2507, 4511, 7013, 12007]) {
    const expected = toLinearSrgb(visible(kelvin)).map((c) => c / white);
    at(kelvin).forEach((c, i) => expect(Math.abs(c - (expected[i] ?? NaN)) / Math.max(...expected)).toBeLessThan(0.005));
  }
});
