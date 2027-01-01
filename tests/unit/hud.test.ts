import { expect, test } from 'vitest';
import { statusText } from '../../src/ui/hud';

const alive = { phase: 'alive', full: false, accretion: 0 } as const;

test.each([
  ['the hole is gone', { ...alive, phase: 'ended' }, 'ready', 'evaporated, a new one is forming'],
  ['it has reached the mass limit', { ...alive, full: true, accretion: 26000 }, 'ready', 'full, it cannot take any more'],
  ['the room is being measured', alive, 'calibrating', 'calibrating…'],
  ['there is no microphone', alive, 'unavailable', 'mic unavailable, evaporation only'],
  ['the visitor is making noise', { ...alive, accretion: 5000 }, 'ready', 'feeding'],
  ['the room is silent', alive, 'ready', 'quiet'],
] as const)('says so when %s', (_when, hole, mic, text) => {
  expect(statusText(hole, mic)).toBe(text);
});
