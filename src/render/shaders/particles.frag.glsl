varying vec3 vCol; varying float vA; varying vec2 vTrailDir;
void main(){
  vec2 d = (gl_PointCoord-0.5)*2.3;      // compensate so the head keeps its original size
  vec2 perpDir = vec2(-vTrailDir.y, vTrailDir.x);
  float along = dot(d, vTrailDir);
  float perp  = dot(d, perpDir);
  float longRel = along - 0.26;           // head sits further ahead, leaving room for a longer tail behind
  float r = length(vec2(longRel, perp));
  if (r>0.5) discard;
  float g = pow(smoothstep(0.5,0.0,r),2.0);
  float tailFade = longRel < 0.0 ? exp(longRel*1.4) : 1.0;   // tail persists much further before fading
  gl_FragColor=vec4(vCol*g*1.1*tailFade, g*vA*tailFade);
}
