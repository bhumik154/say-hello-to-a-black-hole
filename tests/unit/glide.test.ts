import { describe, expect, test } from 'vitest';
import { Glide } from '../../src/app/glide';

/** Values over `seconds`, drawn at `fps`. */
function play(glide: Glide, seconds: number, fps = 60): number[] {
  return Array.from({ length: Math.round(seconds * fps) }, () => glide.step(1 / fps));
}

describe('a value that glides to its goal', () => {
  test('starts and ends gently, and never overshoots', () => {
    const glide = new Glide(0);
    glide.goal = 1;
    const path = [0, ...play(glide, 2)];
    const moves = path.slice(1).map((x, i) => x - (path[i] ?? 0));
    const fastest = Math.max(...moves);
    expect(Math.min(...moves)).toBeGreaterThanOrEqual(0);
    expect(moves[0]).toBeLessThan(fastest / 2);
    expect(fastest).toBeLessThan(0.05);
    expect(path.at(-1)).toBe(1);
  });
  test('takes about a second', () => {
    const glide = new Glide(0);
    glide.goal = 1;
    const path = play(glide, 1);
    expect(path[17]).toBeLessThan(0.7);
    expect(path.at(-1)).toBeGreaterThan(0.97);
  });
  test('takes the same time on any screen', () => {
    const at = (fps: number) => { const g = new Glide(0); g.goal = 1; return play(g, 0.5, fps).at(-1); };
    expect(at(30)).toBeCloseTo(at(120) ?? NaN, 6);
  });
  test('turning back halfway does not jump', () => {
    const glide = new Glide(0);
    glide.goal = 1;
    const before = play(glide, 0.3).at(-1) ?? NaN;
    glide.goal = 0;
    expect(Math.abs(glide.step(1 / 60) - before)).toBeLessThan(0.05);
    expect(play(glide, 2).at(-1)).toBe(0);
  });
  test('can also jump, and stays put while time stands still', () => {
    const glide = new Glide(0);
    glide.jump(5);
    expect(glide.step(0.1)).toBe(5);
    glide.goal = 6;
    expect(glide.step(0)).toBe(5);
  });
});
