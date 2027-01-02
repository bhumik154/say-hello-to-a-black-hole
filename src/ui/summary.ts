import { farewells, summarise } from '../app/ending';
import type { Life } from '../app/hole';
import { byId } from './dom';

/** The card that tells how it went, once the hole is gone. */
export function createSummary(again: () => void) {
  const card = byId('summary'), title = byId('summaryTitle');
  const farewell = farewells();
  byId('again').addEventListener('click', again);
  return {
    show(life: Life) {
      if (!card.hidden) return;
      const { lived, fed, heaviest, energy } = summarise(life);
      title.textContent = farewell();
      byId('lived').textContent = lived;
      byId('fed').textContent = fed;
      byId('heaviest').textContent = heaviest;
      byId('energy').textContent = energy;
      card.hidden = false;
      // The heading and not the button, or a space bar that is still held down would press it.
      title.focus({ preventScroll: true });
    },
    hide: () => { card.hidden = true; },
  };
}
