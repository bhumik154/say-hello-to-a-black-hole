import type { MicProblem } from '../app/state';

/** What happened and what to do about it. */
export const MIC_MESSAGES: Record<MicProblem, string> = {
  blocked: 'The microphone is blocked. Allow it in your browser\'s site settings and turn it on again, or hold the button to feed the hole.',
  dismissed: 'The microphone is still off. Turn it on to be asked again, or hold the button to feed the hole.',
  missing: 'No microphone found. Plug one in and turn it on, or hold the button to feed the hole.',
  busy: 'Another program is using the microphone. Close it and try again, or hold the button to feed the hole.',
  unsupported: 'This browser does not let pages use a microphone. Hold the button to feed the hole.',
  disconnected: 'The microphone was disconnected. Plug it back in and turn it on, or hold the button to feed the hole.',
  failed: 'The microphone did not start. Try again, or hold the button to feed the hole.',
};
