import type { MicProblem } from '../app/state';
import { Ear, median, rms } from './level';
import { micProblem } from './problem';

const CALIBRATION_MS = 1800;

/** Browsers tidy up speech by default, which would keep changing how loud the room looks. */
const RAW: MediaTrackConstraints = {
  autoGainControl: false, noiseSuppression: false, echoCancellation: false,
};

interface Listener {
  granted(): void;
  progress(fraction: number): void;
  /** the microphone went away by itself, for example unplugged */
  lost(): void;
}

async function storedPermission(): Promise<PermissionState | null> {
  try {
    return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state;
  } catch {
    return null; // some browsers will not say
  }
}

/** The visitor's microphone, read only as a loudness. Nothing is kept or sent. */
export class Mic {
  private session = 0;
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private ear: Ear | null = null;
  private readonly samples = new Float32Array(1024);

  /**
   * Asks for the microphone, then listens to the room for a moment. Call it from a
   * click, since browsers only start audio for one.
   */
  async open(listener: Listener): Promise<'ready' | 'cancelled' | MicProblem> {
    this.close();
    const session = this.session;
    if (!navigator.mediaDevices) return 'unsupported';

    const context = new AudioContext();
    this.context = context;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: RAW });
      if (session !== this.session) {
        // The visitor moved on before answering. Let go of it straight away.
        stream.getTracks().forEach((track) => track.stop());
        return 'cancelled';
      }
      this.stream = stream;
      stream.getAudioTracks()[0]?.addEventListener('ended', () => {
        if (session !== this.session) return;
        this.close();
        listener.lost();
      });
      await context.resume();
      const analyser = context.createAnalyser();
      analyser.fftSize = this.samples.length;
      context.createMediaStreamSource(stream).connect(analyser);
      this.analyser = analyser;
    } catch (reason) {
      if (session !== this.session) return 'cancelled';
      console.warn('No microphone:', reason);
      const problem = micProblem(reason, await storedPermission());
      if (session !== this.session) return 'cancelled';
      this.close();
      return problem;
    }

    listener.granted();
    const levels = await this.listen(session, listener);
    if (session !== this.session) return 'cancelled';
    this.ear = new Ear(median(levels));
    return 'ready';
  }

  /** Lets go of the microphone, so the browser's recording light goes out. */
  close(): void {
    this.session++;
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.context && this.context.state !== 'closed') void this.context.close();
    this.stream = this.context = this.analyser = this.ear = null;
  }

  /** How hard the visitor is feeding the hole, 0 to 1. Call once a frame. */
  feeding(dt: number): number {
    return this.ear?.hear(this.level(), dt) ?? 0;
  }

  /** TEMPORARY, for the ?mic readout: loudness in decibels, and what the browser does to the sound. */
  report(): string {
    const decibels = (x: number) => `${(20 * Math.log10(Math.max(x, 1e-6))).toFixed(0)} dB`;
    const made = this.stream?.getAudioTracks()[0]?.getSettings();
    if (!this.ear || !made) return 'mic off';
    return `sound ${decibels(this.level())}, room ${decibels(this.ear.floor.level)}, boost ${String(made.autoGainControl)}, `
      + `noise removal ${String(made.noiseSuppression)}, echo removal ${String(made.echoCancellation)}`;
  }

  private level(): number {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.samples);
    return rms(this.samples);
  }

  private listen(session: number, listener: Listener): Promise<number[]> {
    const levels: number[] = [];
    const start = performance.now();
    return new Promise((resolve) => {
      const sample = () => {
        if (session !== this.session) return resolve(levels);
        levels.push(this.level());
        const fraction = (performance.now() - start) / CALIBRATION_MS;
        listener.progress(Math.min(fraction, 1));
        if (fraction < 1) requestAnimationFrame(sample);
        else resolve(levels);
      };
      sample();
    });
  }
}
