precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 uBH; uniform float uHorizonR, uPhotonR, uAspect, uVisible, uTime;
varying vec2 vUv;

void main(){
  // aspect-correct so distances are circular on screen
  vec2 uv = vUv;
  vec2 p  = (uv - uBH) * vec2(uAspect, 1.0);
  float d = length(p);
  vec2 dir = d>1e-5 ? p/d : vec2(0.0);

  if (uVisible < 0.5){ gl_FragColor = texture2D(tDiffuse, uv); return; }

  // gravitational deflection: pull background toward the hole.
  // magnitude ~ rs^2 / b^2 (screen-space analogue of alpha ~ 2rs/b integrated)
  float defl = (uHorizonR*uHorizonR) / max(d*d, 1e-4);
  defl = min(defl, 0.35);

  // chromatic aberration: sample R/G/B with slightly different deflection
  vec2 base = uv - dir * defl / vec2(uAspect,1.0);
  float ca = 0.010 * smoothstep(uPhotonR*3.0, uHorizonR, d);
  vec2 offR = dir*ca/vec2(uAspect,1.0);
  float cr = texture2D(tDiffuse, base + offR).r;
  float cg = texture2D(tDiffuse, base       ).g;
  float cb = texture2D(tDiffuse, base - offR).b;
  vec3 col = vec3(cr,cg,cb);

  // photon-sphere glow ring (thin bright annulus just outside horizon)
  float ring = smoothstep(uPhotonR*1.10, uPhotonR, d) *
               smoothstep(uHorizonR*0.98, uPhotonR, d);
  float flick = 0.85 + 0.15*sin(uTime*3.0 + atan(p.y,p.x)*6.0);
  col += vec3(1.0,0.82,0.55) * ring * 1.4 * flick;

  // event horizon: clean black interior with a razor edge
  float inside = smoothstep(uHorizonR, uHorizonR*0.985, d);
  col *= (1.0 - inside);

  gl_FragColor = vec4(col, 1.0);
}
