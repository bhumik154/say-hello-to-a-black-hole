/** Vertical field of view, degrees. */
export const FIELD_OF_VIEW = 55;

const START = Math.hypot(5, 21);
const DISK_RADIUS = 11.25;

/** Closer than this, in hole radii, the disk starts to fill a wide screen. */
export const COMFORT_RATIO = 18;

/** Closest the camera gets, in hole radii: just outside the rim of the disk. */
export const CLOSEST = 12.5;

/** Starting distance in hole radii: far enough for the whole disk to fit across the screen. */
export function startDistance(aspect: number): number {
  const halfWidth = aspect * Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  return Math.max(START, (1.08 * DISK_RADIUS) / halfWidth);
}

/**
 * Camera distance after the hole's radius changes.
 *
 * A growing hole may loom a little, then the camera backs away with it. Someone
 * who zoomed in keeps the view they chose. A shrinking hole is left to shrink.
 */
export function followDistance(
  distance: number, radiusBefore: number, radiusNow: number, comfort = COMFORT_RATIO,
): number {
  if (radiusNow <= radiusBefore) return distance;
  const ratio = Math.min(distance / radiusBefore, comfort);
  return Math.max(distance, ratio * radiusNow);
}

type Point = [number, number, number];

/** Smallest angle to the vertical, radians. Any closer and the view would flip over. */
const POLE = 0.05;

/** Moves a point around the origin: `around` the vertical axis and `up` from the horizon, radians. */
export function orbit([x, y, z]: Point, around: number, up: number): Point {
  const distance = Math.hypot(x, y, z);
  const azimuth = Math.atan2(x, z) + around;
  const limit = Math.PI / 2 - POLE;
  const height = Math.min(Math.max(Math.asin(y / distance) + up, -limit), limit);
  const flat = distance * Math.cos(height);
  return [flat * Math.sin(azimuth), distance * Math.sin(height), flat * Math.cos(azimuth)];
}
