import * as THREE from 'three';
import { ISCO, PHOTON_SPHERE } from '../physics/schwarzschild';
import diskFrag from './shaders/disk.frag.glsl?raw';
import diskVert from './shaders/disk.vert.glsl?raw';
import jetsFrag from './shaders/jets.frag.glsl?raw';
import jetsVert from './shaders/jets.vert.glsl?raw';
import particlesFrag from './shaders/particles.frag.glsl?raw';
import particlesVert from './shaders/particles.vert.glsl?raw';
import photonFrag from './shaders/photon.frag.glsl?raw';
import photonVert from './shaders/photon.vert.glsl?raw';

const DISK_OUTER = 11.25;
const TILT = THREE.MathUtils.degToRad(18);

const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;

function makeDisk() {
  const material = new THREE.ShaderMaterial({
    ...glow, side: THREE.DoubleSide, vertexShader: diskVert, fragmentShader: diskFrag,
    uniforms: { uTime: { value: 0 }, uTurns: { value: 0 }, uCamPos: { value: new THREE.Vector3() } },
  });
  const disk = new THREE.Mesh(new THREE.RingGeometry(ISCO, DISK_OUTER, 256, 64), material);
  // Known fault, kept so this port looks the same: the shader expects the ring in
  // its local XZ plane but RingGeometry lies in XY, which causes the hard-edged
  // wedges. The ray tracer replaces this disk.
  disk.rotation.x = -Math.PI / 2;
  return disk;
}

function makeParticles(pixelRatio: number, count = 16000) {
  const position = new Float32Array(count * 3);
  const radius = new Float32Array(count);
  const angle = new Float32Array(count);
  const offset = new Float32Array(count);
  const size = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = ISCO + Math.random() ** 1.6 * (DISK_OUTER - ISCO);
    const a = Math.random() * Math.PI * 2;
    radius[i] = r;
    angle[i] = a;
    offset[i] = (Math.random() * 2 - 1) * 0.1 * (r / DISK_OUTER);
    size[i] = Math.random() * 1.8 + 0.6;
    position.set([r * Math.cos(a), offset[i] ?? 0, r * Math.sin(a)], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aRad', new THREE.BufferAttribute(radius, 1));
  geometry.setAttribute('aAng', new THREE.BufferAttribute(angle, 1));
  geometry.setAttribute('aOff', new THREE.BufferAttribute(offset, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const material = new THREE.ShaderMaterial({
    ...glow, vertexShader: particlesVert, fragmentShader: particlesFrag,
    uniforms: { uTurns: { value: 0 }, uRadius: { value: 1 }, uPixelRatio: { value: pixelRatio } },
  });
  return new THREE.Points(geometry, material);
}

/** Two strands each way. Illustrative: jets are usually tied to a spinning hole, and this one does not spin. */
function makeJets(time: THREE.IUniform<number>) {
  const length = DISK_OUTER * 1.7;
  const geometry = new THREE.CylinderGeometry(0.12, 0.9, length, 40, 130, true);
  const jets = new THREE.Group();
  for (const strandOffset of [0, Math.PI]) {
    const material = new THREE.ShaderMaterial({
      ...glow, side: THREE.DoubleSide, vertexShader: jetsVert, fragmentShader: jetsFrag,
      uniforms: { uTime: time, uStrandOffset: { value: strandOffset } },
    });
    for (const direction of [1, -1]) {
      const jet = new THREE.Mesh(geometry, material);
      jet.position.y = direction * (length / 2 + 0.4);
      if (direction < 0) jet.rotation.z = Math.PI;
      jets.add(jet);
    }
  }
  return jets;
}

/**
 * The hole, its disk and jets, built once for a radius of 1.
 *
 * Everything around a hole that does not spin scales with its radius, so a
 * change of mass only changes the scale of the group. Nothing is rebuilt.
 */
export function createBlackHole(pixelRatio: number) {
  const group = new THREE.Group();
  group.rotation.z = TILT;

  const horizon = new THREE.Mesh(
    new THREE.SphereGeometry(0.999, 64, 64), new THREE.MeshBasicMaterial({ color: 0x000000 }));

  const time: THREE.IUniform<number> = { value: 0 };
  const photonSphere = new THREE.Mesh(
    new THREE.SphereGeometry(PHOTON_SPHERE, 64, 64),
    new THREE.ShaderMaterial({
      ...glow, side: THREE.BackSide, vertexShader: photonVert, fragmentShader: photonFrag,
      uniforms: { uTime: time, uColor: { value: new THREE.Color(0xffdca8) } },
    }));

  const disk = makeDisk();
  const particles = makeParticles(pixelRatio);
  group.add(horizon, photonSphere, disk, particles, makeJets(time));

  let turns = 0;
  return {
    group,
    /** Specks are sized in pixels, so small screens need smaller ones. */
    fit(screenHeight: number) {
      const size = particles.material.uniforms.uPixelRatio;
      if (size) size.value = pixelRatio * Math.min(screenHeight / 800, 1);
    },
    update(dt: number, now: number, radius: number, cameraPosition: THREE.Vector3) {
      // Orbits of a smaller hole are faster in proportion. Adding up the turns keeps
      // the pattern continuous while the radius changes.
      turns += dt / Math.max(radius, 0.1);
      time.value = now;
      group.scale.setScalar(radius);
      const d = disk.material.uniforms, p = particles.material.uniforms;
      if (d.uTime) d.uTime.value = now;
      if (d.uTurns) d.uTurns.value = turns;
      if (d.uCamPos) d.uCamPos.value.copy(cameraPosition);
      if (p.uTurns) p.uTurns.value = turns;
      if (p.uRadius) p.uRadius.value = radius;
    },
  };
}
