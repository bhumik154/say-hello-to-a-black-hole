import { describe, expect, test } from 'vitest';
import { QUALITY, trace, type Quality, type Vec3 } from '../../src/physics/geodesic';
import { shadowAngle } from '../../src/physics/schwarzschild';
import { degrees, fixtures, relativeError } from './reference';

/** A ray from a camera on the +x axis, tilted by `angle` from the hole's direction. */
function view(rCam: number, angle: number, quality: Quality, bending = 1) {
  const towards: Vec3 = [-Math.cos(angle), 0, Math.sin(angle)];
  return trace([rCam, 0, 0], towards, quality, bending);
}

/** Smallest view angle that escapes, which is the edge of the shadow. */
function tracedShadow(rCam: number, quality: Quality) {
  let inside = 0, outside = Math.PI / 4;
  for (let i = 0; i < 40; i++) {
    const mid = (inside + outside) / 2;
    if (view(rCam, mid, quality).outcome === 'escaped') outside = mid;
    else inside = mid;
  }
  return outside;
}

describe('tracing light', () => {
  test.each([
    ['low', 0.006], ['medium', 0.003], ['high', 0.001],
  ] as const)('shadow size at %s quality is within %f', (name, tolerance) => {
    for (const { rCam } of fixtures.shadowAngle) {
      expect(relativeError(tracedShadow(rCam, QUALITY[name]), shadowAngle(rCam))).toBeLessThan(tolerance);
    }
  });

  test.each(fixtures.rays)('ray from $rCam radii at $viewAngle rad leaves the right way', (ray) => {
    const result = view(ray.rCam, ray.viewAngle, QUALITY.high);
    expect(result.outcome).toBe('escaped');
    const [x, , z] = result.direction;
    const swept = (Math.atan2(z, x) + 2 * Math.PI) % (2 * Math.PI);
    // one pixel of a 1080p view is about 0.05 degrees
    expect(Math.abs(degrees(swept - (ray.escapeAngle % (2 * Math.PI))))).toBeLessThan(0.05);
  });

  test.each(fixtures.deflection)('bending at impact parameter $impact', ({ impact, angle }) => {
    const far = 20000;
    const result = trace([far, 0, impact], [-1, 0, 0], { step: 0.1, maxSteps: 5000, escapeRadius: far });
    const [x, , z] = result.direction;
    const bent = (Math.atan2(-z, -x) + 2 * Math.PI) % (2 * Math.PI);
    expect(relativeError(bent, angle)).toBeLessThan(0.01);
  });

  test.each(fixtures.paths)('a path in three dimensions meets the disk where it should (from $rCam, rolled $roll)', (path) => {
    const { rCam, elevation: e, viewAngle: a, roll: w } = path;
    const look: Vec3 = [
      Math.sin(a) * Math.sin(w),
      -Math.cos(a) * Math.sin(e) + Math.sin(a) * Math.cos(w) * Math.cos(e),
      -Math.cos(a) * Math.cos(e) - Math.sin(a) * Math.cos(w) * Math.sin(e)];
    const camera: Vec3 = [0, rCam * Math.sin(e), rCam * Math.cos(e)];
    const offBy = (quality: Quality) => {
      const along = trace(camera, look, quality).direction.reduce((sum, d, i) => sum + d * (path.leaves[i] ?? NaN), 0);
      return degrees(Math.acos(Math.min(along, 1)));
    };
    const result = trace(camera, look, QUALITY.high);
    const near = path.crossings.filter(({ r }) => r < 20);
    expect(result.crossings.length).toBeGreaterThanOrEqual(near.length);
    near.forEach(({ x, z }, i) => {
      const [gx, , gz] = result.crossings[i] ?? [NaN, NaN, NaN];
      expect(Math.hypot(gx - x, gz - z)).toBeLessThan(0.02);
    });
    // the error is only the step size: ten times finer steps make it far smaller
    expect(offBy({ step: 0.01, maxSteps: 5000, escapeRadius: 2000 })).toBeLessThan(0.002);
    // rays that graze the ring go most of the way round, which magnifies any error
    const grazing = a < 1.15 * shadowAngle(rCam);
    expect(offBy(QUALITY.high)).toBeLessThan(grazing ? 0.15 : 0.05);
  });

  test('a ray aimed at the hole is captured', () => {
    expect(view(21.6, 0, QUALITY.low).outcome).toBe('captured');
  });

  test('a ray aimed away leaves unbent', () => {
    const result = trace([21.6, 0, 0], [1, 0, 0], QUALITY.low);
    expect(result.outcome).toBe('escaped');
    expect(result.direction[0]).toBeCloseTo(1, 9);
  });

  test('with bending switched off, light travels in a straight line', () => {
    const direction: Vec3 = [-0.8, 0.36, 0.48];
    const result = trace([21.6, 0, 0], direction, QUALITY.medium, 0);
    expect(result.outcome).toBe('escaped');
    direction.forEach((d, i) => expect(result.direction[i]).toBeCloseTo(d, 9));
  });

  test('the far side of the disk is seen over the top of the hole', () => {
    // Camera 10 degrees above the disk, looking just above the shadow. A straight
    // ray passes over everything. A bent one comes down on the disk behind.
    const tilt = (10 * Math.PI) / 180, above = (9 * Math.PI) / 180;
    const camera: Vec3 = [0, 21.6 * Math.sin(tilt), 21.6 * Math.cos(tilt)];
    const ray: Vec3 = [0, -Math.sin(tilt - above), -Math.cos(tilt - above)];
    const behind = (bending: number) =>
      trace(camera, ray, QUALITY.high, bending).crossings.filter(([, , z]) => z < 0)
        .map(([x, , z]) => Math.hypot(x, z)).filter((r) => r > 3 && r < 11.25);
    expect(behind(1).length).toBeGreaterThan(0);
    expect(behind(0)).toEqual([]);
  });
});
