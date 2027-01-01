import { describe, expect, test } from 'vitest';
import {
  CRITICAL_IMPACT, PHOTON_SPHERE, impactParameter, radiusInMetres, shadowAngle,
} from '../../src/physics/schwarzschild';
import { fixtures, relativeError } from './reference';

describe('Schwarzschild geometry', () => {
  test('photon sphere matches the reference', () => {
    expect(relativeError(PHOTON_SPHERE, fixtures.photonSphere)).toBeLessThan(1e-9);
  });
  test('critical impact parameter matches the reference', () => {
    expect(relativeError(CRITICAL_IMPACT, fixtures.criticalImpact)).toBeLessThan(1e-12);
  });
  test.each(fixtures.hawking)('radius of a $massKg kg hole in metres', ({ massKg, radiusM }) => {
    expect(relativeError(radiusInMetres(massKg), radiusM)).toBeLessThan(1e-9);
  });
  test.each(fixtures.shadowAngle)('shadow seen from $rCam radii', ({ rCam, angle }) => {
    expect(relativeError(shadowAngle(rCam), angle)).toBeLessThan(1e-12);
  });
  test.each(fixtures.rays)('impact parameter from $rCam radii at $viewAngle rad', (ray) => {
    expect(relativeError(impactParameter(ray.rCam, ray.viewAngle), ray.impact)).toBeLessThan(1e-12);
  });
});
