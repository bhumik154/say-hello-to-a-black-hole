import '@fontsource-variable/fraunces/opsz.css';
import '@fontsource-variable/inter/wght.css';
import './styles.css';
import { flash, SUMMARY_DELAY } from './app/ending';
import { Hole, START_MASS } from './app/hole';
import { FixedStep, FrameMeter } from './app/loop';
import { SafetyNet, shouldDraw } from './app/quality';
import { initial, next, type AppEvent, type AppState } from './app/state';
import { pace, pictureSpeed, TimeControl } from './app/time';
import { Mic } from './audio/mic';
import { lifetime } from './physics/hawking';
import { BlackHoleScene } from './render/scene';
import { createControls } from './ui/controls';
import { byId } from './ui/dom';
import { createExplore } from './ui/explore';
import { createHud } from './ui/hud';
import { createLookSwitch } from './ui/look';
import { createScreens, hideFallback, showFallback } from './ui/screens';
import { createSummary } from './ui/summary';

function canDraw(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext(); // browsers only allow a few at once
  return gl !== null;
}

function start() {
  const app = byId('app');
  const help = byId('help') as HTMLDialogElement;
  const stillness = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new BlackHoleScene(app);
  const hole = new Hole();
  const time = new TimeControl();
  const mic = new Mic();
  const clock = new FixedStep(1 / 120);
  const meter = new FrameMeter(0.5);
  const safetyNet = new SafetyNet();
  const screens = createScreens();
  const updateHud = createHud();
  createLookSwitch((look, atOnce) => scene.show(look, atOnce));
  let state: AppState = initial;
  let stopped = false;
  /** seconds since the hole ended */
  let goneFor = 0;
  let last = performance.now();
  const controls = createControls(() => state.screen === 'live' && hole.phase !== 'ended' && !help.open && !stopped);
  const explore = createExplore(time, () => arrange(true));
  const summary = createSummary(() => {
    // the sky fades out, and back in with the new hole
    app.classList.add('changing');
    summary.hide();
    setTimeout(() => {
      app.classList.remove('changing');
      hole.again();
      time.speed = 1;
      scene.resetZoom();
      document.body.classList.remove('gone');
      byId('feed').focus({ preventScroll: true }); // the button that had it is gone
    }, stillness.matches ? 0 : 400);
  });

  /** The words need room: beside the hole on a wide screen, below it on a tall one. */
  function arrange(glide: boolean) {
    const aspect = window.innerWidth / window.innerHeight;
    const intro = state.screen === 'intro';
    const beside = intro ? Math.min(Math.max(aspect / 8, 0.2), 0.26) : explore.open ? -0.12 : 0;
    if (aspect > 1.05) scene.frame(beside, intro ? 0 : 0.04, glide && !stillness.matches);
    else scene.frame(0, intro || explore.open ? 0.18 : 0.07, glide && !stillness.matches);
    scene.drifting = intro && !stillness.matches;
  }

  function send(event: AppEvent) {
    const before = state;
    state = next(state, event);
    screens.show(state, before);
    if (state.screen === 'live') hole.begin();
    if (state.screen !== before.screen) arrange(true);
  }

  async function turnMicOn() {
    send({ type: 'mic-wanted' });
    screens.measured(0);
    const result = await mic.open({
      granted: () => send({ type: 'mic-granted' }),
      progress: screens.measured,
      lost: () => send({ type: 'mic-failed', problem: 'disconnected' }),
    });
    if (result === 'cancelled') return;
    send(result === 'ready' ? { type: 'mic-ready' } : { type: 'mic-failed', problem: result });
  }

  function giveUp() {
    controls.release();
    mic.close();
    if (help.open) help.close();
    showFallback('This is a picture of it', 'Drawing the live one is too much for this device. It may help to turn on hardware acceleration in the browser settings.');
  }

  /** The moment there is nothing left. */
  function end() {
    controls.release();
    explore.close();
    document.body.classList.add('gone');
  }

  function frame(now: number) {
    if (safetyNet.hopeless) return;
    requestAnimationFrame(frame);
    if (!shouldDraw(now, last)) return;
    const passed = Math.max((now - last) / 1000, 0);
    last = now;
    if (stopped) return;
    meter.add(passed);
    safetyNet.add(passed);
    scene.quality = safetyNet.rung;
    if (safetyNet.hopeless) return giveUp();
    const dt = help.open ? 0 : Math.min(passed, 1);

    const feeding = time.feeding(mic.feeding(passed), controls.feeding());
    // even steps on the screen, each worth as much of the hole's time as the pace says
    const speed = () => pace(time.speed, lifetime(hole.mass));
    for (let i = help.open ? 0 : clock.advance(passed); i > 0; i--) hole.step(clock.seconds * speed(), feeding);

    const gone = hole.phase === 'ended';
    if (gone) {
      if (goneFor === 0) end();
      goneFor += dt;
      if (goneFor >= SUMMARY_DELAY && !app.classList.contains('changing')) summary.show(hole.life);
    } else goneFor = 0;

    controls.show(feeding);
    scene.steer(controls.steering(), dt);
    scene.render(dt, hole.mass / START_MASS, {
      fed: hole.fed, speed: pictureSpeed(speed()), gone, flash: stillness.matches ? 0 : flash(goneFor),
    });
    explore.show(speed());
    updateHud(hole, state.mic, time.speed, speed(), meter.fps);
  }

  byId('sayHello').addEventListener('click', () => void turnMicOn());
  byId('skipMic').addEventListener('click', () => {
    mic.close();
    send({ type: 'mic-skipped' });
  });
  byId('micToggle').addEventListener('click', () => {
    if (state.mic === 'off') return void turnMicOn();
    mic.close();
    send({ type: 'mic-stopped' });
  });
  byId('messageClose').addEventListener('click', () => send({ type: 'message-closed' }));
  byId('helpOpen').addEventListener('click', () => {
    controls.release();
    help.showModal();
  });
  // a click on the backdrop lands on the dialog itself
  help.addEventListener('click', (event) => { if (event.target === help) help.close(); });
  window.addEventListener('pagehide', () => mic.close());
  // time in a hidden tab is not a slow frame
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
  window.addEventListener('resize', () => arrange(false));
  stillness.addEventListener('change', () => arrange(false));

  scene.onLost(
    () => {
      stopped = true;
      controls.release();
      if (help.open) help.close();
      showFallback('The picture stopped', 'Your device took the graphics away from this page. They may come back by themselves. If not, reload the page.');
    },
    () => {
      stopped = false;
      hideFallback(state);
    },
  );

  arrange(false);
  requestAnimationFrame(frame);
}

byId('reload').addEventListener('click', () => location.reload());
if (canDraw()) start();
else {
  showFallback('This is a picture of it', 'Drawing the live one needs WebGL 2, which this browser does not offer right now. Try an up to date browser, or turn on hardware acceleration in its settings.');
}
