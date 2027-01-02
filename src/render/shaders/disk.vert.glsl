varying vec3 vLocal;   // object-space position (disk lies in XZ plane)
varying vec3 vWorld;
varying vec3 vVelWorld; // world-space Keplerian orbital velocity direction
void main(){
  vLocal = position;
  vec4 w = modelMatrix * vec4(position,1.0);
  vWorld = w.xyz;
  vec3 velLocal = normalize(vec3(-position.z, 0.0, position.x));
  vVelWorld = normalize((modelMatrix * vec4(velLocal,0.0)).xyz);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
}
