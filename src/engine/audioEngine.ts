import type { AudioFrameFeatures } from '../types/mv';
import { clamp } from './timelineMath';

/**
 * Unified Web Audio engine supporting both uploaded user audio files
 * and a built-in procedural chiptune/lo-fi synth track for instant demo playback.
 * Exposes real-time FFT/beat features and a MediaStreamDestination for WebM export.
 */
export class MVAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private objectUrl: string | null = null;

  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(256));
  private timeData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(256));

  private isDemoMode = true;
  private demoPlaying = false;
  private demoTime = 0;
  private demoDuration = 44;
  private demoBpm = 96;
  private lastStepIndex = -1;

  private prevEnergy = 0;
  private beatPulse = 0;
  private volume = 0.8;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.streamDest = this.ctx.createMediaStreamDestination();

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.analyser.connect(this.streamDest);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolume(v: number): void {
    this.volume = clamp(v, 0, 1);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public getExportAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.streamDest?.stream ?? null;
  }

  public hasCustomAudio(): boolean {
    return !this.isDemoMode && this.audioEl !== null;
  }

  public async loadAudioFile(file: File): Promise<{
    duration: number;
    peaks: number[];
  }> {
    this.stop();
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    if (this.mediaSource) {
      try {
        this.mediaSource.disconnect();
      } catch {
        // ignore disconnect errors
      }
      this.mediaSource = null;
    }

    const url = URL.createObjectURL(file);
    this.objectUrl = url;

    const el = new Audio();
    el.src = url;
    el.preload = 'auto';
    el.crossOrigin = 'anonymous';

    const duration = await new Promise<number>((resolve, reject) => {
      const onLoaded = () => {
        cleanup();
        resolve(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 60);
      };
      const onError = () => {
        cleanup();
        reject(new Error('无法解码所选音频文件，请尝试 MP3 / WAV / OGG 格式。'));
      };
      const cleanup = () => {
        el.removeEventListener('loadedmetadata', onLoaded);
        el.removeEventListener('error', onError);
      };
      el.addEventListener('loadedmetadata', onLoaded);
      el.addEventListener('error', onError);
    });

    this.audioEl = el;
    this.isDemoMode = false;

    const ctx = this.ensureContext();
    let peaks = generateSyntheticPeaks(160, duration);

    if (ctx && this.masterGain) {
      this.mediaSource = ctx.createMediaElementSource(el);
      this.mediaSource.connect(this.masterGain);

      try {
        const buf = await file.arrayBuffer();
        const decoded = await ctx.decodeAudioData(buf.slice(0));
        peaks = extractWaveformPeaks(decoded, 160);
      } catch {
        // Keep fallback peaks if decodeAudioData is unsupported for a codec
      }
    }

    return { duration, peaks };
  }

  public useDemoTrack(duration = 44, bpm = 96): number[] {
    this.stop();
    this.isDemoMode = true;
    this.demoDuration = duration;
    this.demoBpm = bpm;
    this.demoTime = 0;
    return generateSyntheticPeaks(160, duration);
  }

  public async play(fromTime?: number): Promise<void> {
    this.ensureContext();
    if (this.isDemoMode) {
      if (typeof fromTime === 'number') {
        this.demoTime = clamp(fromTime, 0, this.demoDuration);
      }
      this.lastStepIndex = -1;
      this.demoPlaying = true;
      return;
    }
    if (this.audioEl) {
      if (typeof fromTime === 'number') {
        this.audioEl.currentTime = clamp(fromTime, 0, this.audioEl.duration || 60);
      }
      await this.audioEl.play().catch(() => {});
    }
  }

  public pause(): void {
    if (this.isDemoMode) {
      this.demoPlaying = false;
      return;
    }
    this.audioEl?.pause();
  }

  public stop(): void {
    this.demoPlaying = false;
    this.demoTime = 0;
    this.lastStepIndex = -1;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
  }

  public seek(time: number): void {
    if (this.isDemoMode) {
      this.demoTime = clamp(time, 0, this.demoDuration);
      this.lastStepIndex = -1;
      return;
    }
    if (this.audioEl) {
      const maxD = this.audioEl.duration || 60;
      this.audioEl.currentTime = clamp(time, 0, maxD);
    }
  }

  public getCurrentTime(): number {
    if (this.isDemoMode) return this.demoTime;
    return this.audioEl?.currentTime ?? 0;
  }

  public isPlaying(): boolean {
    if (this.isDemoMode) return this.demoPlaying;
    return this.audioEl ? !this.audioEl.paused && !this.audioEl.ended : false;
  }

  /**
   * Advances demo synth playback (if active) and computes real-time audio reactivity features.
   */
  public tickAndSample(dt: number, isPlayingOverride?: boolean): AudioFrameFeatures {
    const safeDt = clamp(dt, 0.001, 0.05);

    if (this.isDemoMode && this.demoPlaying) {
      this.demoTime += safeDt;
      if (this.demoTime >= this.demoDuration) {
        this.demoTime = 0;
        this.lastStepIndex = -1;
      }
      this.triggerDemoSynthSteps(this.demoTime);
    }

    const playing = isPlayingOverride ?? this.isPlaying();

    if (this.analyser && playing) {
      this.analyser.getByteFrequencyData(this.freqData);
      this.analyser.getByteTimeDomainData(this.timeData);

      let bassSum = 0;
      let midSum = 0;
      let trebleSum = 0;
      const n = this.freqData.length;
      for (let i = 0; i < n; i++) {
        const v = this.freqData[i] / 255;
        if (i < n * 0.14) bassSum += v;
        else if (i < n * 0.5) midSum += v;
        else trebleSum += v;
      }

      const bass = clamp(bassSum / Math.max(1, n * 0.14), 0, 1);
      const mid = clamp(midSum / Math.max(1, n * 0.36), 0, 1);
      const treble = clamp(trebleSum / Math.max(1, n * 0.5), 0, 1);
      const energy = clamp(bass * 0.5 + mid * 0.35 + treble * 0.15, 0, 1);

      if (energy - this.prevEnergy > 0.08 && bass > 0.22) {
        this.beatPulse = Math.min(1, this.beatPulse + 0.65);
      } else {
        this.beatPulse = Math.max(0, this.beatPulse - safeDt * 3.4);
      }
      this.prevEnergy = energy;

      // Fallback gentle synthetic pulse if browser muted audio context before gesture
      if (energy < 0.02 && this.isDemoMode && this.demoPlaying) {
        return this.computeFallbackBeat(this.demoTime, safeDt);
      }

      const waveform: number[] = [];
      for (let i = 0; i < 32; i++) {
        const idx = Math.floor((i / 32) * this.timeData.length);
        waveform.push((this.timeData[idx] - 128) / 128);
      }

      return { bass, mid, treble, energy, beatPulse: this.beatPulse, waveform };
    }

    if (playing) {
      return this.computeFallbackBeat(this.getCurrentTime(), safeDt);
    }

    this.beatPulse = Math.max(0, this.beatPulse - safeDt * 4);
    return {
      bass: 0.05,
      mid: 0.05,
      treble: 0.05,
      energy: 0.05,
      beatPulse: this.beatPulse,
      waveform: new Array(32).fill(0),
    };
  }

  private computeFallbackBeat(time: number, dt: number): AudioFrameFeatures {
    const beatPhase = ((time * this.demoBpm) / 60) % 1;
    const pulse = Math.pow(1 - beatPhase, 3);
    this.beatPulse = Math.max(this.beatPulse - dt * 3, pulse);
    const waveform = Array.from({ length: 32 }, (_, i) =>
      Math.sin(time * 8 + i * 0.45) * (0.25 + pulse * 0.4)
    );
    return {
      bass: 0.25 + pulse * 0.55,
      mid: 0.28 + Math.sin(time * 3) * 0.15,
      treble: 0.2 + Math.cos(time * 5) * 0.12,
      energy: 0.3 + pulse * 0.4,
      beatPulse: this.beatPulse,
      waveform,
    };
  }

  private triggerDemoSynthSteps(time: number): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const eighthDur = 60 / this.demoBpm / 2;
    const step = Math.floor(time / eighthDur);
    if (step === this.lastStepIndex) return;
    this.lastStepIndex = step;

    const now = this.ctx.currentTime;
    // Nostalgic anime/chiptune progression: Fmaj7 -> G6 -> Em7 -> Am7
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [220.0, 261.63, 329.63, 392.0],
    ];
    const bar = Math.floor(step / 8) % chords.length;
    const sub = step % 8;
    const chord = chords[bar];

    // Warm square/triangle arpeggio note
    const noteFreq = chord[sub % chord.length] * (sub === 6 ? 2 : 1);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = sub % 2 === 0 ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(noteFreq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(sub % 2 === 0 ? 0.11 : 0.045, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, now + eighthDur * 0.92);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + eighthDur);

    // Warm sub bass on steps 0, 3, 4
    if (sub === 0 || sub === 3 || sub === 4) {
      const bassOsc = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(chord[0] * 0.5, now);
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
      bg.gain.exponentialRampToValueAtTime(0.001, now + eighthDur * 1.6);
      bassOsc.connect(bg);
      bg.connect(this.masterGain);
      bassOsc.start(now);
      bassOsc.stop(now + eighthDur * 1.7);
    }

    // Soft pixel kick on 0 and 4
    if (sub === 0 || sub === 4) {
      const kick = this.ctx.createOscillator();
      const kg = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(125, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      kg.gain.setValueAtTime(0.24, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      kick.connect(kg);
      kg.connect(this.masterGain);
      kick.start(now);
      kick.stop(now + 0.14);
    }
  }
}

export function extractWaveformPeaks(buffer: AudioBuffer, bars: number): number[] {
  const channel = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / bars));
  const peaks: number[] = [];
  for (let i = 0; i < bars; i++) {
    let max = 0;
    const start = i * blockSize;
    const end = Math.min(channel.length, start + blockSize);
    for (let j = start; j < end; j += Math.max(1, Math.floor(blockSize / 32))) {
      const abs = Math.abs(channel[j]);
      if (abs > max) max = abs;
    }
    peaks.push(clamp(max, 0.08, 1));
  }
  return peaks;
}

export function generateSyntheticPeaks(bars: number, duration: number): number[] {
  return Array.from({ length: bars }, (_, i) => {
    const t = i / bars;
    const arc = Math.sin(t * Math.PI) * 0.45 + 0.35;
    const pulse = Math.abs(Math.sin(t * duration * 1.2)) * 0.25;
    return clamp(arc + pulse, 0.12, 0.96);
  });
}
