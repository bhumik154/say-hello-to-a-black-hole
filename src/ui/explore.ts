import { SPEEDS, type TimeControl } from '../app/time';
import { byId } from './dom';

/** The panel with things to try while the hole stays in view. */
export function createExplore(time: TimeControl, changed: () => void) {
  const panel = byId('explore'), opener = byId('exploreOpen'), now = byId('speedNow');
  const buttons = SPEEDS.map((speed) => ({ speed, button: byId(`speed${speed}`) }));

  function toggle(open: boolean) {
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    opener.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('exploring', open);
    if (open) time.opened();
    else time.closed();
    changed();
  }
  const close = () => {
    if (panel.contains(document.activeElement)) opener.focus({ preventScroll: true });
    toggle(false);
  };

  opener.addEventListener('click', () => {
    toggle(panel.hidden !== false);
    if (!panel.hidden) byId('exploreTitle').focus({ preventScroll: true });
  });
  byId('exploreClose').addEventListener('click', close);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]')) close();
  });
  for (const { speed, button } of buttons) {
    button.addEventListener('click', (event) => {
      time.speed = speed;
      // after a mouse or a finger, the space bar should go back to feeding
      if (event.detail > 0) button.blur();
    });
  }

  return {
    get open() { return !panel.hidden; },
    close: () => toggle(false),
    /** @param pace how fast time really runs, which is slower near the end */
    show(pace: number) {
      for (const { speed, button } of buttons) {
        const pressed = String(speed === time.speed);
        if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
      }
      const text = pace === 0 ? 'Time stands still'
        : pace === 1 ? 'Normal speed'
        : pace > 1 ? `Now ${Math.round(pace)} times faster`
        : `Now ${Math.max(Math.round(1 / pace), 2)} times slower`;
      if (now.textContent !== text) now.textContent = text;
    },
  };
}
