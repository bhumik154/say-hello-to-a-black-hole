import { expect, test } from 'vitest';
import { LOOKS, lookFrom } from '../../src/app/look';

test('a remembered look is used again', () => {
  expect(lookFrom('white')).toBe('white');
  expect(lookFrom('gold')).toBe('gold');
});
test.each([null, '', 'purple', 'toString'])('%j falls back to gold', (saved) => {
  expect(lookFrom(saved)).toBe('gold');
});
test('gold gas is cooler than white gas', () => {
  expect(LOOKS.gold).toBeLessThan(LOOKS.white);
});
