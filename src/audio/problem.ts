import type { MicProblem } from '../app/state';

/** What went wrong, from the browser's error and its stored permission if it will tell us. */
export function micProblem(reason: unknown, permission: PermissionState | null): MicProblem {
  const name = reason instanceof Error || reason instanceof DOMException ? reason.name : '';
  switch (name) {
    // Closing the question and answering no give the same error. Only the stored answer differs.
    case 'NotAllowedError': return permission === 'prompt' ? 'dismissed' : 'blocked';
    case 'NotFoundError': return 'missing';
    case 'NotReadableError': return 'busy';
    case 'NotSupportedError':
    case 'SecurityError':
    case 'TypeError': return 'unsupported';
    default: return 'failed';
  }
}
