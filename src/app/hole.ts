import { evaporate, evaporationRate, lifetime } from '../physics/hawking';

/** kg. Chosen because a hole this light evaporates in about 43 seconds, with no speeding up. */
export const START_MASS = 8e5;

/** kg. Heavier holes live so long that nobody would see the end, so feeding stops here. */
export const MASS_LIMIT = 3 * START_MASS;

/** kg/s at full volume. Picked to feel right, not a physical rate. */
const MAX_ACCRETION = 26000;

/** kg/s the disk glows with when nobody feeds it. Artistic: it sets how much a voice brightens the disk. */
const RESTING_FLOW = MAX_ACCRETION / 3;

/** Seconds for feeding to follow a change in loudness. */
const GLIDE = 0.6;

/** Extra seconds for the disk's light to follow, so that choppy sound cannot make it flash. */
const GLOW_GLIDE = 0.25;

export type Phase = 'waiting' | 'alive' | 'ended';

/** What there is to tell when it is over. */
export interface Life {
  /** seconds, by the hole's own clock */
  lived: number;
  /** kg that fell in, without what was turned away */
  eaten: number;
  /** kg */
  heaviest: number;
}
const newLife = (): Life => ({ lived: 0, eaten: 0, heaviest: START_MASS });

/** The life of the hole: what falls in against what Hawking radiation takes away. */
export class Hole {
  phase: Phase = 'waiting';
  mass = START_MASS;
  /** kg/s falling in right now */
  accretion = 0;
  /** true while feeding is being turned away at the mass limit */
  full = false;
  /** gas lighting up the disk, as a multiple of the resting flow */
  fed = 0;
  life = newLife();

  /** Starts the clock. Until then the hole keeps its mass. */
  begin(): void {
    if (this.phase === 'waiting') this.phase = 'alive';
  }

  /** true once it boils away faster than the loudest voice can feed it */
  get doomed(): boolean {
    return this.phase === 'alive' && evaporationRate(this.mass) > MAX_ACCRETION;
  }

  /** @param feeding loudness from 0 to 1 */
  step(dt: number, feeding: number): void {
    if (this.phase !== 'alive') return;

    this.accretion += (feeding * MAX_ACCRETION - this.accretion) * (1 - Math.exp(-dt / GLIDE));
    const left = evaporate(this.mass, dt);
    if (left === 0) {
      this.life.lived += lifetime(this.mass);
      this.end();
      return;
    }
    const fed = left + this.accretion * dt;
    this.full = fed > MASS_LIMIT;
    this.mass = Math.min(fed, MASS_LIMIT);
    this.life.lived += dt;
    this.life.eaten += this.mass - left;
    this.life.heaviest = Math.max(this.life.heaviest, this.mass);
    const swallowed = this.full ? 0 : this.accretion;
    this.fed += (swallowed / RESTING_FLOW - this.fed) * (1 - Math.exp(-dt / GLOW_GLIDE));
  }

  private end(): void {
    this.phase = 'ended';
    this.mass = 0;
    this.accretion = 0;
    this.full = false;
    this.fed = 0;
  }

  /** A new hole, once the last one is gone. */
  again(): void {
    if (this.phase !== 'ended') return;
    this.phase = 'alive';
    this.mass = START_MASS;
    this.life = newLife();
  }
}
