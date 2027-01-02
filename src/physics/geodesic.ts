import { clockRate } from './schwarzschild';

export type Vec3 = [number, number, number];

export interface Quality {
  /** Step length as a fraction of the distance to the hole. */
  step: number;
  maxSteps: number;
  /** A ray this far out, in Schwarzschild radii, and still leaving is done. */
  escapeRadius: number;
}

export const QUALITY = {
  low: { step: 0.3, maxSteps: 80, escapeRadius: 60 },
  medium: { step: 0.2, maxSteps: 120, escapeRadius: 80 },
  high: { step: 0.1, maxSteps: 250, escapeRadius: 120 },
} as const satisfies Record<string, Quality>;

export interface TraceResult {
  /** 'lost' means the step budget ran out with the ray still near the hole. */
  outcome: 'captured' | 'escaped' | 'lost';
  /** Unit vector the ray ends up travelling along. */
  direction: Vec3;
  /** Points where the ray crossed the disk plane, y = 0, in order. */
  crossings: Vec3[];
  steps: number;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const addScaled = (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const normalize = (a: Vec3): Vec3 => addScaled([0, 0, 0], a, 1 / Math.hypot(...a));

/**
 * Turns the direction a static camera sees into a starting velocity.
 *
 * Space is stretched radially near the hole, so the sideways part picks up a
 * factor 1 / sqrt(1 - 1/r). With this the ray has exactly the impact parameter
 * the camera should measure.
 */
function launch(position: Vec3, direction: Vec3, bending: number): Vec3 {
  if (bending === 0) return direction;
  const r = Math.hypot(...position);
  const outward = addScaled([0, 0, 0], position, 1 / r);
  const radial = dot(direction, outward);
  const sideways = addScaled(direction, outward, -radial);
  return addScaled(addScaled([0, 0, 0], outward, radial), sideways, 1 / clockRate(r));
}

/**
 * Follows a light ray backwards from the camera.
 *
 * Null paths around a Schwarzschild hole satisfy u'' + u = (3/2) u^2 with
 * u = 1/r. Written as motion in flat space, that is an inward pull of
 * (3/2) h^2 / r^4, where h is the ray's constant angular momentum. Leapfrog
 * steps keep h exact and the error bounded.
 *
 * This is the CPU twin of the shader, used to test the method.
 */
export function trace(position: Vec3, direction: Vec3, quality: Quality, bending = 1): TraceResult {
  let p = position;
  let v = launch(position, direction, bending);
  const r2 = dot(p, p);
  const h2 = r2 * dot(v, v) - dot(p, v) ** 2;
  const pull = (q: Vec3) => (-1.5 * bending * h2) / dot(q, q) ** 2.5;

  const crossings: Vec3[] = [];
  const done = (outcome: TraceResult['outcome'], steps: number): TraceResult =>
    ({ outcome, direction: normalize(v), crossings, steps });

  for (let i = 0; i < quality.maxSteps; i++) {
    const r = Math.hypot(...p);
    if (r < 1) return done('captured', i);
    if (r > quality.escapeRadius && dot(p, v) > 0) return done('escaped', i);

    const ds = quality.step * Math.max(r - 0.9, 0.1);
    v = addScaled(v, p, (pull(p) * ds) / 2);
    const next = addScaled(p, v, ds);
    if (p[1] * next[1] < 0) {
      crossings.push(addScaled(p, v, (ds * p[1]) / (p[1] - next[1])));
    }
    v = addScaled(v, next, (pull(next) * ds) / 2);
    p = next;
  }
  return done('lost', quality.maxSteps);
}
