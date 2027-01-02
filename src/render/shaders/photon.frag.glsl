uniform float uTime; uniform vec3 uColor;
varying vec3 vN; varying vec3 vView;
void main(){
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 3.5);
  float flick = 0.85 + 0.15*sin(uTime*3.0);
  gl_FragColor = vec4(uColor*fres*flick*1.6, fres);
}
