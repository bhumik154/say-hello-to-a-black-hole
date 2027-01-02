import { describe, expect, test } from 'vitest';
import { LADDER, MOST_PIXELS, pixelRatio, SafetyNet, shouldDraw } from '../../src/app/quality';

describe('how many pixels to draw', () => {
  test('ordinary screens are drawn in full', () => {
    expect(pixelRatio(1920, 1080, 1)).toBe(1);
    expect(pixelRatio(390, 844, 2)).toBe(2);
  });
  test('phones with very fine screens stop at two pixels per point', () => {
    expect(pixelRatio(390, 844, 3)).toBe(2);
  });
  test.each([[1707, 1067, 1.5], [3840, 2160, 1], [2560, 1440, 2]])('a big screen of %i by %i at %f stays within the limit', (w, h, device) => {
    const ratio = pixelRatio(w, h, device);
    expect(w * h * ratio ** 2).toBeCloseTo(MOST_PIXELS, -2);
    expect(ratio).toBeLessThan(device);
  });
});

describe('the safety net for slow machines', () => {
  /** Feeds frames for some seconds. `cost` gives the frame time on each rung. */
  function play(cost: (rung: number) => number, seconds: number, net = new SafetyNet()) {
    for (let t = 0; t < seconds;) { const dt = cost(net.rung); net.add(dt); t += dt; }
    return net;
  }

  test('leaves a fast machine alone', () => {
    expect(play(() => 1 / 60, 30).rung).toBe(0);
  });
  test('one hiccup changes nothing', () => {
    let n = 0;
    expect(play(() => (n++ === 50 ? 0.4 : 1 / 60), 20).rung).toBe(0);
  });
  test('steps down until it is fast enough, then stays', () => {
    const net = play((rung) => 0.05 * (LADDER[rung]?.scale ?? 1) ** 2, 40);
    expect(net.rung).toBeGreaterThan(0);
    expect(0.05 * (LADDER[net.rung]?.scale ?? 1) ** 2).toBeLessThan(1 / 40);
    const settled = net.rung;
    play(() => 1 / 120, 20, net);
    expect(net.rung).toBe(settled);
  });
  test('a screen that only shows 30 frames a second keeps its full picture', () => {
    expect(play(() => 1 / 30, 40).rung).toBe(0);
  });
  test('a machine without a graphics chip goes straight to the bottom', () => {
    const net = new SafetyNet();
    for (let i = 0; i < 4; i++) net.add(0.9);
    expect(net.rung).toBe(LADDER.length - 1);
    expect(net.hopeless).toBe(false);
  });
  test('and is told to stop drawing if even that is far too slow', () => {
    const net = new SafetyNet();
    for (let i = 0; i < 20; i++) net.add(0.9);
    expect(net.hopeless).toBe(true);
  });
  test('frames of several seconds are not waited out', () => {
    const net = new SafetyNet();
    net.add(7);
    net.add(7);
    expect(net.rung).toBe(LADDER.length - 1);
    for (let i = 0; i < 3; i++) net.add(4);
    expect(net.hopeless).toBe(true);
  });
  test('a slow start while the shaders are prepared does not count', () => {
    const net = new SafetyNet();
    net.add(0.5);
    net.add(0.4);
    expect(play(() => 1 / 60, 10, net).rung).toBe(0);
  });
  test('one long pause, such as a laptop asleep, changes nothing', () => {
    const net = play(() => 1 / 60, 5);
    net.add(3600);
    expect(play(() => 1 / 60, 10, net).rung).toBe(0);
  });
});

test.each([[60, 60], [90, 90], [120, 60], [144, 72], [240, 80]])('on a %i Hz screen it draws %i times a second', (refresh, expected) => {
  let last = 0, drawn = 0;
  for (let i = 1; i <= refresh; i++) {
    const now = (i * 1000) / refresh;
    if (shouldDraw(now, last)) { drawn++; last = now; }
  }
  expect(drawn).toBe(expected);
});
