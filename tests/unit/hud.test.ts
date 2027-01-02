import { expect, test } from 'vitest';
import { statusText } from '../../src/ui/hud';

const alive = { phase: 'alive', full: false, accretion: 0, doomed: false } as const;

test.each([
  ['the hole is gone', { ...alive, phase: 'ended' }, 'on', 1, 1, 'Gone'],
  ['it has reached the mass limit', { ...alive, full: true, accretion: 26000 }, 'on', 1, 1, 'Full. It cannot take any more'],
  ['the room is being measured', alive, 'calibrating', 1, 1, 'Measuring the room. Stay quiet'],
  ['the visitor is making noise', { ...alive, accretion: 5000 }, 'on', 1, 1, 'Feeding'],
  ['the visitor holds the button without a mic', { ...alive, accretion: 5000 }, 'off', 1, 1, 'Feeding'],
  ['the room is silent', alive, 'on', 1, 1, 'Evaporating. Make some noise'],
  ['nobody is feeding it', alive, 'off', 1, 1, 'Evaporating. Hold the button to feed it'],
  ['no voice could save it any more', { ...alive, doomed: true, accretion: 26000 }, 'on', 1, 1, 'Too small to save now'],
  ['the end is slowed down', { ...alive, doomed: true }, 'on', 1, 0.5, 'Slowed down so you can see the end'],
  ['time is paused', alive, 'on', 0, 0, 'Paused. Hold the button to go on'],
  ['time runs faster', alive, 'on', 10, 10, '10 times faster. Hold the button to go back'],
  ['faster time brakes for the end', { ...alive, doomed: true }, 'on', 60, 12, 'Slowing down for the end'],
  ['faster time has become slow motion', { ...alive, doomed: true }, 'on', 60, 0.5, 'Slowed down so you can see the end'],
] as const)('says so when %s', (_when, hole, mic, speed, pace, text) => {
  expect(statusText(hole, mic, speed, pace)).toBe(text);
});
