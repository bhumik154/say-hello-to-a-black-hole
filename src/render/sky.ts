import * as THREE from 'three';
import { FIELD_OF_VIEW } from '../app/camera';
import { seeded } from '../app/random';

type Random = () => number;

function randn(random: Random){ // standard normal via Box-Muller
  let u=0,v=0; while(!u)u=random(); while(!v)v=random();
  return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
}
type StarUniforms = { uPixelRatio: THREE.IUniform<number>; uDim: THREE.IUniform<number> };

function makeStarMaterial(starUniforms: StarUniforms){
  return new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: `
      attribute float aSize; attribute vec3 color;
      varying vec3 vColor;
      uniform float uPixelRatio, uDim;
      void main(){
        vColor = color * uDim;
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        gl_Position = projectionMatrix * mv;
        // below one pixel the size cannot shrink any further, so dim instead
        float px = aSize * uPixelRatio * (300.0 / -mv.z);
        gl_PointSize = max(px, 1.0);
        vColor *= min(px, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vColor;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = length(d);
        if (r>0.5) discard;
        float core = smoothstep(0.5,0.0,r);
        gl_FragColor = vec4(vColor*0.82*(pow(core,2.5)+0.15), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

/** The Milky Way: a band of stars with a brighter core and a dust lane, far behind the hole. */
function makeGalaxy(starUniforms: StarUniforms, random: Random){
  const N = 320000, BAND_LEN = 1600, BAND_WIDTH = 62, BAND_DEPTH = 36;
  const CORE_U = 197, CORE_SPREAD = 228;   // core position along the band + how far its glow blends in
  const pos  = new Float32Array(N*3);
  const col  = new Float32Array(N*3);
  const size = new Float32Array(N);
  const c = new THREE.Color();
  for (let i=0;i<N;i++){
    // single flat population: position along the band's length (dense near the
    // middle, tapering into scattered stars at the ends), constant width/depth
    // across the band so it reads as a sheet, not a widening blob. A smaller
    // fraction of stars cluster loosely around the core, blending into the
    // broader band rather than cutting off sharply outside it.
    const nearCore = random() < 0.22;
    const u = nearCore
      ? CORE_U + randn(random) * (CORE_SPREAD*0.60)
      : randn(random) * BAND_LEN * 0.34;
    const v = randn(random) * BAND_WIDTH;
    const w = randn(random) * BAND_DEPTH;
    const x = u, y = v, z = w;

    // core-ward bulge: a smooth brightness/density weighting blended into the
    // band near one end (not a separate detached cluster off its plane).
    const core = Math.exp(-Math.pow((u-CORE_U)/CORE_SPREAD, 2));

    // dust lane: a darker stripe offset slightly from the band's brightness peak
    const inLane = Math.abs(v - 13.0) < 11.0 && random() < 0.55;
    const cool = Math.min(Math.abs(u)/BAND_LEN, 1.0);
    c.setHSL(THREE.MathUtils.clamp(0.58 - cool*0.15 + core*0.09, 0, 0.64),
             THREE.MathUtils.clamp(0.28 + cool*0.18 - core*0.06, 0, 1.0),
             0.50 + random()*0.28 + core*0.16);
    if (inLane){ c.offsetHSL(0.04, 0.18, -0.02); c.multiplyScalar(0.30); } // dark dust lane
    const bright = (0.80 + core*0.85) * (inLane ? 0.5 : 1.0);
    const sz = (random()*1.15 + 0.5) * (1.0 + core*0.75);

    pos[i*3]=x; pos[i*3+1]=y; pos[i*3+2]=z;
    col[i*3]=c.r*bright; col[i*3+1]=c.g*bright; col[i*3+2]=c.b*bright;
    size[i]=sz;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',    new THREE.BufferAttribute(col,3));
  g.setAttribute('aSize',    new THREE.BufferAttribute(size,1));
  const galaxyPoints = new THREE.Points(g, makeStarMaterial(starUniforms));

  const tiltGroup = new THREE.Group();
  tiltGroup.add(galaxyPoints);
  tiltGroup.position.set(60, 90, -640);                    // distant backdrop, behind BH
  tiltGroup.rotation.x = THREE.MathUtils.degToRad(25);     // ~25 deg -> 3D look
  tiltGroup.rotation.z = THREE.MathUtils.degToRad(10);
  return tiltGroup;
}
/** Faint stars all round, so no view is empty. */
function makeHalo(starUniforms: StarUniforms, random: Random, count = 16000, radius = 780){
  const pos = new Float32Array(count*3), col = new Float32Array(count*3), size = new Float32Array(count);
  const c = new THREE.Color();
  for (let i=0;i<count;i++){
    const u = random()*2-1, t = random()*Math.PI*2, rr = Math.sqrt(1-u*u);
    const R = radius*(0.7+random()*0.35);
    pos[i*3]=R*rr*Math.cos(t); pos[i*3+1]=R*u; pos[i*3+2]=R*rr*Math.sin(t);
    const temp = Math.pow(random(),1.6);
    c.setHSL(THREE.MathUtils.clamp(0.62-temp*0.62,0,0.66), 0.2+temp*0.4, 0.5+random()*0.35);
    const b = random()<0.02 ? 2.2 : 0.7;            // a few bright foreground stars
    col[i*3]=c.r*b; col[i*3+1]=c.g*b; col[i*3+2]=c.b*b;
    size[i]=(random()*random()*2.0+0.4)*b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',    new THREE.BufferAttribute(col,3));
  g.setAttribute('aSize',    new THREE.BufferAttribute(size,1));
  return new THREE.Points(g, makeStarMaterial(starUniforms));
}
/** A distant sphere of stars with realistic colours and a few bright ones. */
function makeSkyStars(starUniforms: StarUniforms, random: Random, count = 280000, radius = 2600){
  const pos = new Float32Array(count*3), col = new Float32Array(count*3), size = new Float32Array(count);
  const c = new THREE.Color();
  for (let i=0;i<count;i++){
    const u = random()*2-1, t = random()*Math.PI*2, rr = Math.sqrt(1-u*u);
    const R = radius*(0.85+random()*0.15);
    pos[i*3]=R*rr*Math.cos(t); pos[i*3+1]=R*u; pos[i*3+2]=R*rr*Math.sin(t);
    // realistic stellar colour-temperature spread: cool blue-white through warm amber
    const temp = random();
    c.setHSL(THREE.MathUtils.clamp(0.60 - temp*0.55, 0, 0.62), 0.15+random()*0.35, 0.55+random()*0.35);
    const roll = random();
    const bright = roll<0.006 ? (3.4+random()*1.8)        // rare, prominent hero stars
                 : roll<0.05  ? (1.8+random()*1.4)        // moderately bright stars
                 : (0.5+random()*0.6);                    // regular stars
    col[i*3]=c.r*bright; col[i*3+1]=c.g*bright; col[i*3+2]=c.b*bright;
    const sizeBoost = roll<0.006 ? 2.2 : 1.0;
    size[i]=(random()*random()*1.8+0.3)*bright*0.6*sizeBoost;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',    new THREE.BufferAttribute(col,3));
  g.setAttribute('aSize',    new THREE.BufferAttribute(size,1));
  return new THREE.Points(g, makeStarMaterial(starUniforms));
}
/** Soft coloured glows, each facing the hole. */
function makeNebulae(random: Random, count = 26, radius = 2500){
  const group = new THREE.Group();
  const palette = [0x3b6bd6, 0xb84a5a, 0xe8e2c8, 0xf0f0f6, 0x8a5fd0]; // blue, red, warm white, cool white, violet
  for (let i=0;i<count;i++){
    const u = random()*2-1, t = random()*Math.PI*2, rr = Math.sqrt(1-u*u);
    const R = radius*(0.7+random()*0.25);
    const pos = new THREE.Vector3(R*rr*Math.cos(t), R*u, R*rr*Math.sin(t));
    const nebColor = new THREE.Color(palette[Math.floor(random()*palette.length)]);
    const mat = new THREE.ShaderMaterial({
      uniforms:{ uColor:{ value: nebColor.multiplyScalar(1 / HEADROOM) } },
      vertexShader:`varying vec2 vUv; void main(){ vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader:`
        uniform vec3 uColor; varying vec2 vUv;
        float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
          float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1));
          return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
        void main(){
          float d = length(vUv-0.5)*2.0;
          float body = pow(max(1.0-d,0.0), 2.2);
          float wisp = noise(vUv*4.0)*0.5 + noise(vUv*9.0)*0.5;
          float a = body*(0.35+0.65*wisp);
          gl_FragColor = vec4(uColor, a*0.5);
        }`,
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
    });
    const sz = radius*(0.10+random()*0.16);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat);
    mesh.position.copy(pos);
    mesh.lookAt(0,0,0);          // always faces the origin, so it reads correctly from any orbit angle
    group.add(mesh);
  }
  return group;
}

/** Stars brighter than white are stored this many times darker, so that they survive 8-bit colour. */
export const HEADROOM = 4;

const BACKGROUND = new THREE.Color().setRGB(2 / 255, 3 / 255, 10 / 255);

/**
 * Draws everything behind the hole into a cube map, once. The tracer looks up
 * where each bent ray ends. The same seed gives the same sky every time.
 *
 * @param size pixels along each side of the cube
 * @param screenHeight of the page, since stars are sized for the screen
 */
export function drawSky(renderer: THREE.WebGLRenderer, size: number, screenHeight: number): THREE.WebGLCubeRenderTarget {
  const target = new THREE.WebGLCubeRenderTarget(size, {
    colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const random = seeded(4);
  const pixelsPerUnit = screenHeight / (2 * Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2)));
  const uniforms: StarUniforms = {
    uPixelRatio: { value: (size / 2 / pixelsPerUnit) * Math.min(screenHeight / 800, 1) },
    uDim: { value: 1 / HEADROOM },
  };
  const scene = new THREE.Scene();
  scene.background = BACKGROUND.clone().multiplyScalar(1 / HEADROOM);
  scene.add(makeGalaxy(uniforms, random), makeHalo(uniforms, random), makeSkyStars(uniforms, random), makeNebulae(random));
  new THREE.CubeCamera(0.1, 5000, target).update(renderer, scene);
  scene.traverse((thing) => {
    if (!(thing instanceof THREE.Points || thing instanceof THREE.Mesh)) return;
    (thing.geometry as THREE.BufferGeometry).dispose();
    (thing.material as THREE.Material).dispose();
  });
  return target;
}

/** A texel about as big as a pixel, within reason: 2048 takes about 130 MB. */
export function skySize(pixelsHigh: number): number {
  const wanted = (pixelsHigh / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2))) * 2;
  return wanted > 1500 ? 2048 : wanted > 750 ? 1024 : 512;
}
