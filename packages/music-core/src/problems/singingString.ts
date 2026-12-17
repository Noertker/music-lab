/* singingString.ts — Experiment "Singing String": intervals are frequency ratios.
 * A vibrating string shows the standing wave; the audio plays the real pitches. */

import type { Experiment, Problem, SoundCue } from "./types.ts";
import type { Tier } from "../progress/contract.ts";
import { makeRng } from "../random.ts";
import { shuffle } from "./grade.ts";
import { etErrorCents, intervalById, justCents } from "../acoustics.ts";

const EXPERIMENT_ID = "music.singing-string";
const SKILL_ID = "music.interval-ratios";

const BASES = [110, 120, 150, 180, 200, 220, 240, 300];
const MIDDLE_INTERVALS = [["octave", "fifth"], ["fifth", "fourth"], ["major-third", "major-sixth", "minor-third"]];
const COLLEGE_INTERVALS = [["major-third", "minor-third"], ["major-sixth", "fifth"], ["fourth", "fifth", "minor-third"]];

function base(tier: Tier, level: 0 | 1 | 2, seed: number) {
  return { experimentId: EXPERIMENT_ID, skillId: SKILL_ID, tier, level, seed };
}

function octave(tier: Tier, level: 0 | 1 | 2, seed: number): Problem {
  const rng = makeRng(seed);
  const f = rng.pick(level === 0 ? [100, 150, 200] : BASES);
  const divisor = level === 2 ? rng.pick([2, 4]) : 2;
  const exact = f * divisor;
  const part = divisor === 2 ? "half" : "a quarter";
  return {
    ...base(tier, level, seed),
    params: { variant: "octave", baseHz: f, divisor },
    idea: {
      sentence: "A shorter string vibrates faster, and faster vibration sounds higher.",
      facts: [
        "Pitch is how many times per second something vibrates (Hertz, Hz).",
        "Cut a string's length in half and it vibrates twice as fast.",
        "Twice as fast sounds like the same note, just higher: an octave.",
      ],
      preview: [{ kind: "tones", mode: "sequence", hz: [f, f * 2], seconds: 0.9, wave: "triangle" }],
    },
    think: {
      prompt: "When you make a vibrating string shorter, its note gets…",
      choices: shuffle(
        [
          { id: "higher", label: "Higher", correct: true, why: "A shorter string vibrates faster, and faster vibrations sound higher." },
          { id: "lower", label: "Lower", correct: false, why: "Longer strings (like a bass) are the low ones. Shorter goes higher." },
          { id: "same", label: "It stays the same", correct: false, why: "Try the 🔊 Hear It button: the pitch changes as the length changes." },
        ],
        rng.next,
      ),
    },
    solve: {
      prompt: `The full string sings ${f} Hz. Pinch it to ${part} of its length. How fast does it vibrate now?`,
      equation: `${f} Hz × ${divisor} = [ ? ]`,
      unit: "Hz",
      exact,
      tolerancePct: 0.5,
      hint: divisor === 2 ? `Half the length means twice as fast: ${f} + ${f}.` : `A quarter of the length means 4 times as fast.`,
      input: { min: 50, max: 1500, step: 1, start: f },
    },
  };
}

function ratio(tier: Tier, level: 0 | 1 | 2, seed: number): Problem {
  const rng = makeRng(seed);
  const iv = intervalById(rng.pick(MIDDLE_INTERVALS[level]));
  const [n, d] = iv.ratio;
  const f = rng.pick(BASES.filter(b => b % d === 0));
  const exact = (f * n) / d;
  return {
    ...base(tier, level, seed),
    params: { variant: "ratio", baseHz: f, interval: iv.id, num: n, den: d },
    idea: {
      sentence: "Notes that sound good together have frequencies in simple whole-number ratios.",
      facts: [
        "Octave = 2:1. The top note vibrates 2 times for every 1 of the bottom.",
        "Perfect fifth = 3:2. Perfect fourth = 4:3. Major third = 5:4.",
        "Simple ratios line their waves up often, which sounds smooth.",
      ],
      preview: [{ kind: "tones", mode: "sequence-then-together", hz: [220, 330], seconds: 0.8, wave: "triangle" }],
    },
    think: {
      prompt: "Which ratio makes a perfect fifth?",
      choices: shuffle(
        [
          { id: "3:2", label: "3 : 2", correct: true, why: "The top note of a fifth vibrates 3 times for every 2 of the bottom." },
          { id: "2:1", label: "2 : 1", correct: false, why: "2:1 is the octave." },
          { id: "4:3", label: "4 : 3", correct: false, why: "4:3 is the perfect fourth." },
          { id: "5:4", label: "5 : 4", correct: false, why: "5:4 is the major third." },
        ],
        rng.next,
      ),
    },
    solve: {
      prompt: `${/^[aeiou]/i.test(iv.name) ? "An" : "A"} ${iv.name.toLowerCase()} is ${n}:${d}. Start at ${f} Hz. What's the top note's frequency?`,
      equation: `${f} × ${n}/${d} = [ ? ]`,
      unit: "Hz",
      exact,
      tolerancePct: 0.5,
      hint: `Divide first, then multiply: ${f} ÷ ${d} = ${f / d}, then × ${n}.`,
      input: { min: 50, max: 1500, step: 1, start: f },
    },
  };
}

function harmonicOrBeats(tier: Tier, level: 0 | 1 | 2, seed: number): Problem {
  const rng = makeRng(seed);
  const beats = level === 1 || (level === 2 && rng.next() < 0.5);
  if (!beats) {
    const f = rng.pick([50, 55, 60, 80, 100, 110]);
    const n = level === 0 ? rng.int(2, 5) : rng.int(5, 10);
    return {
      ...base(tier, level, seed),
      params: { variant: "harmonic", baseHz: f, n },
      idea: {
        sentence: "A string vibrates in many patterns at once: the harmonic series.",
        facts: [
          "Harmonic 1 (the fundamental) is the whole string swinging as one loop.",
          "Harmonic n has n loops and vibrates n times as fast: n × f.",
          "The mix of harmonics is why a guitar and a flute sound different.",
        ],
        preview: [{ kind: "tones", mode: "sequence", hz: [f * 2, f * 3, f * 4, f * 5], seconds: 0.5, wave: "sine" }],
      },
      think: {
        prompt: "The 2nd harmonic of a string vibrates at…",
        choices: shuffle(
          [
            { id: "double", label: "Twice the fundamental", correct: true, why: "Two loops, each half as long, so it vibrates twice as fast: 2 × f." },
            { id: "half", label: "Half the fundamental", correct: false, why: "Harmonics go up from the fundamental, never down." },
            { id: "plus2", label: "The fundamental + 2 Hz", correct: false, why: "Harmonics multiply the frequency; they don't add a fixed amount." },
          ],
          rng.next,
        ),
      },
      solve: {
        prompt: `The string's fundamental is ${f} Hz. What frequency is harmonic #${n} (${n} loops)?`,
        equation: `${n} × ${f} = [ ? ]`,
        unit: "Hz",
        exact: n * f,
        tolerancePct: 0.5,
        hint: `Each harmonic number multiplies the fundamental: harmonic ${n} = ${n} × ${f}.`,
        input: { min: 50, max: 1500, step: 1, start: f },
      },
    };
  }
  const f1 = rng.pick([220, 330, 440]);
  const delta = level === 2 ? rng.int(2, 9) : rng.int(1, 6);
  const f2 = f1 + delta;
  return {
    ...base(tier, level, seed),
    params: { variant: "beats", f1, f2 },
    idea: {
      sentence: "Two almost-matching notes make the sound wobble louder and softer: beats.",
      facts: [
        "When the waves line up they add (loud); half a cycle later they cancel (soft).",
        "The wobble rate equals the difference: |f₁ − f₂| beats per second.",
        "Tuners listen for beats to slow down and vanish when two strings match.",
      ],
      preview: [{ kind: "tones", mode: "together", hz: [440, 443], seconds: 3, wave: "sine" }],
    },
    think: {
      prompt: "Two tones are 3 Hz apart. Their loudness wobbles…",
      choices: shuffle(
        [
          { id: "3", label: "3 times per second", correct: true, why: "Beat rate = the difference in frequency = 3 per second." },
          { id: "0", label: "Not at all", correct: false, why: "Only identical frequencies give zero beats." },
          { id: "avg", label: "At the average of the two frequencies", correct: false, why: "The average is the pitch you hear; the wobble is the difference." },
        ],
        rng.next,
      ),
    },
    solve: {
      prompt: `One string plays ${f1} Hz, the other ${f2} Hz. How many beats per second do you hear?`,
      equation: `|${f2} − ${f1}| = [ ? ]`,
      unit: "beats/s",
      exact: delta,
      tolerancePct: 0,
      hint: "Subtract the smaller frequency from the bigger one.",
      input: { min: 0, max: 20, step: 1, start: 0 },
    },
  };
}

function centsGap(tier: Tier, level: 0 | 1 | 2, seed: number): Problem {
  const rng = makeRng(seed);
  const iv = intervalById(rng.pick(COLLEGE_INTERVALS[level]));
  const [n, d] = iv.ratio;
  const f = rng.pick([196, 220, 261.63]);
  const err = etErrorCents(iv);
  const exact = Math.round(Math.abs(err) * 100) / 100;
  return {
    ...base(tier, level, seed),
    params: { variant: "cents", baseHz: f, interval: iv.id, num: n, den: d, semitones: iv.semitones, sign: Math.sign(err) },
    idea: {
      sentence: "A piano's equal temperament slightly bends every pure ratio so all 12 keys work.",
      facts: [
        "Each half step multiplies frequency by 2^(1/12) ≈ 1.0595, which is 100 cents.",
        "Pure intervals use whole-number ratios: cents = 1200 · log₂(ratio).",
        "The gap between the two is what tuners call the tempering, measured in cents.",
      ],
      preview: [{ kind: "tones", mode: "together", hz: [220, 220 * Math.pow(2, 4 / 12)], seconds: 2, wave: "sawtooth" }, { kind: "tones", at: 2.3, mode: "together", hz: [220, 275], seconds: 2, wave: "sawtooth" }],
    },
    think: {
      prompt: "Why does equal temperament use the same 2^(1/12) step for every half step?",
      choices: shuffle(
        [
          { id: "keys", label: "So every key is equally in tune and you can change key freely", correct: true, why: "Pure ratios only fit one key. Equal steps spread the error evenly over all 12." },
          { id: "pure", label: "To make every fifth exactly 3:2", correct: false, why: "Twelve pure 3:2 fifths overshoot seven octaves (the Pythagorean comma), so they can't all be pure." },
          { id: "strings", label: "Because pianos have 12 strings per octave", correct: false, why: "It's the other way around: 12 equal steps came first, then keyboards were built for them." },
        ],
        rng.next,
      ),
    },
    solve: {
      prompt: `How many cents is the equal-tempered ${iv.name.toLowerCase()} (${iv.semitones} half steps) away from the pure ${n}:${d}?`,
      equation: `| 1200 · log₂(${n}/${d}) − ${iv.semitones * 100} | = [ ? ]`,
      unit: "cents",
      exact,
      tolerancePct: 3,
      hint: `1200 · log₂(${n}/${d}) = 1200 · ln(${n}/${d}) ÷ ln 2 ≈ ${justCents(iv).toFixed(1)}… now compare with ${iv.semitones * 100}.`,
      input: { min: 0, max: 30, step: 0.01, start: 0 },
    },
  };
}

export const singingString: Experiment = {
  id: EXPERIMENT_ID,
  skillId: SKILL_ID,
  title: "Singing String",
  emoji: "🎻",
  blurb: "Intervals are frequency ratios you can see and hear.",
  generate(tier, level, seed) {
    switch (tier) {
      case "elementary": return octave(tier, level, seed);
      case "middle": return ratio(tier, level, seed);
      case "high": return harmonicOrBeats(tier, level, seed);
      case "college": return centsGap(tier, level, seed);
    }
  },
  answerCue(problem, value): SoundCue[] {
    const p = problem.params;
    const v = Math.max(0, value);
    switch (p.variant) {
      case "octave":
      case "ratio":
        return [{ kind: "tones", mode: "sequence-then-together", hz: [Number(p.baseHz), Math.min(4000, Math.max(20, v))], seconds: 0.8, wave: "triangle" }];
      case "harmonic":
        return [{ kind: "tones", mode: "sequence", hz: [Number(p.baseHz), Math.min(4000, Math.max(20, v))], seconds: 0.9, wave: "sine" }];
      case "beats":
        return [
          { kind: "tones", mode: "together", hz: [Number(p.f1), Number(p.f2)], seconds: 4, wave: "sine" },
          ...(v > 0 ? [{ kind: "pulses" as const, seconds: 4, voices: [{ voice: "click" as const, periodS: 1 / v }] }] : []),
        ];
      default: {
        // Start from the equal-tempered interval and nudge it by the student's
        // cents toward pure. The right answer makes the beating disappear.
        const f = Number(p.baseHz);
        const etC = Number(p.semitones) * 100;
        const tuned = f * Math.pow(2, (etC + Number(p.sign) * v) / 1200);
        return [
          { kind: "tones", mode: "together", hz: [f, f * Math.pow(2, etC / 1200)], seconds: 2, wave: "sawtooth" },
          { kind: "tones", at: 2.3, mode: "together", hz: [f, tuned], seconds: 2.5, wave: "sawtooth" },
        ];
      }
    }
  },
};
