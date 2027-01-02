// The physics of the disk's light. The CPU twin is src/physics/disk.ts.

const float TAU = 6.28318530718;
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

// How the gas looks. The streaks and how solid it is are artistic.

uniform sampler2D uGlow;       // visible light of a blackbody, see src/physics/blackbody.ts
uniform sampler2D uStreaks;    // see src/render/streaks.ts
uniform float uKelvin;         // temperature at the hottest ring, feeding included
uniform float uExposure;
uniform vec4 uFlow[2];         // two layers: age, how visible, shift round, shift across
uniform float uContrast;

// Must match GLOW in src/render/tracer.ts.
const float GLOW_COOLEST = 800.0;
const float GLOW_HOTTEST = 40000.0;

// Linear sRGB. Brightness 1 is a surface at 6,500 K.
vec3 glow(float kelvin) {
  if (kelvin <= GLOW_COOLEST) return vec3(0.0);
  int last = textureSize(uGlow, 0).x - 1;
  float place = min(log(kelvin / GLOW_COOLEST) / log(GLOW_HOTTEST / GLOW_COOLEST), 0.9999) * float(last);
  int i = int(place);
  // mixed by hand, since phones cannot always blend between 32-bit texels
  return max(mix(texelFetch(uGlow, ivec2(i, 0), 0).rgb, texelFetch(uGlow, ivec2(i + 1, 0), 0).rgb, place - float(i)), 0.0);
}

// Averages 0 round every ring. `blur` is the size of a pixel on the disk, across and along.
float streaks(vec2 at, float r, vec2 blur) {
  float around = atan(at.y, at.x) / TAU;
  float total = 0.0, weight = 0.0;
  for (int i = 0; i < 2; i++) {
    vec4 flow = uFlow[i];
    float turned = orbitRate(r) * flow.x / TAU;
    vec2 place = vec2(around + turned + flow.z, r / 12.0 + flow.w);
    // moving outwards crosses the wound-up streaks, so that direction blurs sooner
    vec2 outwards = vec2(-1.5 * turned / r, 1.0 / 12.0) * blur.x;
    vec2 along = vec2(blur.y / (TAU * r), 0.0);
    total += flow.y * textureGrad(uStreaks, place, outwards, along).r;
    weight += flow.y * flow.y;
  }
  // stored as 0 to 1 for -4 to 4. Two unrelated layers add up like the sides of a right triangle.
  float middle = (uFlow[0].y + uFlow[1].y) * 0.5;
  return (total - middle) * 8.0 / sqrt(weight);
}

// Light from one place on the disk: colour already multiplied by how solid it is.
vec4 gas(vec2 at, float spin, float rCamera, vec2 blur) {
  float r = length(at);
  float shift = diskShift(r, spin, rCamera);
  float solid = 1.0 - smoothstep(8.0, 11.25, r);
  float pattern = max(1.0 + uContrast * streaks(at, r, blur), 0.0);
  return vec4(glow(uKelvin * shift * diskHeat(r)) * uExposure * pattern * solid, solid);
}
