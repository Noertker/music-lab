/* webAudio.ts — the browser's audio backend for @music-lab/core's player.
 * An Expo app swaps this one file for a react-native-audio-api version. */

import { playCues, type AudioContextLike, type Playback, type SoundCue } from "@music-lab/core";

let ctx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let samples: { kick?: AudioBuffer; snare?: AudioBuffer } = {};
let current: Playback | null = null;

function context(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.connect(ctx.destination);
    void loadSamples(ctx);
  }
  return ctx;
}

async function loadSamples(c: AudioContext) {
  // Jam-Bot's original drum samples. If they fail to load, the core player synthesizes drums.
  const load = async (name: string) => {
    try {
      const res = await fetch(`./samples/${name}.wav`);
      return await c.decodeAudioData(await res.arrayBuffer());
    } catch {
      return undefined;
    }
  };
  const [kick, snare] = await Promise.all([load("kick"), load("snare")]);
  samples = { kick, snare };
}

/** Must run inside a click/tap handler the first time (browser autoplay rules). */
export async function unlockAudio() {
  const c = context();
  if (c.state !== "running") await c.resume();
}

export function play(cues: SoundCue[]): Playback {
  const c = context();
  if (c.state !== "running") void c.resume();
  current?.stop();
  current = playCues(c as unknown as AudioContextLike, cues, { destination: analyser, samples });
  return current;
}

/** Schedule cues at an absolute audio-clock time without stopping other sound
 * (used by the song player's look-ahead scheduler). */
export function scheduleAt(cues: SoundCue[], startAt: number): Playback {
  const c = context();
  return playCues(c as unknown as AudioContextLike, cues, { destination: analyser, samples, startAt });
}

export function stopAll() {
  current?.stop();
  current = null;
}

export const audioNow = () => (ctx ? ctx.currentTime : 0);
export const getAnalyser = () => analyser;
