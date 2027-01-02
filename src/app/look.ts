/**
 * Shown temperature of the hottest ring of the disk, in kelvin. Artistic: this
 * hole's real gas would shine in gamma rays. Differences across the disk, and
 * the change as it is fed, are calculated from it.
 */
export const LOOKS = { gold: 4500, white: 6500 };

export type Look = keyof typeof LOOKS;

/** @param saved what the browser remembers from an earlier visit */
export const lookFrom = (saved: string | null): Look => (saved === 'white' ? 'white' : 'gold');
