// Two twisted strands each way along the axis. Illustrative: jets are usually tied to a
// spinning hole, and this one does not spin. They only give light. They cannot bend paths.

const float JET_START = 2.0;
const float JET_END = 19.0;

uniform float uJetTime;
uniform float uJetLight;

float bell(float x) { // erf, good to about 1 part in 5000
  float s = x * x;
  return sign(x) * sqrt(1.0 - exp(-s * (1.2732395 + 0.147 * s) / (1.0 + 0.147 * s)));
}

// Light collected from one strand between two points of a path. The strand is densest in
// the middle and fades like a bell curve, so the sum along a straight piece is exact.
float strandLight(vec3 from, vec3 to, float time, float turn) {
  vec3 way = to - from;
  float flat2 = max(dot(way.xz, way.xz), 1e-8);
  float nearest = clamp(-dot(from.xz, way.xz) / flat2, 0.0, 1.0);
  float y = from.y + way.y * nearest;
  float height = abs(y);
  if (height <= JET_START || height >= JET_END) return 0.0;

  float part = (height - JET_START) / (JET_END - JET_START);
  float density = smoothstep(0.0, 0.16, part) * pow(1.0 - part, 1.5);
  density *= 1.0 + 0.35 * sin(height * 2.3 - time * 5.0 + turn); // knots moving outwards
  float angle = height * 1.1 - time * 1.6 + turn;
  vec2 middle = vec2(cos(angle), sin(angle)) * (0.12 + 0.75 * part);
  float width = 0.13 + 0.3 * part;

  vec2 start = from.xz - middle;
  float closest = -dot(start, way.xz) / flat2;
  vec2 gap = start + way.xz * closest;
  float speed = sqrt(flat2) / width;
  float inside = 0.8862269 * (bell((1.0 - closest) * speed) + bell(closest * speed)) / speed;
  return density * exp(-dot(gap, gap) / (width * width)) * inside * length(way);
}

// Light from the jets, kept apart for each stretch between meetings with the disk,
// because the disk hides what is behind it.
vec4 jetLight = vec4(0.0);

void collectJets(vec3 from, vec3 to, int stretch) {
  // most steps are nowhere near the axis
  vec2 way = to.xz - from.xz;
  float nearest = clamp(-dot(from.xz, way) / max(dot(way, way), 1e-8), 0.0, 1.0);
  vec2 at = from.xz + way * nearest;
  if (dot(at, at) > 3.5) return;
  float light = strandLight(from, to, uJetTime, 0.0) + strandLight(from, to, uJetTime, 3.14159265);
  if (stretch == 0) jetLight.x += light;
  else if (stretch == 1) jetLight.y += light;
  else if (stretch == 2) jetLight.z += light;
  else jetLight.w += light;
}

// Light stays in one plane through the hole. Its closest approach to the axis is at least
// the nearest radius times |spin| / impact, and the nearest radius is at least 0.577 of the
// impact parameter. Strands reach 1.87 from the axis, so beyond 1.87 / 0.577 none is met.
const float JET_REACH = 3.25;

#define ALONG(from, to, path) if (abs(path.spin) < JET_REACH) collectJets(from, to, path.crossings)
