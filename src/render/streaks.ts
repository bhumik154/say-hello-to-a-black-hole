/** Smooth random values on a grid that joins up with itself at the edges. */
function wrappedNoise(across: number, down: number, random: () => number) {
  const grid = Float32Array.from({ length: across * down }, () => random() * 2 - 1);
  const at = (x: number, y: number) => grid[(((y % down) + down) % down) * across + (((x % across) + across) % across)] ?? 0;
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  /** @param u, v position from 0 to 1, where 0 and 1 are the same place */
  return (u: number, v: number) => {
    const x = u * across, y = v * down, i = Math.floor(x), j = Math.floor(y);
    const a = ease(x - i), b = ease(y - j);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}

/**
 * The texture of the gas: long streaks, with the angle round the disk along the
 * width and the radius along the height. Artistic.
 *
 * Every row, and so every ring of the disk, averages exactly 0. The shader
 * multiplies the calculated brightness by 1 + this, so the streaks move light
 * around a ring but never add any.
 */
export function makeStreaks(width: number, height: number, random: () => number): Float32Array {
  const bend = wrappedNoise(7, 9, random), ripple = wrappedNoise(23, 31, random);
  const layers = [1, 2, 4, 8, 16].map((k) => ({ noise: wrappedNoise(7 * k, 16 * k, random), weight: k ** -0.6 }));
  const streaks = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    let sum = 0;
    for (let x = 0; x < width; x++) {
      const u = x / width, v = y / height;
      const shifted = v + 0.05 * bend(u, v) + 0.012 * ripple(u, v);
      let value = 0;
      for (const { noise, weight } of layers) value += weight * noise(u, shifted);
      streaks[y * width + x] = value;
      sum += value;
    }
    for (let x = 0; x < width; x++) streaks[y * width + x] = (streaks[y * width + x] ?? 0) - sum / width;
  }
  const spread = Math.sqrt(streaks.reduce((s, x) => s + x * x, 0) / streaks.length);
  return streaks.map((x) => x / spread);
}
