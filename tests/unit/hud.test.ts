import { expect, test } from 'vitest';
import { statusText } from '../../src/ui/hud';

const alive = { phase: 'alive', full: false, accretion: 0 } as const;

test.each([
  ['the hole is gone', { ...alive, phase: 'ended' }, 'on', 'Gone. A new one is forming'],
  ['it has reached the mass limit', { ...alive, full: true, accretion: 26000 }, 'on', 'Full. It cannot take any more'],
  ['the room is being measured', alive, 'calibrating', 'Measuring the room. Stay quiet'],
  ['the visitor is making noise', { ...alive, accretion: 5000 }, 'on', 'Feeding'],
  ['the visitor holds the button without a mic', { ...alive, accretion: 5000 }, 'off', 'Feeding'],
  ['the room is silent', alive, 'on', 'Evaporating. Make some noise'],
  ['nobody is feeding it', alive, 'off', 'Evaporating. Hold the button to feed it'],
] as const)('says so when %s', (_when, hole, mic, text) => {
  expect(statusText(hole, mic)).toBe(text);
});
