/** Longer gaps than this, in seconds, mean the page was hidden, so they are skipped. */
const MAX_GAP = 1;

/**
 * Turns uneven frames into even simulation steps, so the hole lives equally long
 * on a fast and a slow machine.
 */
export class FixedStep {
  private owed = 0;

  constructor(readonly seconds: number) {}

  /** @returns how many steps to run for a frame that took `dt` seconds */
  advance(dt: number): number {
    if (dt <= 0 || dt > MAX_GAP) return 0;
    this.owed += dt;
    const steps = Math.floor(this.owed / this.seconds);
    this.owed -= steps * this.seconds;
    return steps;
  }
}

/** Frames per second from real frame times, averaged over `interval` seconds. */
export class FrameMeter {
  fps: number | null = null;
  private frames = 0;
  private elapsed = 0;

  constructor(private readonly interval: number) {}

  add(dt: number): void {
    this.frames++;
    this.elapsed += dt;
    if (this.elapsed >= this.interval) {
      this.fps = this.frames / this.elapsed;
      this.frames = 0;
      this.elapsed = 0;
    }
  }
}
