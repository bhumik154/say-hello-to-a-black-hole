import './styles.css';
import { Hole, START_MASS } from './app/hole';
import { FixedStep, FrameMeter } from './app/loop';
import { Mic } from './audio/mic';
import { BlackHoleScene } from './render/scene';
import { byId } from './ui/dom';
import { createHud, type MicState } from './ui/hud';
import { createLoader } from './ui/loader';

const app = byId('app');
const scene = new BlackHoleScene(app);
const hole = new Hole();
const mic = new Mic();
const clock = new FixedStep(1 / 120);
const meter = new FrameMeter(0.5);
const loader = createLoader();
const updateHud = createHud();
let micState: MicState = 'calibrating';
let last = performance.now();

function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.max((now - last) / 1000, 0);
  last = now;
  meter.add(dt);

  const before = hole.phase;
  const feeding = mic.feeding();
  for (let i = clock.advance(dt); i > 0; i--) hole.step(clock.seconds, feeding);
  if (before === 'ended' && hole.phase === 'alive') scene.resetZoom();

  const radius = hole.mass / START_MASS;
  app.classList.toggle('ended', hole.phase === 'ended');
  scene.render(Math.min(dt, 1), radius);
  updateHud(hole, radius, micState, meter.fps);
}

async function start() {
  requestAnimationFrame(frame);
  const heard = await mic.open(() => loader.say('Stay quiet: calibrating'), loader.progress);
  micState = heard ? 'ready' : 'unavailable';
  loader.progress(1);
  setTimeout(() => {
    hole.begin();
    loader.hide();
  }, 350);
}

void start();
