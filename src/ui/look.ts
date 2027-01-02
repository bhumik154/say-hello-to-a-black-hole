import { lookFrom, type Look } from '../app/look';
import { byId } from './dom';

const KEY = 'disk-colour';

/** Browsers that block storage throw, and then the choice lasts for this visit only. */
function remembered(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
function remember(look: Look): void {
  try { localStorage.setItem(KEY, look); } catch { /* nothing to do */ }
}

/** The gold and white buttons. Calls `show` straight away, and then on every change. */
export function createLookSwitch(show: (look: Look, atOnce: boolean) => void): void {
  const buttons = { gold: byId('lookGold'), white: byId('lookWhite') };
  const choose = (look: Look, atOnce: boolean) => {
    document.body.dataset.look = look;
    document.body.classList.toggle('gliding', !atOnce);
    buttons.gold.setAttribute('aria-pressed', String(look === 'gold'));
    buttons.white.setAttribute('aria-pressed', String(look === 'white'));
    show(look, atOnce);
  };
  for (const look of ['gold', 'white'] as const) {
    buttons[look].addEventListener('click', (event) => {
      choose(look, false);
      remember(look);
      // after a mouse or a finger, the space bar should go back to feeding
      if (event.detail > 0) buttons[look].blur();
    });
  }
  choose(lookFrom(remembered()), true);
}
