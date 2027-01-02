import { C, HBAR, K_B } from './constants';

type Triple = [number, number, number];

const PLANCK = 2 * Math.PI * HBAR;

/** A lopsided bell curve over wavelength in nanometres. */
const lobe = (nm: number, peak: number, height: number, left: number, right: number) =>
  height * Math.exp(-(((nm - peak) * (nm < peak ? left : right)) ** 2) / 2);

/** How strongly the eye responds: CIE 1931, in the fit by Wyman, Sloan and Shirley (2013). */
const eye = (nm: number): Triple => [
  lobe(nm, 599.8, 1.056, 0.0264, 0.0323) + lobe(nm, 442, 0.362, 0.0624, 0.0374) + lobe(nm, 501.1, -0.065, 0.049, 0.0382),
  lobe(nm, 568.8, 0.821, 0.0213, 0.0247) + lobe(nm, 530.9, 0.286, 0.0613, 0.0322),
  lobe(nm, 437, 1.217, 0.0845, 0.0278) + lobe(nm, 459, 0.681, 0.0385, 0.0725),
];

const STEP = 2;

/**
 * Visible light from a blackbody, as CIE X, Y and Z.
 *
 * Y is the brightness an eye sees. Near 6,500 K it grows roughly as the fourth
 * power of the temperature, like the total power. For cooler bodies it falls
 * faster, because most of their light is infrared.
 */
export function visible(kelvin: number): Triple {
  const sum: Triple = [0, 0, 0];
  for (let nm = 360; nm <= 830; nm += STEP) {
    const metres = nm * 1e-9;
    const radiance = (2 * PLANCK * C ** 2) / metres ** 5
      / Math.expm1((PLANCK * C) / (metres * K_B * kelvin));
    const response = eye(nm);
    for (const i of [0, 1, 2] as const) sum[i] += radiance * response[i] * STEP * 1e-9;
  }
  return sum;
}

export const toLinearSrgb = ([x, y, z]: Triple): Triple => [
  3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
  -0.969266 * x + 1.8760108 * y + 0.041556 * z,
  0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
];

/**
 * Colour and brightness for evenly spaced log temperatures, four numbers each:
 * linear sRGB, then brightness. Scaled so that 6,500 K has brightness 1.
 */
export function glowTable(entries: number, coolest: number, hottest: number): Float32Array<ArrayBuffer> {
  const table = new Float32Array(entries * 4);
  const white = visible(6500)[1];
  for (let i = 0; i < entries; i++) {
    const light = visible(coolest * (hottest / coolest) ** (i / (entries - 1)));
    table.set([...toLinearSrgb(light), light[1]].map((c) => c / white), i * 4);
  }
  return table;
}
