import { C, G } from './constants';

/** Lengths are in Schwarzschild radii (r_s = 1) unless a name says metres. */

/** Light can circle the hole here, unstably. */
export const PHOTON_SPHERE = 1.5;

/** Innermost stable circular orbit, which is the inner edge of the disk. */
export const ISCO = 3;

/** Light passing closer than this falls in, so it is the radius of the shadow. */
export const CRITICAL_IMPACT = (3 * Math.sqrt(3)) / 2;

export const radiusInMetres = (massKg: number) => (2 * G * massKg) / C ** 2;

/** Square root of the time-time part of the metric: how slowly a static clock runs. */
export const clockRate = (r: number) => Math.sqrt(1 - 1 / r);

/** Angular radius of the shadow for a static camera, in radians. */
export const shadowAngle = (rCam: number) => Math.asin((CRITICAL_IMPACT * clockRate(rCam)) / rCam);

/** Impact parameter of light seen at `viewAngle` from the direction of the hole. */
export const impactParameter = (rCam: number, viewAngle: number) =>
  (rCam * Math.sin(viewAngle)) / clockRate(rCam);
