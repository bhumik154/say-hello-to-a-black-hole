/** Sound must be this many times louder than the room to count as feeding. */
const THRESHOLD = 2;

/** Quieter than this is silence, whatever the microphone says. */
const QUIETEST_ROOM = 0.001;

/** Seconds to settle on a quieter room. Short, so any pause in speech is enough. */
const FALL = 0.3;

/** Growth per second towards a louder room. Slow, so a long hello is not taken for the room. */
const RISE = 0.03;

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

/** Keeps track of how loud the room is while nobody is feeding the hole. */
export class NoiseFloor {
  level: number;

  constructor(start: number) {
    this.level = Math.max(start, QUIETEST_ROOM);
  }

  follow(loudness: number, dt: number): void {
    const room = Math.max(loudness, QUIETEST_ROOM);
    if (room < this.level) this.level += (room - this.level) * (1 - Math.exp(-dt / FALL));
    else this.level = Math.min(this.level * Math.exp(RISE * dt), room);
  }
}
