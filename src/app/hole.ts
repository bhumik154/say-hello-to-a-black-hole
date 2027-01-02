import { evaporate } from '../physics/hawking';

/** kg. Chosen because a hole this light evaporates in about 43 seconds, with no speeding up. */
export const START_MASS = 8e5;

/** kg. Heavier holes live so long that nobody would see the end, so feeding stops here. */
export const MASS_LIMIT = 3 * START_MASS;

/** Seconds between one hole ending and the next appearing. */
export const REFORM_DELAY = 1.6;

/** kg/s at full volume. Picked to feel right, not a physical rate. */
const MAX_ACCRETION = 26000;

/** Seconds for feeding to follow a change in loudness. */
const GLIDE = 0.6;

export type Phase = 'waiting' | 'alive' | 'ended';

/** The life of the hole: what falls in against what Hawking radiation takes away. */
export class Hole {
  phase: Phase = 'waiting';
  mass = START_MASS;
  /** kg/s falling in right now */
  accretion = 0;
  /** true while feeding is being turned away at the mass limit */
  full = false;
  private endedFor = 0;

  /** Starts the clock. Until then the hole keeps its mass. */
  begin(): void {
    if (this.phase === 'waiting') this.phase = 'alive';
  }

  /** @param feeding loudness from 0 to 1 */
  step(dt: number, feeding: number): void {
    if (this.phase === 'waiting') return;
    if (this.phase === 'ended') {
      this.endedFor += dt;
      if (this.endedFor >= REFORM_DELAY) this.reform();
      return;
    }

    this.accretion += (feeding * MAX_ACCRETION - this.accretion) * (1 - Math.exp(-dt / GLIDE));
    const left = evaporate(this.mass, dt);
    if (left === 0) {
      this.end();
      return;
    }
    const fed = left + this.accretion * dt;
    this.full = fed > MASS_LIMIT;
    this.mass = Math.min(fed, MASS_LIMIT);
  }

  private end(): void {
    this.phase = 'ended';
    this.mass = 0;
    this.accretion = 0;
    this.full = false;
    this.endedFor = 0;
  }

  private reform(): void {
    this.phase = 'alive';
    this.mass = START_MASS;
  }
}
