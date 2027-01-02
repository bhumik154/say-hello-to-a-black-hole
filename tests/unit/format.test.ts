import { describe, expect, test } from 'vitest';
import { formatDuration, formatMass, formatScientific } from '../../src/ui/format';

test.each([[8e5, '800,000 kg'], [796_543, '797,000 kg'], [2.4e6, '2,400,000 kg'], [412, '0 kg'], [0, '0 kg']])(
  'mass %f', (kg, text) => expect(formatMass(kg)).toBe(text));

describe('time left', () => {
  test.each([[43.07, '43 s'], [9.96, '10.0 s'], [3.21, '3.2 s'], [0, '0.0 s'], [0.0841, '84 ms'], [0.0004, '0 ms'], [59.9, '1 min 0 s'],
    [145, '2 min 25 s'], [1163, '19 min 23 s']])('%f seconds', (s, text) => expect(formatDuration(s)).toBe(text));
});

test.each([[1.188e-21, 'm', '1.19 × 10⁻²¹ m'], [1.534e17, 'K', '1.53 × 10¹⁷ K'], [9.999e5, 'W', '1.00 × 10⁶ W']])(
  '%f in %s', (value, unit, text) => expect(formatScientific(value, unit)).toBe(text));
