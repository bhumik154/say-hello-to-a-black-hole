import { describe, expect, test } from 'vitest';
import { initial, next, type AppEvent, type AppState } from '../../src/app/state';

const after = (...events: AppEvent[]): AppState => events.reduce(next, initial);

describe('the first visit', () => {
  test('opens on the intro with the microphone off', () => {
    expect(initial).toEqual({ screen: 'intro', mic: 'off', problem: null });
  });
  test('stays on the intro while the browser asks and the room is measured', () => {
    expect(after({ type: 'mic-wanted' })).toMatchObject({ screen: 'intro', mic: 'asking' });
    expect(after({ type: 'mic-wanted' }, { type: 'mic-granted' })).toMatchObject({ screen: 'intro', mic: 'calibrating' });
  });
  test('starts once the microphone is ready', () => {
    expect(after({ type: 'mic-wanted' }, { type: 'mic-granted' }, { type: 'mic-ready' }))
      .toEqual({ screen: 'live', mic: 'on', problem: null });
  });
  test('starts without a microphone', () => {
    expect(after({ type: 'mic-skipped' })).toEqual({ screen: 'live', mic: 'off', problem: null });
  });
  test('a refused microphone starts it anyway and says why', () => {
    expect(after({ type: 'mic-wanted' }, { type: 'mic-failed', problem: 'blocked' }))
      .toEqual({ screen: 'live', mic: 'off', problem: 'blocked' });
  });
  test('skipping while the browser is still asking starts it', () => {
    expect(after({ type: 'mic-wanted' }, { type: 'mic-skipped' })).toMatchObject({ screen: 'live', mic: 'off' });
  });
});

describe('changing your mind later', () => {
  const live = after({ type: 'mic-skipped' });
  test('asking again keeps the hole on screen and clears the old message', () => {
    expect(next({ ...live, problem: 'blocked' }, { type: 'mic-wanted' }))
      .toEqual({ screen: 'live', mic: 'asking', problem: null });
  });
  test('stopping turns the microphone off', () => {
    expect(next({ ...live, mic: 'on' }, { type: 'mic-stopped' })).toEqual(live);
  });
  test('unplugging it is explained', () => {
    expect(next({ ...live, mic: 'on' }, { type: 'mic-failed', problem: 'disconnected' }))
      .toMatchObject({ mic: 'off', problem: 'disconnected' });
  });
  test('the message can be closed', () => {
    expect(next({ ...live, problem: 'missing' }, { type: 'message-closed' }).problem).toBeNull();
  });
});
