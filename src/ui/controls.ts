import { byId } from './dom';

/** How hard a held button or key feeds the hole, next to 1 for a loud voice. */
const HOLD_STRENGTH = 0.8;

const TURN: Record<string, [around: number, up: number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
};
const ZOOM: Record<string, number> = { '+': -1, '=': -1, '-': 1, _: 1 };

/**
 * Feeding and looking around without a microphone or a mouse.
 *
 * @param active false while something else, such as the help, has the keyboard
 */
export function createControls(active: () => boolean) {
  const button = byId('feed');
  const held = new Set<string>();

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    held.add('pointer');
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(end, () => held.delete('pointer'));
  }
  // a long press on a phone would otherwise open a menu and swallow the release
  button.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (!active() || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target.closest('button, summary, a') : null;
    if (event.key === ' ' || (event.key === 'Enter' && target === button)) {
      // on any other button the space bar still presses that button
      if (target && target !== button) return;
      held.add('feed');
    } else if (event.key in TURN || event.key in ZOOM) held.add(event.key);
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.key === ' ' || event.key === 'Enter' ? 'feed' : event.key);
  });
  const release = () => held.clear();
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);

  return {
    release,
    feeding: () => (held.has('feed') || held.has('pointer') ? HOLD_STRENGTH : 0),
    /** -1, 0 or 1 for each way the visitor is steering */
    steering() {
      let around = 0, up = 0, away = 0;
      for (const key of held) {
        around += TURN[key]?.[0] ?? 0;
        up += TURN[key]?.[1] ?? 0;
        away += ZOOM[key] ?? 0;
      }
      return { around, up, away };
    },
    show: (level: number) => button.style.setProperty('--level', level.toFixed(2)),
  };
}
