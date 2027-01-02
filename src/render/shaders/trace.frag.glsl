// One pixel of the picture. Comes after the other shader files.

uniform vec3 uEye;             // camera in the disk's frame, in hole radii
uniform vec3 uCorner, uAcross, uUp;  // the view: bottom left corner, and its two sides
uniform vec2 uSize;            // pixels
uniform mat3 uToSky;           // from the disk's frame to the sky's
uniform samplerCube uSky;
uniform float uSkyScale;       // undoes the headroom kept for bright stars
uniform float uSkyLight;
uniform float uBending;
uniform bool uGone;            // the hole is no more: stars only
uniform float uFlash;          // one soft light where it was. Artistic

out vec4 picture;

const float NEAR_RING = 2.55;
const float PAST_RING = 2.85;

vec3 look(vec2 pixel) {
  vec2 part = pixel / uSize;
  return normalize(uCorner + uAcross * part.x + uUp * part.y);
}

// The sky is squeezed near the hole. Reading a smaller copy there stops stars from flickering.
vec3 sky(Path path, float rCamera, float pixelAngle) {
  float squeeze = 1.0 + uBending * rCamera / (path.impact * max(path.impact - 2.55, 0.05));
  float texels = pixelAngle * sqrt(squeeze) * float(textureSize(uSky, 0).x) / 1.5708;
  vec3 stars = textureLod(uSky, uToSky * path.direction, log2(max(texels, 1.0))).rgb * uSkyScale;
  return pow(stars, vec3(2.2)) * uSkyLight; // the sky was mixed as it should look on screen
}

vec3 trace(vec2 pixel, float rCamera, float pixelAngle) {
  jetLight = vec4(0.0);
  Path path = followLight(uEye, look(pixel), uBending);
  vec3 light = vec3(0.0);
  float clear = 1.0;
  const vec3 JET_COLOUR = vec3(0.34, 0.16, 1.0);
  for (int i = 0; i < CROSSINGS; i++) {
    if (i >= path.crossings) break;
    vec3 hit = path.at[i];
    // each trip round the hole squeezes the picture of the disk a lot further
    float blur = pixelAngle * rCamera * (i == 0 ? 1.0 : 8.0);
    vec4 disk = gas(hit.xz, path.spin, rCamera, vec2(blur / max(hit.y, 0.05), blur));
    light += clear * (disk.rgb + jetLight[i] * uJetLight * JET_COLOUR);
    clear *= 1.0 - disk.a;
  }
  float last = path.crossings == 0 ? jetLight.x : path.crossings == 1 ? jetLight.y : path.crossings == 2 ? jetLight.z : jetLight.w;
  light += clear * last * uJetLight * JET_COLOUR;
  if (path.outcome == ESCAPED) light += clear * sky(path, rCamera, pixelAngle);
  return light;
}

vec3 emptySky(vec3 straight, float rCamera, float pixelAngle) {
  Path path;
  path.direction = straight;
  path.impact = 1e6; // nothing bends it
  // a small bright heart in a wide faint halo, like a lamp seen through a lens
  float away = length(straight + uEye / rCamera) / (0.025 * length(uUp));
  float light = 5.0 / pow(1.0 + away * away, 1.5) * exp(-0.004 * away * away);
  return sky(path, rCamera, pixelAngle) + uFlash * glow(uKelvin) * uExposure * light;
}

void main() {
  float rCamera = length(uEye);
  float pixelAngle = length(uUp) / uSize.y;
  vec3 straight = look(gl_FragCoord.xy);
  if (uGone) {
#ifdef FINE_PARTS
    discard;
#endif
    picture = vec4(emptySky(straight, rCamera, pixelAngle), 1.0);
    return;
  }
  float impact = length(cross(uEye, straight)) / sqrt(1.0 - 1.0 / rCamera);
  float pixelSize = pixelAngle * rCamera;

  // The ring and the edge of the shadow are thinner than a pixel, and so is everything
  // about a hole that has nearly gone. More rays there, one everywhere else.
  int side = 1;
  if (impact > NEAR_RING - pixelSize && impact < PAST_RING + pixelSize) side = 2;
  if (pixelSize > 0.1 && impact < DISK_OUTER + 2.0) side = 2;
  // light that went round the hole once more makes a far thinner ring, right at the edge
  if (abs(impact - 2.603) < 0.012 + pixelSize) side = 3;

  // Two passes share this file. One shader for both would slow down every pixel by a quarter.
#ifdef FINE_PARTS
  if (side == 1) discard;
  vec3 sum = vec3(0.0);
  int rays = side * side;
  for (int i = 0; i < rays; i++) {
    // a grid, sheared so that no two rays share a row or a column
    vec2 cell = vec2(float(i % side), float(i / side));
    vec2 nudge = (cell + (cell.yx + 0.5) / float(side)) / float(side) - 0.5;
    sum += trace(gl_FragCoord.xy + nudge, rCamera, pixelAngle);
  }
  picture = vec4(sum / float(rays), 1.0);
#else
  if (side > 1) discard;
  picture = vec4(trace(gl_FragCoord.xy, rCamera, pixelAngle), 1.0);
#endif
}
