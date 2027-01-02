// The physics of the disk's light. The CPU twin is src/physics/disk.ts.

const float DISK_HEAT_PEAK = 0.214024930; // at r = 3 (7/6)^2

// Turns of the gas, radians per unit of time.
float orbitRate(float r) { return sqrt(0.5 / (r * r * r)); }

// Observed over emitted frequency: Doppler shift, time dilation and gravity together.
float diskShift(float r, float spin, float rCamera) {
  return sqrt(1.0 - 1.5 / r) / (1.0 - orbitRate(r) * spin) / sqrt(1.0 - 1.0 / rCamera);
}

// Temperature of a steady thin disk, 1 at its hottest.
float diskHeat(float r) {
  if (r <= 3.0) return 0.0;
  return pow(r, -0.75) * pow(1.0 - sqrt(3.0 / r), 0.25) / DISK_HEAT_PEAK;
}
