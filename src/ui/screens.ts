import type { AppState } from '../app/state';
import { byId } from './dom';
import { MIC_MESSAGES } from './messages';

/** Puts the state on the page. */
export function createScreens() {
  const intro = byId('intro'), live = byId('live');
  const actions = byId('introActions'), sayHello = byId('sayHello') as HTMLButtonElement;
  const measuring = byId('measuring'), measured = byId('measured'), note = byId('introNote');
  const micToggle = byId('micToggle'), message = byId('message'), messageText = byId('messageText');
  const noteAtFirst = note.textContent;

  return {
    measured: (fraction: number) => { measured.style.transform = `scaleX(${fraction})`; },

    show(state: AppState, before: AppState) {
      document.body.dataset.screen = state.screen;
      intro.inert = state.screen !== 'intro';
      live.inert = state.screen !== 'live';

      const calibrating = state.mic === 'calibrating';
      actions.hidden = calibrating;
      measuring.hidden = !calibrating;
      sayHello.disabled = state.mic === 'asking';
      note.hidden = calibrating;
      note.textContent = state.mic === 'asking' ? 'Choose Allow when your browser asks.' : noteAtFirst;

      micToggle.textContent = state.mic === 'off' ? 'Turn on mic' : 'Turn off mic';
      message.hidden = state.problem === null;
      if (state.problem) messageText.textContent = MIC_MESSAGES[state.problem];

      // the button that had the focus is gone, so hand it on
      if (state.screen !== before.screen) byId('feed').focus({ preventScroll: true });
      else if (before.problem && !state.problem) micToggle.focus({ preventScroll: true });
    },
  };
}

/** Takes over the page when there is nothing to draw with. */
export function showFallback(title: string, text: string): void {
  byId('fallbackTitle').textContent = title;
  byId('fallbackText').textContent = text;
  byId('fallback').hidden = false;
  byId('intro').inert = byId('live').inert = true;
  byId('app').classList.add('stopped');
}

export function hideFallback(state: AppState): void {
  byId('fallback').hidden = true;
  byId('intro').inert = state.screen !== 'intro';
  byId('live').inert = state.screen !== 'live';
  byId('app').classList.remove('stopped');
}
