attribute float aRad, aAng, aOff, aSize;
uniform float uTurns, uRadius, uPixelRatio;
const float uRs = 1.0, uRin = 3.0, uRout = 11.25;
varying vec3 vCol; varying float vA; varying vec2 vTrailDir;
vec3 tc(float t){
  vec3 c=vec3(0.95,0.22,0.03);
  c=mix(c,vec3(1.0,0.45,0.08),smoothstep(0.0,0.4,t));
  c=mix(c,vec3(1.0,0.55,0.15),smoothstep(0.4,0.7,t));
  c=mix(c,vec3(1.0,0.58,0.18),smoothstep(0.7,1.0,t));
  return c;
}
void main(){
  float w = sqrt(uRs/(2.0*aRad)) * (14.0/aRad);  // omega ~ v/r
  float a = aAng + uTurns*w;
  vec3 p = vec3(aRad*cos(a), aOff, aRad*sin(a));
  float t = pow(uRin/aRad, 0.75);
  float proximity = clamp(1.0 - (aRad-uRin)/(uRout-uRin), 0.0, 1.0);
  float boost = 1.0 + 1.3*pow(proximity, 1.5);   // brighten as particles approach the hole
  vCol = tc(clamp(t,0.0,1.0)) * boost;
  vA = 0.55 + 0.45*pow(proximity,1.2);
  vec4 mv = modelViewMatrix*vec4(p,1.0);
  gl_Position = projectionMatrix*mv;
  // sized in units of the hole, so a shrinking disk does not become a pile
  // of full-size sprites. Below 1 px the GPU clamps the size, so dim instead.
  float px = aSize*uPixelRatio*(150.0/-mv.z)*2.3*uRadius;
  gl_PointSize = max(px, 1.0);
  float coverage = min(px*px, 1.0);
  vCol *= coverage; vA *= coverage;

  // subtle motion trail: screen-space direction of travel, from a moment ago to now
  float aPrev = aAng + (uTurns-0.12)*w;
  vec3 pPrev = vec3(aRad*cos(aPrev), aOff, aRad*sin(aPrev));
  vec4 clipNow  = projectionMatrix*mv;
  vec4 clipPrev = projectionMatrix*(modelViewMatrix*vec4(pPrev,1.0));
  vec2 dirNdc = clipNow.xy/clipNow.w - clipPrev.xy/clipPrev.w;
  vTrailDir = length(dirNdc) > 1e-6 ? normalize(vec2(dirNdc.x,-dirNdc.y)) : vec2(1.0,0.0);
}
