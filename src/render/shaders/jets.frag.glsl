uniform float uTime; varying vec2 vUv; varying float vY;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
void main(){
  float edge = 1.0 - abs(vUv.x-0.5)*2.0;      // radial across cone
  float axial = vUv.y;                         // 0 base .. 1 tip
  float flow = noise(vec2(vUv.x*6.0, vUv.y*10.0 - uTime*3.0));
  float core = pow(edge, 2.2);
  float taper = smoothstep(1.0,0.15,axial);    // fade toward tip
  vec3 hot = mix(vec3(0.38,0.14,0.70), vec3(0.62,0.50,1.0), core); // blue-purple relativistic plasma
  float a = core*taper*(0.5+0.5*flow)*0.6;
  gl_FragColor = vec4(hot*(core*1.3+0.2), a);
}
