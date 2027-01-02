import { describe, expect, test } from 'vitest';
import { FixedStep, FrameMeter } from '../../src/app/loop';

describe('fixed time step', () => {
  const simulated = (frame: number, seconds: number) => {
    const clock = new FixedStep(1 / 120);
    let steps = 0;
    for (let i = 0; i < Math.round(seconds / frame); i++) steps += clock.advance(frame);
    return steps / 120;
  };

  test.each([1 / 144, 1 / 60, 1 / 30, 1 / 8])('keeps real time when frames take %f s', (frame) => {
    expect(Math.abs(simulated(frame, 10) - 10)).toBeLessThan(0.02);
  });

  test('a long gap, such as a hidden tab, is skipped and not caught up', () => {
    const clock = new FixedStep(1 / 120);
    expect(clock.advance(30)).toBe(0);
    expect(clock.advance(1 / 60)).toBeGreaterThan(0);
  });

  test('a clock running backwards does nothing', () => {
    expect(new FixedStep(1 / 120).advance(-1)).toBe(0);
  });
});

describe('frame rate readout', () => {
  const meter = (frame: number, seconds: number) => {
    const m = new FrameMeter(0.5);
    for (let i = 0; i < seconds / frame; i++) m.add(frame);
    return m.fps;
  };

  test.each([60, 20, 8, 3])('reports %i fps truthfully', (fps) => {
    expect(meter(1 / fps, 3)).toBeCloseTo(fps, 6);
  });

  test('has nothing to say before the first interval', () => {
    expect(new FrameMeter(0.5).fps).toBeNull();
  });
});
