import type { Hole } from '../app/hole';
import type { MicState } from '../app/state';
import { lifetime, power, temperature } from '../physics/hawking';
import { radiusInMetres } from '../physics/schwarzschild';
import { byId } from './dom';
import { formatDuration, formatMass, formatScientific } from './format';

/** kg/s above which the visitor is clearly feeding the hole */
const FEEDING = 2500;

export function statusText(hole: Pick<Hole, 'phase' | 'full' | 'accretion'>, mic: MicState): string {
  if (hole.phase === 'ended') return 'Gone. A new one is forming';
  if (mic === 'calibrating') return 'Measuring the room. Stay quiet';
  if (hole.full) return 'Full. It cannot take any more';
  if (hole.accretion > FEEDING) return 'Feeding';
  return mic === 'on' ? 'Evaporating. Make some noise' : 'Evaporating. Hold the button to feed it';
}

/** Changes the page only when the words change, so screen readers are not flooded. */
function write(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}

/** The numbers and the line that says what is going on. */
export function createHud() {
  const out = {
    mass: byId('mass'), left: byId('timeLeft'), status: byId('status'),
    radius: byId('radius'), temperature: byId('temperature'), power: byId('power'), fps: byId('fps'),
  };
  return (hole: Hole, mic: MicState, fps: number | null) => {
    write(out.mass, formatMass(hole.mass));
    write(out.left, formatDuration(lifetime(hole.mass)));
    write(out.status, statusText(hole, mic));
    if (hole.mass > 0) {
      write(out.radius, formatScientific(radiusInMetres(hole.mass), 'm'));
      write(out.temperature, formatScientific(temperature(hole.mass), 'K'));
      write(out.power, formatScientific(power(hole.mass), 'W'));
    }
    if (fps !== null) write(out.fps, `${Math.round(fps)} per second`);
  };
}
