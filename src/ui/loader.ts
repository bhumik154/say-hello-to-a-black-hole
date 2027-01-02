import { byId } from './dom';

export function createLoader() {
  const root = byId('loader'), fill = byId('loaderBarFill'), caption = byId('loaderCaption');
  return {
    say: (text: string) => { caption.textContent = text; },
    progress: (fraction: number) => { fill.style.width = `${fraction * 100}%`; },
    hide: () => {
      root.classList.add('hide');
      setTimeout(() => root.remove(), 900);
    },
  };
}
