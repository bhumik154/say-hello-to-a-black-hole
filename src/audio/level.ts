/** Sound must be this many times louder than the room to count as feeding. */
const THRESHOLD = 1.6;

/** Loudness of a block of samples. */
export function rms(samples: Float32Array): number {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.sqrt(sum / samples.length);
}

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** How hard the visitor is feeding the hole, 0 to 1. */
export function feedingStrength(level: number, roomLevel: number): number {
  const threshold = roomLevel * THRESHOLD;
  const range = Math.max(threshold, 0.01) * 3;
  return Math.min(Math.max((level - threshold) / range, 0), 1);
}
