/** How many times faster than real the visitor lets time run. 0 is a pause. */
export const SPEEDS = [0, 1, 10, 60] as const;
export type Speed = (typeof SPEEDS)[number];

/** Seconds of watching, more or less, in which fast time comes back to normal. */
export const BRAKING = 1.5;

/**
 * Seconds of the hole's time in one second of watching.
 *
 * Fast time eases back to normal before the end, or the hole would be gone
 * between two frames. It is never slower than real.
 *
 * @param left seconds the hole still has
 */
export const pace = (speed: Speed, left: number) => Math.min(speed, Math.max(left / BRAKING, 1));

/** The speed the visitor chose, and what changes it. */
export class TimeControl {
  speed: Speed = 1;

  /** The panel with things to try opened: nobody should have to hurry. */
  opened(): void {
    this.speed = 0;
  }

  closed(): void {
    if (this.speed === 0) this.speed = 1;
  }

  /**
   * What feeds the hole. At other speeds a voice would count many times over or
   * not at all, so it is ignored. Holding the button goes back to normal speed.
   */
  feeding(voice: number, button: number): number {
    if (button > 0) this.speed = 1;
    return this.speed === 1 ? Math.max(voice, button) : 0;
  }
}
