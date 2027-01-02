import type { Hole } from '../app/hole';
import type { MicState } from '../app/state';
import type { Speed } from '../app/time';
import { lifetime, power, temperature } from '../physics/hawking';
import { radiusInMetres } from '../physics/schwarzschild';
import { byId } from './dom';
import { formatDuration, formatMass, formatScientific } from './format';

/** kg/s above which the visitor is clearly feeding the hole */
const FEEDING = 2500;

/** @param speed what the visitor chose, @param pace how fast time really runs */
export function statusText(
  hole: Pick<Hole, 'phase' | 'full' | 'accretion' | 'doomed'>, mic: MicState, speed: Speed, pace: number,
): string {
  if (hole.phase === 'ended') return 'Gone';
  if (mic === 'calibrating') return 'Measuring the room. Stay quiet';
  if (speed === 0) return 'Paused. Hold the button to go on';
  if (pace < 1) return 'Slowed down so you can see the end';
  if (pace < speed) return 'Slowing down for the end';
  if (speed > 1) return `${speed} times faster. Hold the button to go back`;
  if (hole.doomed) return 'Too small to save now';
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
  return (hole: Hole, mic: MicState, speed: Speed, pace: number, fps: number | null) => {
    write(out.mass, formatMass(hole.mass));
    write(out.left, formatDuration(lifetime(hole.mass)));
    write(out.status, statusText(hole, mic, speed, pace));
    if (hole.mass > 0) {
      write(out.radius, formatScientific(radiusInMetres(hole.mass), 'm'));
      write(out.temperature, formatScientific(temperature(hole.mass), 'K'));
      write(out.power, formatScientific(power(hole.mass), 'W'));
    }
    if (fps !== null) write(out.fps, `${Math.round(fps)} per second`);
  };
}
