/* types.ts — a parametric problem and the sounds it makes.
 * Sound is described as data (SoundCue) so each platform plays it with its own
 * audio backend: Web Audio in the browser, react-native-audio-api in Expo. */

import type { Tier } from "../progress/contract.ts";

export type Voice = "kick" | "snare" | "click" | "accent" | "tone";

/** A looped step grid, Jam-Bot style. A step is a 16th note at `bpm`. */
export type RhythmCue = {
  kind: "rhythm";
  at?: number;
  bpm: number;
  steps: number;
  bars: number;
  voices: { voice: Voice; hits: number[]; hz?: number }[];
};

/** Free-running pulses with their own periods in seconds (for tempo math). */
export type PulseCue = {
  kind: "pulses";
  at?: number;
  seconds: number;
  voices: { voice: Voice; periodS: number; hz?: number }[];
};

/** Plain tones, one after another or together. */
export type ToneCue = {
  kind: "tones";
  at?: number;
  mode: "sequence" | "together" | "sequence-then-together";
  hz: number[];
  seconds: number;
  wave?: "sine" | "triangle" | "sawtooth" | "square";
};

export type SoundCue = RhythmCue | PulseCue | ToneCue;

export type Choice = { id: string; label: string; correct: boolean; why: string };

export type Problem = {
  experimentId: string;
  skillId: string;
  tier: Tier;
  level: 0 | 1 | 2;
  seed: number;
  /** Saved as params_json. Also drives the 3D scene. */
  params: Record<string, number | string | boolean>;
  idea: { sentence: string; facts: [string, string, string]; preview: SoundCue[] };
  think: { prompt: string; choices: Choice[] };
  solve: {
    prompt: string;
    /** Always contains the literal "[ ? ]". */
    equation: string;
    unit?: string;
    exact: number;
    /** 0 means the answer must be exact. */
    tolerancePct: number;
    hint: string;
    input: { min: number; max: number; step: number; start: number };
  };
};

export type Experiment = {
  id: string;
  skillId: string;
  title: string;
  emoji: string;
  blurb: string;
  generate(tier: Tier, level: 0 | 1 | 2, seed: number): Problem;
  /** What the student's current answer sounds like. */
  answerCue(problem: Problem, value: number): SoundCue[];
};
