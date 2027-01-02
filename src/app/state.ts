/** Why there is no microphone. */
export type MicProblem =
  | 'blocked' | 'dismissed' | 'missing' | 'busy' | 'unsupported' | 'disconnected' | 'failed';

export type MicState = 'off' | 'asking' | 'calibrating' | 'on';

export interface AppState {
  screen: 'intro' | 'live';
  mic: MicState;
  problem: MicProblem | null;
}

export type AppEvent =
  | { type: 'mic-wanted' }
  | { type: 'mic-granted' }
  | { type: 'mic-ready' }
  | { type: 'mic-skipped' }
  | { type: 'mic-stopped' }
  | { type: 'mic-failed'; problem: MicProblem }
  | { type: 'message-closed' };

export const initial: AppState = { screen: 'intro', mic: 'off', problem: null };

/** No microphone is never a dead end: every way of not having one leads to the hole. */
export function next(state: AppState, event: AppEvent): AppState {
  switch (event.type) {
    case 'mic-wanted': return { ...state, mic: 'asking', problem: null };
    case 'mic-granted': return { ...state, mic: 'calibrating' };
    case 'mic-ready': return { ...state, screen: 'live', mic: 'on' };
    case 'mic-skipped': return { screen: 'live', mic: 'off', problem: null };
    case 'mic-stopped': return { ...state, mic: 'off' };
    case 'mic-failed': return { screen: 'live', mic: 'off', problem: event.problem };
    case 'message-closed': return { ...state, problem: null };
  }
}
