/** More than this costs a laptop without a graphics card too much. Text is not affected. */
export const MOST_PIXELS = 2_600_000;

/** Picture pixels per point on the page. */
export function pixelRatio(width: number, height: number, device: number): number {
  return Math.min(device, 2, Math.sqrt(MOST_PIXELS / (width * height)));
}

/** Milliseconds. Screens faster than this gain little, but would keep the chip busy all the time. */
const SHORTEST_FRAME = 10.5;

/** @param now, last times in milliseconds: this screen refresh, and the last one that was drawn */
export const shouldDraw = (now: number, last: number) => now - last >= SHORTEST_FRAME;

/** Cheaper and cheaper pictures: pixels first, since those are missed the least. */
export const LADDER = [
  { scale: 1, paths: 'medium' },
  { scale: 0.75, paths: 'medium' },
  { scale: 0.55, paths: 'medium' },
  { scale: 0.4, paths: 'low' },
] as const;

/** Seconds of slow frames before doing something about it. */
const PATIENCE = 2;
/** Seconds that the cheapest picture gets to prove itself when frames take seconds each. */
const LAST_CHANCE = 10;
/** Slower than this, in seconds per frame, is worth improving. */
const SLOW = 1 / 45;
const VERY_SLOW = 0.25;
/** A cheaper picture has to be at least this much faster to be worth keeping. */
const WORTH_IT = 0.9;

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;

/**
 * Lowers the picture quality on machines that cannot keep up. It never raises
 * it again, so the picture cannot flicker between two settings.
 */
export class SafetyNet {
  rung = 0;
  /** true when even the cheapest picture is far too slow to be any use */
  hopeless = false;
  private frames: number[] = [];
  private waited = 0;
  /** frame time before the last step down */
  private before = 0;
  private settled = false;

  /** @param dt seconds since the last frame */
  add(dt: number): void {
    if (this.hopeless) return;
    this.frames.push(dt);
    this.waited += dt;
    const bottom = LADDER.length - 1;

    const count = this.frames.length;
    if (Math.min(...this.frames) > VERY_SLOW) {
      if (this.rung < bottom) {
        if (count >= 4 || (count >= 2 && this.waited >= PATIENCE)) this.move(bottom);
      } else if (count >= 8 || (count >= 3 && this.waited >= LAST_CHANCE)) this.hopeless = true;
      return;
    }
    if (this.waited < PATIENCE || this.frames.length < 4) return;
    const usual = middle(this.frames);
    this.start();
    if (this.settled) return;
    if (this.before && usual > this.before * WORTH_IT) {
      // No faster with less to draw, so the screen sets the pace and not the chip.
      this.rung--;
      this.settled = true;
    } else if (usual > SLOW && this.rung < bottom) {
      this.before = usual;
      this.rung++;
    } else {
      this.before = 0;
    }
  }

  private move(rung: number): void {
    this.rung = rung;
    this.settled = true;
    this.start();
  }

  private start(): void {
    this.frames = [];
    this.waited = 0;
  }
}
