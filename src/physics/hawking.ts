import { C, G, HBAR, K_B } from './constants';

/**
 * Hawking radiation of a non-spinning hole, treated as a perfect blackbody the
 * size of the horizon. This is the textbook result. Real holes this hot would
 * emit many kinds of particle and die sooner.
 *
 * Mass loss is dM/dt = -LOSS / M^2, with M in kg.
 */
const LOSS = (HBAR * C ** 4) / (15360 * Math.PI * G ** 2);

/** kelvin */
export const temperature = (massKg: number) => (HBAR * C ** 3) / (8 * Math.PI * G * massKg * K_B);

/** kg per second */
export const evaporationRate = (massKg: number) => LOSS / massKg ** 2;

/** watts */
export const power = (massKg: number) => evaporationRate(massKg) * C ** 2;

/** joules, if all of it turns into radiation */
export const restEnergy = (massKg: number) => massKg * C ** 2;

/** seconds until nothing is left, if nothing falls in */
export const lifetime = (massKg: number) => massKg ** 3 / (3 * LOSS);

/**
 * Mass left after `dt` seconds. This is the exact solution, not an Euler step,
 * so the result does not depend on the frame rate and stays stable at the end,
 * where the loss rate goes to infinity.
 */
export const evaporate = (massKg: number, dt: number) =>
  Math.cbrt(Math.max(massKg ** 3 - 3 * LOSS * dt, 0));
