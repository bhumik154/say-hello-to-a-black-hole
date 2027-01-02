// Follows light backwards from the camera. The CPU twin is src/physics/geodesic.ts,
// where the method is explained. Lengths are in units of the hole's radius.

uniform float uStep;
uniform int uMaxSteps;
uniform float uEscape;

const float DISK_INNER = 3.0;
const float DISK_OUTER = 11.25;
const int CROSSINGS = 3;

const int ESCAPED = 0;
const int CAPTURED = 1;
const int LOST = 2;

struct Path {
  int outcome;
  vec3 direction;        // where the light came from, for a ray that escaped
  float impact;          // impact parameter, which never changes along the way
  float spin;            // the part of it about the disk's axis, positive for gas coming closer
  int crossings;         // how often the ray met the disk
  vec3 at[CROSSINGS];    // x and z of each meeting, with its steepness (0 to 1) in y
};

// Called for every piece of the path. Other files can use it to collect light.
#ifndef ALONG
#define ALONG(from, to, crossings)
#endif

Path followLight(vec3 p, vec3 look, float bending) {
  Path path;
  path.outcome = LOST;
  path.crossings = 0;
  vec3 first = vec3(0.0), second = vec3(0.0), third = vec3(0.0);

  float r = length(p);
  vec3 outward = p / r;
  float radial = dot(look, outward);
  vec3 v = outward * radial + (look - outward * radial) * mix(1.0, 1.0 / sqrt(1.0 - 1.0 / r), bending);

  vec3 turning = cross(p, v);
  float h2 = dot(turning, turning);
  path.impact = sqrt(h2);
  path.spin = -turning.y;

  float strength = -1.5 * h2 * bending;
  float r2 = r * r;
  float pull = strength / (r2 * r2 * r);

  for (int i = 0; i < uMaxSteps; i++) {
    if (r < 1.0) { path.outcome = CAPTURED; break; }
    if (r > uEscape && dot(p, v) > 0.0) { path.outcome = ESCAPED; break; }

    float ds = uStep * max(r - 0.9, 0.1);
    v += p * (pull * ds * 0.5);
    vec3 q = p + v * ds;

    ALONG(p, q, path.crossings);
    if (p.y * q.y < 0.0 && path.crossings < CROSSINGS) {
      vec3 hit = mix(p, q, p.y / (p.y - q.y));
      float away = length(hit.xz);
      if (away > DISK_INNER && away < DISK_OUTER) {
        vec3 meeting = vec3(hit.x, abs(v.y) / length(v), hit.z);
        // Written out, because the Windows shader compiler rejects at[crossings] = ... here.
        if (path.crossings == 0) first = meeting;
        else if (path.crossings == 1) second = meeting;
        else third = meeting;
        path.crossings++;
      }
    }

    r2 = dot(q, q);
    r = sqrt(r2);
    pull = strength / (r2 * r2 * r);
    v += q * (pull * ds * 0.5);
    p = q;
  }
  path.direction = normalize(v);
  path.at[0] = first;
  path.at[1] = second;
  path.at[2] = third;
  return path;
}
