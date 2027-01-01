varying vec3 vN; varying vec3 vView;
void main(){
  vN = normalize(normalMatrix*normal);
  vec4 mv = modelViewMatrix*vec4(position,1.0);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix*mv;
}
