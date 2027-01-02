import * as THREE from 'three';

function randn(){ // standard normal via Box-Muller
  let u=0,v=0; while(!u)u=Math.random(); while(!v)v=Math.random();
  return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
}
type StarUniforms = { uTime: THREE.IUniform<number>; uPixelRatio: THREE.IUniform<number> };

function makeStarMaterial(starUniforms: StarUniforms){
  return new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: `
      attribute float aSize; attribute vec3 color;
      varying vec3 vColor; varying float vTwinkle;
      uniform float uTime, uPixelRatio;
      void main(){
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        vTwinkle = 0.82 + 0.18*sin(uTime*2.0 + position.x*0.05 + position.z*0.07);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (300.0 / -mv.z);
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vTwinkle;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float r = length(d);
        if (r>0.5) discard;
        float core = smoothstep(0.5,0.0,r);
        gl_FragColor = vec4(vColor*vTwinkle*(pow(core,2.5)+0.15), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

/** The Milky Way: a band of stars with a brighter core and a dust lane, far behind the hole. */
function makeGalaxy(starUniforms: StarUniforms){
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
    const nearCore = Math.random() < 0.22;
    const u = nearCore
      ? CORE_U + randn() * (CORE_SPREAD*0.60)
      : randn() * BAND_LEN * 0.34;
    const v = randn() * BAND_WIDTH;
    const w = randn() * BAND_DEPTH;
    const x = u, y = v, z = w;

    // core-ward bulge: a smooth brightness/density weighting blended into the
    // band near one end (not a separate detached cluster off its plane).
    const core = Math.exp(-Math.pow((u-CORE_U)/CORE_SPREAD, 2));

    // dust lane: a darker stripe offset slightly from the band's brightness peak
    const inLane = Math.abs(v - 13.0) < 11.0 && Math.random() < 0.55;
    const cool = Math.min(Math.abs(u)/BAND_LEN, 1.0);
    c.setHSL(THREE.MathUtils.clamp(0.58 - cool*0.15 + core*0.09, 0, 0.64),
             THREE.MathUtils.clamp(0.28 + cool*0.18 - core*0.06, 0, 1.0),
             0.50 + Math.random()*0.28 + core*0.16);
    if (inLane){ c.offsetHSL(0.04, 0.18, -0.02); c.multiplyScalar(0.30); } // dark dust lane
    const bright = (0.80 + core*0.85) * (inLane ? 0.5 : 1.0);
    const sz = (Math.random()*1.15 + 0.5) * (1.0 + core*0.75);

    pos[i*3]=x; pos[i*3+1]=y; pos[i*3+2]=z;
    col[i*3]=c.r*bright; col[i*3+1]=c.g*bright; col[i*3+2]=c.b*bright;
    size[i]=sz;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',    new THREE.BufferAttribute(col,3));
  g.setAttribute('aSize',    new THREE.BufferAttribute(size,1));
  const galaxyPoints = new THREE.Points(g, makeStarMaterial(starUniforms));

  const galaxySpin = new THREE.Group();
  galaxySpin.add(galaxyPoints);
  const tiltGroup = new THREE.Group();
  tiltGroup.add(galaxySpin);
  tiltGroup.position.set(60, 90, -640);                    // distant backdrop, behind BH
  tiltGroup.rotation.x = THREE.MathUtils.degToRad(25);     // ~25 deg -> 3D look
  tiltGroup.rotation.z = THREE.MathUtils.degToRad(10);
  return { group: tiltGroup, spin: galaxySpin };
}
/** Faint stars all round, so no view is empty. */
function makeHalo(starUniforms: StarUniforms, count = 16000, radius = 780){
  const pos = new Float32Array(count*3), col = new Float32Array(count*3), size = new Float32Array(count);
  const c = new THREE.Color();
  for (let i=0;i<count;i++){
    const u = Math.random()*2-1, t = Math.random()*Math.PI*2, rr = Math.sqrt(1-u*u);
    const R = radius*(0.7+Math.random()*0.35);
    pos[i*3]=R*rr*Math.cos(t); pos[i*3+1]=R*u; pos[i*3+2]=R*rr*Math.sin(t);
    const temp = Math.pow(Math.random(),1.6);
    c.setHSL(THREE.MathUtils.clamp(0.62-temp*0.62,0,0.66), 0.2+temp*0.4, 0.5+Math.random()*0.35);
    const b = Math.random()<0.02 ? 2.2 : 0.7;            // a few bright foreground stars
    col[i*3]=c.r*b; col[i*3+1]=c.g*b; col[i*3+2]=c.b*b;
    size[i]=(Math.random()*Math.random()*2.0+0.4)*b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',    new THREE.BufferAttribute(col,3));
  g.setAttribute('aSize',    new THREE.BufferAttribute(size,1));
  return new THREE.Points(g, makeStarMaterial(starUniforms));
}
/** A distant sphere of stars with realistic colours and a few bright ones. */
function makeSkyStars(starUniforms: StarUniforms, count = 280000, radius = 2600){
  const pos = new Float32Array(count*3), col = new Float32Array(count*3), size = new Float32Array(count);
  const c = new THREE.Color();
  for (let i=0;i<count;i++){
    const u = Math.random()*2-1, t = Math.random()*Math.PI*2, rr = Math.sqrt(1-u*u);
    const R = radius*(0.85+Math.random()*0.15);
    pos[i*3]=R*rr*Math.cos(t); pos[i*3+1]=R*u; pos[i*3+2]=R*rr*Math.sin(t);
    // realistic stellar colour-temperature spread: cool blue-white through warm amber
    const temp = Math.random();
    c.setHSL(THREE.MathUtils.clamp(0.60 - temp*0.55, 0, 0.62), 0.15+Math.random()*0.35, 0.55+Math.random()*0.35);
    const roll = Math.random();
    const bright = roll<0.006 ? (3.4+Math.random()*1.8)        // rare, prominent hero stars
                 : roll<0.05  ? (1.8+Math.random()*1.4)        // moderately bright stars
                 : (0.5+Math.random()*0.6);                    // regular stars
    col[i*3]=c.r*bright; col[i*3+1]=c.g*bright; col[i*3+2]=c.b*bright;
    const sizeBoost = roll<0.006 ? 2.2 : 1.0;
    size[i]=(Math.random()*Math.random()*1.8+0.3)*bright*0.6*sizeBoost;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('color',    new THREE.BufferAttribute(col,3));
  g.setAttribute('aSize',    new THREE.BufferAttribute(size,1));
  return new THREE.Points(g, makeStarMaterial(starUniforms));
}
/** Soft coloured glows, each facing the hole. */
function makeNebulae(count = 26, radius = 2500){
  const group = new THREE.Group();
  const palette = [0x3b6bd6, 0xb84a5a, 0xe8e2c8, 0xf0f0f6, 0x8a5fd0]; // blue, red, warm white, cool white, violet
  for (let i=0;i<count;i++){
    const u = Math.random()*2-1, t = Math.random()*Math.PI*2, rr = Math.sqrt(1-u*u);
    const R = radius*(0.7+Math.random()*0.25);
    const pos = new THREE.Vector3(R*rr*Math.cos(t), R*u, R*rr*Math.sin(t));
    const nebColor = new THREE.Color(palette[Math.floor(Math.random()*palette.length)]);
    const mat = new THREE.ShaderMaterial({
      uniforms:{ uColor:{ value: nebColor } },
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
    const sz = radius*(0.10+Math.random()*0.16);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat);
    mesh.position.copy(pos);
    mesh.lookAt(0,0,0);          // always faces the origin, so it reads correctly from any orbit angle
    group.add(mesh);
  }
  return group;
}

/** Everything behind the hole. */
export function createSky(pixelRatio: number) {
  const uniforms: StarUniforms = { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio } };
  const galaxy = makeGalaxy(uniforms);
  const group = new THREE.Group();
  group.add(galaxy.group, makeHalo(uniforms), makeSkyStars(uniforms), makeNebulae());
  return {
    group,
    /** Stars are sized in pixels, so small screens need smaller ones. */
    fit(screenHeight: number) {
      uniforms.uPixelRatio.value = pixelRatio * Math.min(screenHeight / 800, 1);
    },
    update(time: number) {
      uniforms.uTime.value = time;
      galaxy.spin.rotation.y = time * 0.006;
    },
  };
}
