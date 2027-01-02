import { expect, test, type Page } from '@playwright/test';
import fixtures from '../../validation/fixtures.json' with { type: 'json' };
import { angleBetween, degrees, QUALITIES, ray, run, settings, type QualityName } from './bench';
import type { Job } from './harness';

const ENDS = 'Path p = followLight(a.xyz, b.xyz, b.w); return vec4(p.direction, float(p.outcome));';
const CAPTURED = 1, ESCAPED = 0, LOST = 2;

/** Half the angle the shadow covers, found by following 4,000 rays across its edge. */
async function shadow(page: Page, rCam: number, quality: QualityName, sabotage?: Job['sabotage']) {
  const real = fixtures.shadowAngle.find((s) => s.rCam === rCam)?.angle ?? NaN;
  const angles = Array.from({ length: 4000 }, (_, i) => real * (0.96 + (0.08 * i) / 4000));
  const ends = await run(page, {
    use: ['geodesic'], body: ENDS, uniforms: settings(quality), sabotage,
    inputs: angles.map((angle) => [...ray(rCam, 0.3, angle, 0.7).slice(0, 7), 1]),
  });
  const first = ends.findIndex((end) => end[3] === ESCAPED);
  expect(first, 'the edge is in range').toBeGreaterThan(0);
  return { real, seen: angles[first] ?? NaN };
}

for (const [quality, tolerance] of [['low', 0.006], ['medium', 0.003], ['high', 0.001]] as const) {
  test(`the shadow has the right size at ${quality} quality`, async ({ page }) => {
    for (const { rCam } of fixtures.shadowAngle) {
      const { real, seen } = await shadow(page, rCam, quality);
      expect(Math.abs(seen / real - 1)).toBeLessThan(tolerance);
    }
  });
}

const bending = async (page: Page, sabotage?: Job['sabotage']) => {
  const ends = await run(page, {
    use: ['geodesic'], body: ENDS, sabotage,
    uniforms: { uStep: 0.1, uMaxSteps: 600, uEscape: 2000 },
    inputs: fixtures.deflection.map(({ impact }) => [2000, 0, impact, 0, -1, 0, 0, 1]),
  });
  return ends.map(([x = NaN, , z = NaN], i) => {
    const bent = (Math.atan2(-z, -x) + 2 * Math.PI) % (2 * Math.PI);
    return Math.abs(bent / (fixtures.deflection[i]?.angle ?? NaN) - 1);
  });
};

test('light bends by the right amount', async ({ page }) => {
  for (const error of await bending(page)) expect(error).toBeLessThan(0.01);
});

test('these tests notice a wrong bending law', async ({ page }) => {
  const wrong: [string, string] = ['-1.5 *', '-1.45 *'];
  expect(Math.max(...await bending(page, wrong))).toBeGreaterThan(0.02);
  const { real, seen } = await shadow(page, 21.6, 'high', wrong);
  expect(Math.abs(seen / real - 1)).toBeGreaterThan(0.005);
});

const allowed = { low: [0.14, 0.6], medium: [0.05, 0.25], high: [0.01, 0.05] } as const;

for (const quality of QUALITIES) {
  test(`light meets the disk and the sky in the right places at ${quality} quality`, async ({ page }) => {
    const inputs = fixtures.paths.map((p) => [...ray(p.rCam, p.elevation, p.viewAngle, p.roll).slice(0, 7), 1]);
    const job = { use: ['geodesic'] as Job['use'], uniforms: settings(quality), inputs };
    const ends = await run(page, { ...job, body: ENDS });
    const first = await run(page, { ...job, body: 'Path p = followLight(a.xyz, b.xyz, b.w); return vec4(p.at[0].xz, p.at[0].y, float(p.crossings));' });
    fixtures.paths.forEach((path, i) => {
      const end = ends[i] ?? [], hit = first[i] ?? [];
      const shadowEdge = fixtures.shadowAngle.find((s) => s.rCam === path.rCam)?.angle ?? NaN;
      const grazing = path.viewAngle < 1.15 * shadowEdge ? 4 : 1; // going round the hole magnifies errors
      expect(end[3]).toBe(ESCAPED);
      expect(angleBetween(end.slice(0, 3), path.leaves)).toBeLessThan(allowed[quality][1] * grazing);
      const onDisk = path.crossings.filter(({ r }) => r > 3 && r < 11.25);
      expect(hit[3]).toBe(onDisk.length);
      const there = onDisk[0];
      if (there) {
        expect(Math.hypot((hit[0] ?? NaN) - there.x, (hit[1] ?? NaN) - there.z)).toBeLessThan(allowed[quality][0] * grazing);
        expect(hit[2]).toBeGreaterThan(0);
        expect(hit[2]).toBeLessThanOrEqual(1);
      }
    });
  });

  test(`no ray runs out of steps at ${quality} quality, however small the hole looks`, async ({ page }) => {
    const inputs: number[][] = [];
    for (const rCam of [12.5, 21.6, 60, 300, 864]) for (const elevation of [0.01, 0.23, 1.4]) for (let i = 0; i < 2000; i++) {
      inputs.push([...ray(rCam, elevation, (14 / rCam) * Math.sqrt((i + 0.5) / 2000), i * 2.39996).slice(0, 7), 1]);
    }
    const ends = await run(page, { use: ['geodesic'], body: ENDS, uniforms: settings(quality), inputs });
    expect(ends.filter((end) => end[3] === LOST).length).toBe(0);
    expect(ends.some((end) => end[3] === CAPTURED)).toBe(true);
    expect(ends.flat().every(Number.isFinite)).toBe(true);
  });
}

test('with bending off, light goes straight', async ({ page }) => {
  const inputs = [[8, 0], [20, 2], [40, -1]].map(([angle = 0, roll = 0]) => [...ray(21.6, 0.23, (angle * Math.PI) / 180, roll).slice(0, 7), 0]);
  const ends = await run(page, { use: ['geodesic'], body: ENDS, uniforms: settings('medium'), inputs });
  // 32-bit numbers, and an arccosine close to 1, leave a few hundredths of a degree
  ends.forEach((end, i) => expect(angleBetween(end.slice(0, 3), (inputs[i] ?? []).slice(4, 7))).toBeLessThan(0.05));
  expect(degrees(1)).toBeCloseTo(57.3, 1);
});
