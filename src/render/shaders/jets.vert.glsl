uniform float uTime, uStrandOffset;
varying vec2 vUv; varying float vY;
void main(){
  vUv=uv; vY=position.y;
  // helical corkscrew: tight twist near the black hole (t=0), loosening
  // into a wider spiral further out (t=1), slowly precessing over time.
  // uStrandOffset splits this into a double helix: two counter-phased
  // strands winding around the same axis, like a real jet's twin filaments.
  float t = uv.y;                                   // 0 = base near the hole, 1 = far tip
  float amp  = mix(0.04, 1.6, t);
  float freq = mix(24.0, 5.0, t);
  float phase = t*freq*6.2831853 + uTime*0.22 + uStrandOffset;
  vec3 pos = position;
  pos.x += cos(phase)*amp;
  pos.z += sin(phase)*amp;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.0);
}
