import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
import { Glide } from '../app/glide';
import { LOOKS } from '../app/look';
import { seeded } from '../app/random';
import { glowTable, visible } from '../physics/blackbody';
import { heating } from '../physics/disk';
import { QUALITY, type Quality } from '../physics/geodesic';
import { makeStreaks } from './streaks';
import disk from './shaders/disk.glsl?raw';
import geodesic from './shaders/geodesic.glsl?raw';
import jets from './shaders/jets.glsl?raw';
import trace from './shaders/trace.frag.glsl?raw';

const TILT = THREE.MathUtils.degToRad(18);

/** Temperatures covered by the colour table. Must match disk.glsl. */
const GLOW = { entries: 512, coolest: 800, hottest: 40000 };

/** Brightness on screen of the hottest ring at rest, before the shift. */
const EXPOSURE = 0.75;
const WHITE = visible(6500)[1];

/** Display speed of the orbits. Real ones take about 10^-28 s here. */
const ORBIT_SPEED = 14;
/** Smaller holes have faster orbits, but not faster than this many times the starting speed. */
const TOP_SPEED = 4;

/** How long a layer of streaks lasts before shear winds it up too tightly, in orbit time. */
const LAYER_LIFE = 110;
const WOUND_AT_START = 30;

export function glowTexture() {
  const data = glowTable(GLOW.entries, GLOW.coolest, GLOW.hottest);
  const texture = new THREE.DataTexture(data, GLOW.entries, 1, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return texture;
}

export function streakTexture(anisotropy: number) {
  const [width, height] = [1024, 512];
  const bytes = Uint8Array.from(makeStreaks(width, height, seeded(11)), (x) => Math.round(Math.min(Math.max(x / 8 + 0.5, 0), 1) * 255));
  const texture = new THREE.DataTexture(bytes, width, height, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

/** What the hole is doing right now, as far as the picture shows it. */
export interface Moment {
  /** extra gas falling in, as a multiple of the resting flow */
  fed: number;
  /** how fast the gas and the jets move, where 1 is normal */
  speed: number;
  gone: boolean;
  /** 0 to 1 */
  flash: number;
}

/** Follows light for every pixel: one ray for most, then several for the thinnest parts. */
export class Tracer extends Pass {
  private readonly passes: FullScreenQuad[];
  private readonly toDisk = new THREE.Matrix4().makeRotationZ(-TILT);
  private orbits = 0;
  /** logarithm of the shown temperature, so that equal steps look about equal */
  private readonly heat = new Glide(Math.log(LOOKS.gold));

  private readonly uniforms = {
    uStep: { value: 0 }, uMaxSteps: { value: 0 }, uEscape: { value: 0 },
    uBending: { value: 1 }, uGone: { value: false }, uFlash: { value: 0 },
    uEye: { value: new THREE.Vector3() },
    uCorner: { value: new THREE.Vector3() }, uAcross: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() },
    uSize: { value: new THREE.Vector2(1, 1) },
    uToSky: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationZ(TILT)) },
    uSky: { value: null as THREE.Texture | null }, uSkyScale: { value: 1 },
    uGlow: { value: glowTexture() },
    uStreaks: { value: null as THREE.Texture | null },
    uKelvin: { value: 0 }, uExposure: { value: 0 }, uContrast: { value: 0.4 },
    uJetTime: { value: 0 }, uJetLight: { value: 0.5 }, uSkyLight: { value: 3 },
    uFlow: { value: [new THREE.Vector4(), new THREE.Vector4()] },
  };

  constructor(anisotropy: number) {
    super();
    this.uniforms.uStreaks.value = streakTexture(Math.min(anisotropy, 4));
    this.quality = QUALITY.medium;
    this.passes = [{}, { FINE_PARTS: '' }].map((defines) => new FullScreenQuad(new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: this.uniforms, defines,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: [jets, geodesic, disk, trace].join('\n'),
    })));
  }

  override render(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget): void {
    renderer.setRenderTarget(target);
    const { autoClear } = renderer;
    renderer.autoClear = false; // or the second pass would wipe out the first
    for (const pass of this.passes) pass.render(renderer);
    renderer.autoClear = autoClear;
  }

  /** @param kelvin shown temperature of the hottest ring */
  heatTo(kelvin: number, atOnce: boolean): void {
    if (atOnce) this.heat.jump(Math.log(kelvin));
    else this.heat.goal = Math.log(kelvin);
  }

  set quality({ step, maxSteps, escapeRadius }: Quality) {
    this.uniforms.uStep.value = step;
    this.uniforms.uMaxSteps.value = maxSteps;
    this.uniforms.uEscape.value = escapeRadius;
  }

  /** @param scale what to multiply the picture by, since bright stars were stored darker */
  showSky(texture: THREE.Texture, scale: number): void {
    this.uniforms.uSky.value = texture;
    this.uniforms.uSkyScale.value = scale;
  }

  override setSize(width: number, height: number): void {
    this.uniforms.uSize.value.set(width, height);
  }

  /** @param radius hole radius, in the same units as the camera position */
  update(dt: number, camera: THREE.PerspectiveCamera, radius: number, { fed, speed, gone, flash }: Moment): void {
    const u = this.uniforms;
    camera.updateMatrixWorld();
    u.uEye.value.copy(camera.position).divideScalar(radius).applyMatrix4(this.toDisk);
    const corner = (x: number, y: number) => {
      const v = new THREE.Vector3(x, y, -1).applyMatrix4(camera.projectionMatrixInverse);
      return v.divideScalar(-v.z).applyQuaternion(camera.quaternion).applyMatrix4(this.toDisk);
    };
    u.uCorner.value.copy(corner(-1, -1));
    u.uAcross.value.copy(corner(1, -1)).sub(u.uCorner.value);
    u.uUp.value.copy(corner(-1, 1)).sub(u.uCorner.value);

    u.uGone.value = gone;
    u.uFlash.value = flash;

    const kelvin = Math.exp(this.heat.step(dt));
    u.uKelvin.value = kelvin * heating(fed);
    u.uExposure.value = (EXPOSURE * WHITE) / visible(kelvin)[1]; // follows, as on a camera
    u.uJetTime.value = (u.uJetTime.value + dt * speed) % (20 * Math.PI); // a whole number of turns of both waves
    this.orbits += dt * speed * ORBIT_SPEED * Math.min(1 / radius, TOP_SPEED);
    u.uFlow.value.forEach((layer, i) => {
      const turns = this.orbits / LAYER_LIFE + i / 2;
      const cycle = Math.floor(turns), age = turns - cycle;
      // a new layer starts unseen, somewhere else in the pattern
      const shift = seeded(cycle * 2 + i);
      layer.set(WOUND_AT_START + age * LAYER_LIFE, 1 - Math.abs(2 * age - 1), shift(), shift());
    });
  }
}
