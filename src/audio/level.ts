/** Decibels above the room where feeding starts, and where it is at full strength. */
const FAINT = 6, LOUD = 20;

/** Quieter than this is silence, whatever the microphone says. Phones come close to it. */
const QUIETEST_ROOM = 0.0005;

/** Seconds for feeding to fade from full to none, so that the gaps between syllables do not count as silence. */
const FADE = 0.8;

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

/**
 * How hard the visitor is feeding the hole, 0 to 1. Only the difference with the
 * room counts: the same voice is ten times fainter on some phones than on a laptop.
 */
export function feedingStrength(level: number, roomLevel: number): number {
  const decibels = 20 * Math.log10(level / Math.max(roomLevel, QUIETEST_ROOM));
  return Math.min(Math.max((decibels - FAINT) / (LOUD - FAINT), 0), 1);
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

/** Turns loudness into feeding. */
export class Ear {
  readonly floor: NoiseFloor;
  private held = 0;

  /** @param room how loud the room was while the visitor kept quiet */
  constructor(room: number) {
    this.floor = new NoiseFloor(room);
  }

  /** Call once a frame. Returns 0 to 1. */
  hear(loudness: number, dt: number): number {
    this.floor.follow(loudness, dt);
    this.held = Math.max(feedingStrength(loudness, this.floor.level), this.held - dt / FADE);
    return this.held;
  }
}
