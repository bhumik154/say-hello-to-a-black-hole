import fixtures from '../../validation/fixtures.json';

export { fixtures };

export const relativeError = (actual: number, expected: number) =>
  Math.abs(actual - expected) / Math.abs(expected);

export const degrees = (radians: number) => (radians * 180) / Math.PI;
