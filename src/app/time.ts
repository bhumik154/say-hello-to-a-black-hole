/** How many times faster than real the visitor lets time run. 0 is a pause. */
export const SPEEDS = [0, 1, 10, 60] as const;
export type Speed = (typeof SPEEDS)[number];

/** Seconds before the end at which time starts to slow down. */
export const FINALE = 1.5;

/** How slow it gets at the very end. */
export const SLOWEST = 1 / 60;

/**
 * Seconds of the hole's time in one second of watching.
 *
 * Near the end it is proportional to the time left. That makes the hole shrink
 * by the same fraction each second, where it would otherwise go in a blink.
 *
 * @param left seconds the hole still has
 */
export const pace = (speed: Speed, left: number) => Math.min(speed, Math.max(left / FINALE, SLOWEST));

/**
 * How fast the gas and the jets move on screen, next to normal. Artistic, as
 * their speed always is. Never above 1, because faster gas would flicker.
 */
export const pictureSpeed = (hole: number) => (hole === 0 ? 1 : Math.min(Math.max(hole, 0.25), 1));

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
