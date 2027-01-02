import { describe, expect, test } from 'vitest';
import { START_MASS } from '../../src/app/hole';
import { farewells, FAREWELLS, flash, FLASH_SECONDS, summarise, worldYears } from '../../src/app/ending';
import { seeded } from '../../src/app/random';
import { lifetime } from '../../src/physics/hawking';

const NATURAL = lifetime(START_MASS);

describe('the summary', () => {
  test('of a hole that was fed', () => {
    expect(summarise({ lived: NATURAL + 29, eaten: 640_000, heaviest: 1_104_000 })).toEqual({
      lived: '1 min 12 s',
      fed: '640,000 kg, which bought it 29 s',
      heaviest: '1,104,000 kg',
      energy: 'As much as the whole world uses in 219 years',
    });
  });
  test('of a hole that was left alone', () => {
    const { lived, fed } = summarise({ lived: NATURAL, eaten: 0, heaviest: START_MASS });
    expect(lived).toBe('43 s');
    expect(fed).toBe('Nothing. You left it alone');
  });
  test('energy is mass times the speed of light squared, over 592 EJ a year', () => {
    expect(worldYears(START_MASS)).toBeCloseTo((8e5 * 299792458 ** 2) / 592e18, 9);
  });
});

describe('the line at the end', () => {
  test('is another one every time, until all have been used', () => {
    for (let seed = 1; seed < 20; seed++) {
      const next = farewells(seeded(seed));
      const first = FAREWELLS.map(next);
      expect(new Set(first).size).toBe(FAREWELLS.length);
      // and the next round does not start with the line that was just there
      expect(next()).not.toBe(first.at(-1));
    }
  });
  test('comes in another order on another visit', () => {
    expect(FAREWELLS.map(farewells(seeded(1)))).not.toEqual(FAREWELLS.map(farewells(seeded(2))));
  });
  test('has no long dashes', () => {
    expect(FAREWELLS.join()).not.toMatch(/[\u2013\u2014]/);
  });
});

describe('the flash', () => {
  test('starts and ends dark, and comes once', () => {
    expect(flash(0)).toBe(0);
    expect(flash(FLASH_SECONDS)).toBe(0);
    expect(flash(FLASH_SECONDS * 10)).toBe(0);
    let turns = 0, rising = true;
    for (let t = 0.01; t < FLASH_SECONDS; t += 0.01) {
      const up = flash(t) > flash(t - 0.01);
      if (up !== rising) { turns++; rising = up; }
    }
    expect(turns).toBe(1);
  });
  test('swells softly to full brightness', () => {
    let steepest = 0, peak = 0;
    for (let t = 0; t < FLASH_SECONDS; t += 1 / 60) {
      steepest = Math.max(steepest, Math.abs(flash(t + 1 / 60) - flash(t)));
      peak = Math.max(peak, flash(t));
    }
    expect(peak).toBeGreaterThan(0.99);
    expect(steepest).toBeLessThan(0.1);
  });
});
