/* player.ts — turns SoundCues into sound on any Web-Audio-shaped context.
 * Works with the browser's AudioContext and with react-native-audio-api (Expo),
 * which mirrors the Web Audio spec. Every note is scheduled up front on the
 * audio clock, so timing is sample-accurate and the returned event list lets
 * the 3D scene flash exactly when each hit sounds. */

import type { SoundCue, Voice } from "../problems/types.ts";

export interface ParamLike {
  value: number;
  setValueAtTime(v: number, t: number): unknown;
  exponentialRampToValueAtTime(v: number, t: number): unknown;
  linearRampToValueAtTime(v: number, t: number): unknown;
}
export interface NodeLike { connect(dest: any): unknown; disconnect(): void }
export interface SourceLike extends NodeLike { start(t?: number): void; stop(t?: number): void }
export interface OscLike extends SourceLike { type: any; frequency: ParamLike }
export interface GainLike extends NodeLike { gain: ParamLike }
export interface BufferSourceLike extends SourceLike { buffer: any }
export interface AudioContextLike {
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly destination: any;
  createOscillator(): OscLike;
  createGain(): GainLike;
  createBufferSource(): BufferSourceLike;
  createBuffer(channels: number, length: number, sampleRate: number): { getChannelData(c: number): Float32Array };
}

export type PlayedEvent = { time: number; voice: Voice; hz?: number; step?: number; steps?: number; cue: number };

export type Playback = {
  startTime: number;
  endTime: number;
  events: PlayedEvent[];
  stop: () => void;
};

export type PlayOptions = {
  destination?: any;
  /** Decoded drum samples (e.g. Jam-Bot's kick.wav / snare.wav). Synth fallback if missing. */
  samples?: Partial<Record<"kick" | "snare", any>>;
  volume?: number;
  leadIn?: number;
  /** Absolute audio-clock start time (for look-ahead scheduling, e.g. the song player). */
  startAt?: number;
};

export function playCues(ctx: AudioContextLike, cues: SoundCue[], opts: PlayOptions = {}): Playback {
  const master = ctx.createGain();
  master.gain.value = opts.volume ?? 0.8;
  master.connect(opts.destination ?? ctx.destination);

  const sources: SourceLike[] = [];
  const events: PlayedEvent[] = [];
  const t0 = opts.startAt ?? ctx.currentTime + (opts.leadIn ?? 0.08);
  let end = t0;

  const env = (t: number, dur: number, peak: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.01, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(master);
    return g;
  };

  const osc = (t: number, dur: number, hz: number, wave: string, peak: number) => {
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(hz, t);
    o.connect(env(t, dur, peak));
    o.start(t);
    o.stop(t + dur + 0.02);
    sources.push(o);
    end = Math.max(end, t + dur);
  };

  let noise: any = null;
  const noiseBuffer = () => {
    if (noise) return noise;
    const len = Math.floor(ctx.sampleRate * 0.25);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return noise;
  };

  const hit = (t: number, voice: Voice, hz?: number) => {
    const sample = voice === "kick" || voice === "snare" ? opts.samples?.[voice] : undefined;
    if (sample) {
      const s = ctx.createBufferSource();
      s.buffer = sample;
      const g = ctx.createGain();
      g.gain.value = 0.9;
      s.connect(g);
      g.connect(master);
      s.start(t);
      sources.push(s);
      end = Math.max(end, t + 0.4);
      return;
    }
    switch (voice) {
      case "kick": {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
        o.connect(env(t, 0.32, 0.9));
        o.start(t);
        o.stop(t + 0.35);
        sources.push(o);
        end = Math.max(end, t + 0.35);
        return;
      }
      case "snare": {
        const s = ctx.createBufferSource();
        s.buffer = noiseBuffer();
        s.connect(env(t, 0.18, 0.5));
        s.start(t);
        s.stop(t + 0.2);
        sources.push(s);
        end = Math.max(end, t + 0.2);
        return;
      }
      case "accent":
        return osc(t, 0.06, 1700, "sine", 0.35);
      case "click":
        return osc(t, 0.05, 1050, "sine", 0.25);
      case "tone":
        return osc(t, 0.14, hz ?? 660, "triangle", 0.3);
    }
  };

  cues.forEach((cue, ci) => {
    const start = t0 + (cue.at ?? 0);
    if (cue.kind === "rhythm") {
      const stepDur = 60 / cue.bpm / 4;
      for (let bar = 0; bar < cue.bars; bar++)
        for (const v of cue.voices)
          for (const step of v.hits) {
            if (step < 0 || step >= cue.steps) continue;
            const t = start + (bar * cue.steps + step) * stepDur;
            hit(t, v.voice, v.hz);
            events.push({ time: t, voice: v.voice, hz: v.hz, step, steps: cue.steps, cue: ci });
          }
      end = Math.max(end, start + cue.bars * cue.steps * stepDur);
    } else if (cue.kind === "pulses") {
      for (const v of cue.voices) {
        const n = Math.min(400, Math.floor(cue.seconds / v.periodS));
        for (let i = 0; i <= n; i++) {
          const t = start + i * v.periodS;
          hit(t, v.voice, v.hz);
          events.push({ time: t, voice: v.voice, hz: v.hz, cue: ci });
        }
      }
      end = Math.max(end, start + cue.seconds);
    } else {
      const wave = cue.wave ?? "triangle";
      const peak = 0.28 / Math.max(1, cue.hz.length * 0.75);
      let t = start;
      if (cue.mode !== "together") {
        for (const hz of cue.hz) {
          osc(t, cue.seconds, hz, wave, 0.28);
          events.push({ time: t, voice: "tone", hz, cue: ci });
          t += cue.seconds + 0.08;
        }
      }
      if (cue.mode !== "sequence") {
        for (const hz of cue.hz) {
          osc(t, cue.seconds * (cue.mode === "together" ? 1 : 1.6), hz, wave, peak);
          events.push({ time: t, voice: "tone", hz, cue: ci });
        }
      }
    }
  });

  return {
    startTime: t0,
    endTime: end,
    events: events.sort((a, b) => a.time - b.time),
    stop: () => {
      const now = ctx.currentTime;
      for (const s of sources) {
        try { s.stop(now); } catch { /* already stopped */ }
      }
      try { master.disconnect(); } catch { /* ignore */ }
    },
  };
}
