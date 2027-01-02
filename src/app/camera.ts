/** Closer than this, in hole radii, the disk starts to fill the view. */
export const COMFORT_RATIO = 18;

/**
 * Camera distance after the hole's radius changes.
 *
 * A growing hole may loom a little, then the camera backs away with it. Someone
 * who zoomed in keeps the view they chose. A shrinking hole is left to shrink.
 */
export function followDistance(distance: number, radiusBefore: number, radiusNow: number): number {
  if (radiusNow <= radiusBefore) return distance;
  const ratio = Math.min(distance / radiusBefore, COMFORT_RATIO);
  return Math.max(distance, ratio * radiusNow);
}
