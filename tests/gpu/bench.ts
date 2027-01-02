import type { Page } from '@playwright/test';
import { QUALITY } from '../../src/physics/geodesic';
import type { Job } from './harness';

export const BENCH = 'http://localhost:3060/tests/gpu/harness.html';

export async function run(page: Page, job: Job): Promise<number[][]> {
  await page.goto(BENCH);
  await page.waitForFunction(() => 'run' in window);
  return page.evaluate((job) => (window as unknown as { run(job: Job): number[][] }).run(job), job);
}

export type QualityName = keyof typeof QUALITY;
export const QUALITIES = Object.keys(QUALITY) as QualityName[];

export const settings = (name: QualityName) => ({
  uStep: QUALITY[name].step, uMaxSteps: QUALITY[name].maxSteps, uEscape: QUALITY[name].escapeRadius,
});

type Triple = [number, number, number];

/** Camera above the disk plane, looking `angle` away from the hole, `roll` round from straight up. */
export function ray(rCam: number, elevation: number, angle: number, roll: number): number[] {
  const [se, ce, sa, ca] = [Math.sin(elevation), Math.cos(elevation), Math.sin(angle), Math.cos(angle)];
  const look: Triple = [
    sa * Math.sin(roll), -ca * se + sa * Math.cos(roll) * ce, -ca * ce - sa * Math.cos(roll) * se];
  return [0, rCam * se, rCam * ce, 0, ...look, 0];
}

export const degrees = (radians: number) => (radians * 180) / Math.PI;

export function angleBetween(a: number[], b: number[]): number {
  const dot = a.reduce((sum, x, i) => sum + x * (b[i] ?? NaN), 0);
  const size = Math.hypot(...a) * Math.hypot(...b);
  return degrees(Math.acos(Math.min(dot / size, 1)));
}
