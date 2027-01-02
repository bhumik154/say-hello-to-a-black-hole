precision highp float;
varying vec3 vLocal; varying vec3 vWorld; varying vec3 vVelWorld;
uniform float uTime, uTurns;   // uTurns: time scaled by 1/radius, so small holes spin faster
const float uRs = 1.0, uRin = 3.0, uRout = 11.25;
uniform vec3  uCamPos;

// --- cheap value-noise fbm for turbulence ---
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*noise(p); p*=2.03; a*=0.5;} return s; }

// Shakura-Sunyaev-ish temperature -> colour (deep red -> white/blue-white)
vec3 tempColor(float t){          // t in [0,1], 1 = hottest inner
  vec3 c = vec3(0.85,0.12,0.03);                                   // deep red
  c = mix(c, vec3(1.0,0.45,0.10), smoothstep(0.0,0.35,t));         // orange
  c = mix(c, vec3(1.0,0.85,0.42), smoothstep(0.35,0.62,t));        // yellow
  c = mix(c, vec3(1.0,1.0,0.98),  smoothstep(0.62,0.85,t));        // white-hot
  c = mix(c, vec3(1.0,0.95,0.82), smoothstep(0.85,1.0,t));         // warm white-gold
  return c;
}

void main(){
  float r = length(vLocal.xz);
  if (r < uRin || r > uRout) discard;
  float ang = atan(vLocal.z, vLocal.x);

  // radial fraction & temperature (T ~ r^-3/4)
  float f = (r - uRin) / (uRout - uRin);          // 0 inner .. 1 outer
  float temp = pow(uRin / r, 0.75);                // ~1 at ISCO, small outside
  temp = clamp(temp, 0.0, 1.0);

  // spiral turbulence, advected by rotation (faster inner: v ~ r^-1/2)
  float vk = sqrt(uRs / (2.0*r));                  // beta = v/c for circular orbit
  float rot = uTurns * (0.6/ max(r*0.15,0.05));
  vec2 np = vec2(ang*3.0 + rot, r*1.4);
  float turb = fbm(np) * 0.65 + fbm(np*2.7 - rot)*0.35;
  float lanes = 0.55 + 0.45*turb;

  // --- Keplerian orbital velocity (computed in vertex shader) ---
  vec3 toCam    = normalize(uCamPos - vWorld);
  float cosT    = dot(vVelWorld, toCam);           // >0 approaching observer

  // --- relativistic Doppler beaming: D = 1/(gamma (1 - beta cosT)) ---
  float beta  = clamp(vk, 0.0, 0.98);
  float gamma = 1.0 / sqrt(1.0 - beta*beta);
  float dopp  = 1.0 / (gamma * (1.0 - beta*cosT));

  // --- gravitational redshift g = sqrt(1 - rs/r) ---
  float grav  = sqrt(max(1.0 - uRs/r, 0.0));

  // combined observed shift; brightness beaming ~ D^3 (clamped for display)
  float shift  = dopp * grav;
  float beam   = pow(clamp(dopp, 0.35, 1.9), 2.6);

  vec3 col = tempColor(temp);
  // hue shift: approaching -> bright warm highlight, receding + deep well -> redder
  float ds = clamp((shift-1.0)*1.4, -1.0, 1.0);
  col = mix(col, vec3(1.0,0.92,0.72), max(ds,0.0)*0.7);   // warm highlight
  col = mix(col, vec3(1.0,0.28,0.12), max(-ds,0.0)*0.7); // redshift

  // radial brightness profile (bright hot inner, fading outer)
  float radial = pow(1.0 - f, 1.4) + 0.10;
  float edgeIn  = smoothstep(uRin, uRin*1.15, r);        // soft inner cut
  float edgeOut = 1.0 - smoothstep(uRout*0.5, uRout, r); // soft outer fade
  float flicker = 0.9 + 0.1*sin(uTime*6.0 + ang*4.0 + r);

  float alpha = lanes * radial * edgeIn * edgeOut * grav;
  vec3  outc  = col * beam * radial * lanes * flicker * 0.55;

  gl_FragColor = vec4(outc, clamp(alpha,0.0,1.0));
}
