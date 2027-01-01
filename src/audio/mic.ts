import { feedingStrength, median, rms } from './level';

const CALIBRATION_MS = 1800;

/** The visitor's microphone, read only as a loudness. Nothing is recorded. */
export class Mic {
  ready = false;
  private analyser: AnalyserNode | null = null;
  private samples = new Float32Array(1024);
  private roomLevel = 0;

  /**
   * Asks for the microphone, then listens to the room for a moment.
   * @returns false if there is no microphone or the visitor said no
   */
  async open(onListening: () => void, onProgress: (fraction: number) => void): Promise<boolean> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const context = new AudioContext();
      await context.resume();
      this.analyser = context.createAnalyser();
      this.analyser.fftSize = this.samples.length;
      context.createMediaStreamSource(stream).connect(this.analyser);
    } catch (reason) {
      console.warn('No microphone:', reason);
      return false;
    }
    onListening();
    this.roomLevel = median(await this.listen(onProgress)) || 0.001;
    this.ready = true;
    return true;
  }

  /** How hard the visitor is feeding the hole, 0 to 1. */
  feeding(): number {
    return this.ready ? feedingStrength(this.level(), this.roomLevel) : 0;
  }

  private level(): number {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.samples);
    return rms(this.samples);
  }

  private listen(onProgress: (fraction: number) => void): Promise<number[]> {
    const levels: number[] = [];
    const start = performance.now();
    return new Promise((resolve) => {
      const sample = () => {
        levels.push(this.level());
        const fraction = (performance.now() - start) / CALIBRATION_MS;
        onProgress(Math.min(fraction, 1));
        if (fraction < 1) requestAnimationFrame(sample);
        else resolve(levels);
      };
      sample();
    });
  }
}
