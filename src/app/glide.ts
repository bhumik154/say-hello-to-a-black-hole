/** How eagerly it follows, per second. At 6 a change takes about a second. */
const PACE = 6;

/**
 * A number that moves to its goal like a door with a good closer: it starts
 * gently, ends gently and never swings past, even if the goal changes halfway.
 */
export class Glide {
  goal: number;
  private speed = 0;

  constructor(private value: number) {
    this.goal = value;
  }

  jump(value: number): void {
    this.value = this.goal = value;
    this.speed = 0;
  }

  /** @returns the value `dt` seconds later */
  step(dt: number): number {
    // exact solution of a critically damped spring, so the frame rate does not matter
    const left = this.value - this.goal;
    const push = this.speed + PACE * left;
    const fade = Math.exp(-PACE * dt);
    this.value = this.goal + (left + push * dt) * fade;
    this.speed = (this.speed - PACE * push * dt) * fade;
    if (Math.abs(this.value - this.goal) < 1e-3 && Math.abs(this.speed) < 1e-2) this.jump(this.goal);
    return this.value;
  }
}
