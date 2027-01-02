import { ISCO, clockRate } from './schwarzschild';

/**
 * Observed over emitted frequency for gas on a circular orbit.
 *
 * Covers Doppler shift, time dilation and the climb out of the gravity well in
 * one expression. `bz` is the photon's impact parameter about the spin axis of
 * the disk, positive on the side moving towards the camera.
 */
export function diskShift(r: number, bz: number, rCam: number): number {
  const omega = Math.sqrt(1 / (2 * r ** 3));
  return Math.sqrt(1 - 1.5 / r) / (1 - omega * bz) / clockRate(rCam);
}

const profile = (r: number) => r ** -0.75 * (1 - Math.sqrt(ISCO / r)) ** 0.25;
const PEAK = profile(ISCO * (7 / 6) ** 2);

/** Temperature of a steady thin disk (Shakura and Sunyaev), scaled to peak at 1. */
export const diskTemperature = (r: number) => (r <= ISCO ? 0 : profile(r) / PEAK);

/**
 * How much hotter the disk gets when more gas falls in: its power is proportional
 * to the flow, and the power of a hot surface to its temperature to the fourth.
 *
 * @param fed extra flow as a multiple of the resting flow
 */
export const heating = (fed: number) => (1 + fed) ** 0.25;
