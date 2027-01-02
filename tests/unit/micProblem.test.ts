import { expect, test } from 'vitest';
import { micProblem } from '../../src/audio/problem';

const error = (name: string) => new DOMException('', name);

test.each([
  ['the visitor said no', error('NotAllowedError'), 'denied', 'blocked'],
  ['the visitor closed the question', error('NotAllowedError'), 'prompt', 'dismissed'],
  ['the browser cannot tell which', error('NotAllowedError'), null, 'blocked'],
  ['there is no microphone', error('NotFoundError'), 'granted', 'missing'],
  ['another program is using it', error('NotReadableError'), 'granted', 'busy'],
  ['the browser has no microphone support', error('NotSupportedError'), null, 'unsupported'],
  ['the page may not ask', new TypeError('getUserMedia'), null, 'unsupported'],
  ['anything else', error('AbortError'), null, 'failed'],
] as const)('%s', (_when, reason, permission, problem) => {
  expect(micProblem(reason, permission)).toBe(problem);
});
