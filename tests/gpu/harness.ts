/**
 * Runs the app's own shader code on the graphics chip and reads numbers back,
 * not colours. Used by the tests next to this file and never shipped.
 */
import disk from '../../src/render/shaders/disk.glsl?raw';
import geodesic from '../../src/render/shaders/geodesic.glsl?raw';
import { glowTexture, streakTexture } from '../../src/render/tracer';
import jets from '../../src/render/shaders/jets.glsl?raw';

const files = { geodesic, disk, jets };

export interface Job {
  /** Shader files to include, in order. */
  use: (keyof typeof files)[];
  /** Body of `vec4 result(vec4 a, vec4 b)`. */
  body: string;
  /** Eight numbers for each run, seen by the shader as `a` and `b`. */
  inputs: number[][];
  /** Lists of four numbers for a vec4. */
  uniforms?: Record<string, number | number[]>;
  /** Replaces text in the shader, to prove that a test notices. */
  sabotage?: [string, string];
}

function context(): WebGL2RenderingContext {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl?.getExtension('EXT_color_buffer_float')) throw new Error('This browser cannot draw numbers');
  return gl;
}
const gl = context();

function compile(type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('The graphics context is gone');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'no log');
  return shader;
}

/** The very pictures that the app gives to the disk shader. */
function loadDiskTextures(program: WebGLProgram): void {
  const glow = glowTexture().image, streaks = streakTexture(1).image;
  const load = (unit: number, name: string, upload: () => void, filter: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    upload();
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  };
  load(1, 'uGlow', () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, glow.width, glow.height, 0, gl.RGBA, gl.FLOAT, glow.data as Float32Array), gl.NEAREST);
  load(2, 'uStreaks', () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, streaks.width, streaks.height, 0, gl.RED, gl.UNSIGNED_BYTE, streaks.data as Uint8Array), gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
}

const WIDTH = 1024;

function run({ use, body, inputs, uniforms = {}, sabotage }: Job): number[][] {
  let code = use.map((name) => files[name]).join('\n');
  if (sabotage) {
    if (!code.includes(sabotage[0])) throw new Error(`nothing to sabotage: ${sabotage[0]}`);
    code = code.replace(...sabotage);
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, `#version 300 es
    void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4.0 - 1.0, 0.0, 1.0); }`));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; precision highp int; precision highp sampler2D;
    uniform sampler2D uInputs; out vec4 answer;
    ${code}
    vec4 result(vec4 a, vec4 b) { ${body} }
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      answer = result(texelFetch(uInputs, ivec2(at.x * 2, at.y), 0), texelFetch(uInputs, ivec2(at.x * 2 + 1, at.y), 0));
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'no log');
  gl.useProgram(program);

  const rows = Math.ceil(inputs.length / WIDTH);
  const data = new Float32Array(WIDTH * rows * 8);
  inputs.forEach((values, i) => data.set(values, i * 8));
  const texture = (width: number, pixels: Float32Array | null) => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, rows, 0, gl.RGBA, gl.FLOAT, pixels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return made;
  };
  const output = texture(WIDTH, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, output, 0);
  texture(WIDTH * 2, data); // stays bound for the shader to read
  if (use.includes('disk')) loadDiskTextures(program);
  for (const [name, value] of Object.entries(uniforms)) {
    const place = gl.getUniformLocation(program, name);
    if (Array.isArray(value)) gl.uniform4fv(place, value);
    else if (name === 'uMaxSteps') gl.uniform1i(place, value);
    else gl.uniform1f(place, value);
  }
  gl.viewport(0, 0, WIDTH, rows);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const read = new Float32Array(WIDTH * rows * 4);
  gl.readPixels(0, 0, WIDTH, rows, gl.RGBA, gl.FLOAT, read);
  // Windows compiles some shaders only when they first draw, and drops the context if that fails
  const error = gl.isContextLost() ? 'context lost while drawing' : gl.getError();
  if (error) throw new Error(`WebGL error ${error}`);
  return inputs.map((_, i) => [...read.subarray(i * 4, i * 4 + 4)]);
}

Object.assign(window, { run });
