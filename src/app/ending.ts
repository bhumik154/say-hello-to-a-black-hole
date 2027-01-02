import { lifetime, restEnergy } from '../physics/hawking';
import { formatDuration, formatMass } from '../ui/format';
import { START_MASS, type Life } from './hole';

/** Joules the whole world used in 2024: 592 EJ, Energy Institute, Statistical Review of World Energy 2025. */
const WORLD_YEAR = 592e18;

export const worldYears = (massKg: number) => restEnergy(massKg) / WORLD_YEAR;

/** What to say about a hole that is gone. */
export function summarise({ lived, eaten, heaviest }: Life) {
  const bought = Math.max(lived - lifetime(START_MASS), 0);
  return {
    lived: formatDuration(lived),
    fed: eaten < 500 ? 'Nothing. You left it alone' : `${formatMass(eaten)}, which bought it ${formatDuration(bought)}`,
    heaviest: formatMass(heaviest),
    // everything it ever held left as radiation
    energy: `As much as the whole world uses in ${Math.round(worldYears(START_MASS + eaten))} years`,
  };
}

/** One of these for every hole that goes. */
export const FAREWELLS = [
  'Boooooomm, it\'s gone', 'And there it vaporizes', 'Did you see that?', 'Woah, it\'s gone',
  'Boom, it\'s gone', 'There it goes', 'Poof, it\'s gone', 'Blink and you missed it',
  'Whoosh, it\'s gone', 'Nothing left but stars', 'Kaboom, it\'s gone', 'And that was that',
  'Pop, it\'s gone', 'Say goodbye to a black hole',
] as const;

/** @returns a function that gives another line each time, and repeats none until all have been used */
export function farewells(random: () => number = Math.random): () => string {
  let left: string[] = [];
  let last = '';
  return () => {
    if (!left.length) left = [...FAREWELLS];
    const choices = left.filter((line) => line !== last);
    last = choices[Math.floor(random() * choices.length)] ?? FAREWELLS[0];
    left = left.filter((line) => line !== last);
    return last;
  };
}

/** Seconds from dark to dark. */
export const FLASH_SECONDS = 1.6;
const SWELL = 0.4;

/** Brightness, 0 to 1, of the one soft light where the hole was. Artistic. */
export function flash(seconds: number): number {
  if (seconds <= 0 || seconds >= FLASH_SECONDS) return 0;
  if (seconds < SWELL) {
    const x = seconds / SWELL;
    return x * x * (3 - 2 * x);
  }
  return ((FLASH_SECONDS - seconds) / (FLASH_SECONDS - SWELL)) ** 2;
}

/** Seconds after the end when the summary appears. */
export const SUMMARY_DELAY = 1.3;
