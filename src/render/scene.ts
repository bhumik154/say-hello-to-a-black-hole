import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CLOSEST, COMFORT_RATIO, FIELD_OF_VIEW, followDistance, orbit, startDistance } from '../app/camera';
import { LOOKS, type Look } from '../app/look';
import { LADDER, pixelRatio } from '../app/quality';
import { QUALITY } from '../physics/geodesic';
import { drawSky, HEADROOM, skySize } from './sky';
import { Tracer } from './tracer';

/** Smaller than this the hole is a dot, so stop before dividing by zero. */
const SMALLEST_RADIUS = 0.025;

/** Radians per second, and zoom per second, while a key is held. */
const TURN_SPEED = 1.1;
const ZOOM_SPEED = 0.9;

/** The glow is a blur, so half the pixels each way look the same. */
class HalfSizeBloom extends UnrealBloomPass {
  override setSize(width: number, height: number): void {
    super.setSize(width / 2, height / 2);
  }
}

/** Strength of the glow round bright gas, like light spilling in a camera. Artistic. */
const GLOW = 0.04;

/** Seconds for the hole to glide to a new place on screen. */
const FRAMING_GLIDE = 0.45;

export interface Steering { around: number; up: number; away: number }

/** Draws the hole. Lengths are in units of the starting hole's radius. */
export class BlackHoleScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.01, 5000);
  private readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly tracer: Tracer;
  private readonly bloom = new HalfSizeBloom(new THREE.Vector2(1, 1), GLOW, 0.3, 1);
  private sky: THREE.WebGLCubeRenderTarget | null = null;
  private startDistance = startDistance(1);
  private readonly framing = new THREE.Vector2();
  private readonly framingGoal = new THREE.Vector2();
  private radius = 1;
  private rung = 0;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    this.camera.position.set(0, 5, 21).setLength(this.startDistance);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.rotateSpeed = 0.5;
    this.controls.enablePan = false; // everything assumes the hole is in the middle
    this.controls.autoRotateSpeed = 0.5;

    this.tracer = new Tracer(this.renderer.capabilities.getMaxAnisotropy());
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.composer.addPass(this.tracer);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    // whatever was drawn once is gone after the graphics were lost
    this.renderer.domElement.addEventListener('webglcontextrestored', () => this.makeSky());
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.makeSky();
  }

  /** Tells the page when the device takes the graphics away, and when it gives them back. */
  onLost(lost: () => void, restored: () => void): void {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
  }

  show(look: Look, atOnce: boolean): void {
    this.tracer.heatTo(LOOKS[look], atOnce);
  }

  /** Turns slowly by itself, for the intro. */
  set drifting(on: boolean) {
    this.controls.autoRotate = on;
  }

  /** Where the hole sits: fractions of the screen right of and above the middle. */
  frame(right: number, above: number, glide: boolean): void {
    this.framingGoal.set(right, above);
    if (!glide) this.framing.copy(this.framingGoal);
  }

  steer({ around, up, away }: Steering, dt: number): void {
    if (!around && !up && !away) return;
    const p = this.camera.position;
    p.set(...orbit([p.x, p.y, p.z], around * TURN_SPEED * dt, up * TURN_SPEED * dt));
    const distance = p.length() * Math.exp(away * ZOOM_SPEED * dt);
    p.setLength(THREE.MathUtils.clamp(distance, this.controls.minDistance, this.controls.maxDistance));
  }

  /**
   * @param radius hole radius relative to the starting hole
   * @param fed extra gas falling in, as a multiple of the resting flow
   */
  render(dt: number, radius: number, fed: number): void {
    this.setRadius(Math.max(radius, SMALLEST_RADIUS));
    this.controls.update(dt);
    this.framing.lerp(this.framingGoal, 1 - Math.exp(-dt / FRAMING_GLIDE));
    const { innerWidth: w, innerHeight: h } = window;
    this.camera.setViewOffset(w, h, -this.framing.x * w, this.framing.y * h, w, h);
    this.tracer.update(dt, this.camera, this.radius, fed);
    this.bloom.strength = GLOW / (1 + fed); // or a loud voice would fill the shadow with light
    this.composer.render(dt);
  }

  /** Anyone who zoomed in on a dying hole would otherwise start inside the next one. */
  resetZoom(): void {
    this.camera.position.setLength(Math.max(this.camera.position.length(), this.startDistance));
  }

  private setRadius(radius: number): void {
    const distance = this.camera.position.length();
    const comfort = (COMFORT_RATIO * this.startDistance) / startDistance(Infinity);
    this.camera.position.setLength(followDistance(distance, this.radius, radius, comfort));
    this.radius = radius;
    this.controls.minDistance = CLOSEST * radius;
    this.controls.maxDistance = 90 * Math.max(radius, 1);
  }

  /** @param rung step of the quality ladder, where 0 is the full picture */
  set quality(rung: number) {
    if (rung === this.rung) return;
    this.rung = rung;
    this.tracer.quality = QUALITY[this.step.paths];
    this.fitPixels();
  }

  private get step() {
    return LADDER[this.rung] ?? LADDER[0];
  }

  private fitPixels(): void {
    const { innerWidth: w, innerHeight: h } = window;
    const ratio = pixelRatio(w, h, window.devicePixelRatio) * this.step.scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
  }

  private makeSky(): void {
    this.sky?.dispose();
    this.sky = drawSky(this.renderer, skySize(this.renderer.domElement.height), window.innerHeight);
    this.tracer.showSky(this.sky.texture, HEADROOM);
  }

  private resize(): void {
    const { innerWidth: w, innerHeight: h } = window;
    // keep the view the visitor chose when a phone is turned on its side
    const start = startDistance(w / h);
    this.camera.position.multiplyScalar(start / this.startDistance);
    this.startDistance = start;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fitPixels();
  }
}
