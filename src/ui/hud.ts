import type { Hole } from '../app/hole';
import { ISCO, PHOTON_SPHERE } from '../physics/schwarzschild';
import { byId } from './dom';

/** kg/s above which the visitor is clearly feeding the hole */
const FEEDING = 50;

export type MicState = 'calibrating' | 'ready' | 'unavailable';

export function statusText(hole: Pick<Hole, 'phase' | 'full' | 'accretion'>, mic: MicState): string {
  if (hole.phase === 'ended') return 'evaporated, a new one is forming';
  if (hole.full) return 'full, it cannot take any more';
  if (mic === 'calibrating') return 'calibrating…';
  if (mic === 'unavailable') return 'mic unavailable, evaporation only';
  return hole.accretion > FEEDING ? 'feeding' : 'quiet';
}

/** The strip of numbers in the corner. */
export function createHud() {
  const out = {
    radius: byId('rsOut'), isco: byId('iscoOut'), photon: byId('phOut'),
    mass: byId('massOut'), status: byId('micOut'), fps: byId('fpsOut'),
  };
  return (hole: Hole, radius: number, mic: MicState, fps: number | null) => {
    out.radius.textContent = `${radius.toFixed(2)} u`;
    out.isco.textContent = `${(ISCO * radius).toFixed(2)} u`;
    out.photon.textContent = `${(PHOTON_SPHERE * radius).toFixed(2)} u`;
    out.mass.textContent = `${hole.mass.toExponential(2)} kg`;
    out.status.textContent = statusText(hole, mic);
    if (fps !== null) out.fps.textContent = `${Math.round(fps)} fps`;
  };
}
