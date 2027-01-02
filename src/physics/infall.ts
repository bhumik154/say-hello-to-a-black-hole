import { clockRate } from './schwarzschild';

/**
 * Received over sent frequency for a source dropped from rest at `r0`, sending
 * straight outwards to a static listener at `rCam`. Falls to zero at the horizon.
 */
export function infallShift(r: number, r0: number, rCam: number): number {
  if (r <= 1) return 0;
  const fallSpeed = Math.sqrt(Math.max(1 / r - 1 / r0, 0));
  return (1 - 1 / r) / (clockRate(r0) + fallSpeed) / clockRate(rCam);
}
