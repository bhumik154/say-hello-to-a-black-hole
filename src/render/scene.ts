import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { followDistance } from '../app/camera';
import { createBlackHole } from './blackHole';
import { createSky } from './sky';
import lensFrag from './shaders/lens.frag.glsl?raw';
import lensVert from './shaders/lens.vert.glsl?raw';

/** Smaller than this the hole is a dot, so stop before dividing by zero. */
const SMALLEST_RADIUS = 0.025;

/** Draws the hole. Lengths are in units of the starting hole's radius. */
export class BlackHoleScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.01, 5000);
  private readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly sky: ReturnType<typeof createSky>;
  private readonly hole: ReturnType<typeof createBlackHole>;
  private readonly startDistance: number;
  private radius = 1;
  private time = 0;

  private readonly lens = {
    tDiffuse: { value: null },
    uBH: { value: new THREE.Vector2(0.5, 0.5) },
    uHorizonR: { value: 0.05 },
    uPhotonR: { value: 0.075 },
    uAspect: { value: 1 },
    uVisible: { value: 1 },
    uTime: { value: 0 },
  };

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    this.camera.position.set(0, 5, 21);
    this.startDistance = this.camera.position.length();
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.rotateSpeed = 0.5;

    const pixelRatio = this.renderer.getPixelRatio();
    this.sky = createSky(pixelRatio);
    this.hole = createBlackHole(pixelRatio);
    this.scene.background = new THREE.Color(0x02030a);
    this.scene.add(this.sky.group, this.hole.group);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.5, 0.8));
    const lensPass = new ShaderPass(new THREE.ShaderMaterial({
      uniforms: this.lens, vertexShader: lensVert, fragmentShader: lensFrag,
    }));
    this.composer.addPass(lensPass);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** @param radius hole radius relative to the starting hole */
  render(dt: number, radius: number): void {
    this.time += dt;
    this.setRadius(Math.max(radius, SMALLEST_RADIUS));
    this.controls.update();
    this.sky.update(this.time);
    this.hole.update(dt, this.time, this.radius, this.camera.position);
    this.updateLens();
    this.composer.render(dt);
  }

  /** Anyone who zoomed in on a dying hole would otherwise start inside the next one. */
  resetZoom(): void {
    this.camera.position.setLength(Math.max(this.camera.position.length(), this.startDistance));
  }

  private setRadius(radius: number): void {
    const distance = this.camera.position.length();
    this.camera.position.setLength(followDistance(distance, this.radius, radius));
    this.radius = radius;
    this.controls.minDistance = 2.2 * radius;
    this.controls.maxDistance = 90 * Math.max(radius, 1);
  }

  private updateLens(): void {
    const centre = new THREE.Vector3().project(this.camera);
    this.lens.uBH.value.set(centre.x * 0.5 + 0.5, centre.y * 0.5 + 0.5);
    this.lens.uVisible.value = centre.z < 1 ? 1 : 0;
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.position.length();
    const apparent = this.radius / halfHeight / 2;
    this.lens.uHorizonR.value = Math.max(apparent, 0.001);
    this.lens.uPhotonR.value = Math.max(apparent * 1.5, 0.001);
    this.lens.uTime.value = this.time;
  }

  private resize(): void {
    const { innerWidth: w, innerHeight: h } = window;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.lens.uAspect.value = w / h;
  }
}
