/* beatWheel.ts — Experiment "Beat Wheel": rhythm as fractions of a circle.
 * Grew out of Jam-Bot's 16-step kick/snare sequencer. */

import type { Experiment, Problem, SoundCue } from "./types.ts";
import type { Tier } from "../progress/contract.ts";
import { makeRng } from "../random.ts";
import { shuffle } from "./grade.ts";
import { frac, fracLabel, fracValue, lcm, noteMs, noteValueById, subFrac, type Fraction } from "../rhythm.ts";

const EXPERIMENT_ID = "music.beat-wheel";
const SKILL_ID = "music.rhythm-fractions";
const STEPS = 16; // one 4/4 bar in 16th-note steps
const BPM = 96;

/** Note lengths for the tempo (college) tier, as fractions of a whole note. */
export const TEMPO_NOTES: Record<string, { name: string; value: number; label: string }> = {
  half: { name: "half note", value: 1 / 2, label: "1/2" },
  quarter: { name: "quarter note", value: 1 / 4, label: "1/4" },
  eighth: { name: "eighth note", value: 1 / 8, label: "1/8" },
  sixteenth: { name: "sixteenth note", value: 1 / 16, label: "1/16" },
  "dotted-quarter": { name: "dotted quarter note", value: 3 / 8, label: "3/8" },
  "dotted-eighth": { name: "dotted eighth note", value: 3 / 16, label: "3/16" },
  "triplet-quarter": { name: "triplet quarter note", value: 1 / 6, label: "1/6" },
  "triplet-eighth": { name: "triplet eighth note", value: 1 / 12, label: "1/12" },
};
const TEMPO_BY_LEVEL = [
  ["quarter", "eighth", "half"],
  ["dotted-eighth", "sixteenth", "dotted-quarter"],
  ["triplet-eighth", "triplet-quarter", "dotted-eighth"],
];

const FILL_PAIRS: [string, string][][] = [
  [["half", "quarter"], ["whole", "half"], ["quarter", "eighth"]],
  [["half", "eighth"], ["whole", "quarter"], ["quarter", "sixteenth"]],
  [["whole", "eighth"], ["half", "sixteenth"], ["whole", "sixteenth"]],
];

const POLY_PAIRS: [number, number][][] = [
  [[2, 3], [3, 4], [2, 4]],
  [[3, 5], [4, 6], [2, 5]],
  [[5, 6], [4, 7], [6, 8], [3, 8]],
];

function base(tier: Tier, level: 0 | 1 | 2, seed: number) {
  return { experimentId: EXPERIMENT_ID, skillId: SKILL_ID, tier, level, seed };
}

function fill(tier: Tier, level: 0 | 1 | 2, seed: number): Problem {
  const rng = makeRng(seed);
  const [bigId, smallId] = rng.pick(FILL_PAIRS[level]);
  const big = noteValueById(bigId);
  const small = noteValueById(smallId);
  const count = fracValue(big.value) / fracValue(small.value);
  const bigSteps = fracValue(big.value) * STEPS;
  const smallSteps = fracValue(small.value) * STEPS;
  const smallHits = Array.from({ length: count }, (_, i) => i * smallSteps);
  return {
    ...base(tier, level, seed),
    params: { variant: "fill", big: bigId, small: smallId, bigFrac: fracValue(big.value), smallFrac: fracValue(small.value) },
    idea: {
      sentence: "Music cuts time into fractions, just like slicing a pizza.",
      facts: [
        "A whole note fills the whole wheel: one full bar of 4 beats.",
        "A half note fills half the wheel. A quarter note fills a quarter.",
        "Shorter notes = smaller slices = more of them fit.",
      ],
      preview: [{ kind: "rhythm", bpm: BPM, steps: STEPS, bars: 2, voices: [{ voice: "kick", hits: [0] }, { voice: "click", hits: smallHits.filter(h => h < bigSteps) }] }],
    },
    think: {
      prompt: `Which note lasts longer: a ${big.name} or a ${small.name}?`,
      choices: shuffle(
        [
          { id: "big", label: `The ${big.name} (${fracLabel(big.value)})`, correct: true, why: `${fracLabel(big.value)} is a bigger slice of the wheel than ${fracLabel(small.value)}, so it lasts longer.` },
          { id: "small", label: `The ${small.name} (${fracLabel(small.value)})`, correct: false, why: `A bigger number on the bottom means a smaller slice. ${fracLabel(small.value)} is shorter.` },
          { id: "same", label: "They last the same time", correct: false, why: "Different fractions of the wheel take different amounts of time." },
        ],
        rng.next,
      ),
    },
    solve: {
      prompt: `How many ${small.name}s fit inside one ${big.name}?`,
      equation: `${fracLabel(big.value)} ÷ ${fracLabel(small.value)} = [ ? ]`,
      exact: count,
      tolerancePct: 0,
      hint: `The ${big.name} is the bright part of the wheel. Count how many ${fracLabel(small.value)} slices it takes to cover it exactly.`,
      input: { min: 1, max: 16, step: 1, start: 1 },
    },
  };
}

function finishBar(tier: Tier, level: 0 | 1 | 2, seed: number): Problem {
  const rng = makeRng(seed);
  const unitId = ["quarter", "eighth", "sixteenth"][level];
  const unit = noteValueById(unitId);
  const pool = level === 0 ? ["half", "quarter"] : level === 1 ? ["half", "quarter", "eighth"] : ["quarter", "eighth", "sixteenth", "half"];
  const given: string[] = [];
  let used: Fraction = frac(0, 1);
  const want = rng.int(2, 3);
  for (let tries = 0; given.length < want && tries < 20; tries++) {
    const id = rng.pick(pool);
    const v = noteValueById(id).value;
    const next = frac(used.n * v.d + v.n * used.d, used.d * v.d);
    if (fracValue(next) <= 1 - fracValue(unit.value) + 1e-9) {
      given.push(id);
      used = next;
    }
  }
  const remaining = subFrac(frac(1, 1), used);
  const count = Math.round(fracValue(remaining) / fracValue(unit.value));
  const terms = given.map(id => fracLabel(noteValueById(id).value)).join(" + ");
  const perBar = Math.round(1 / fracValue(unit.value));
  return {
    ...base(tier, level, seed),
    params: { variant: "finish-bar", given: given.join(","), unit: unitId, unitFrac: fracValue(unit.value), usedFrac: fracValue(used) },
    idea: {
      sentence: "In 4/4 time, every bar adds up to exactly one whole note.",
      facts: [
        "4/4 means 4 beats per bar, and each beat is a quarter note.",
        "Notes in a bar are fractions that must add up to 1.",
        "If a bar comes up short, you fill the gap with more notes or rests.",
      ],
      preview: [{ kind: "rhythm", bpm: BPM, steps: STEPS, bars: 2, voices: [{ voice: "kick", hits: [0, 4, 8, 12] }] }],
    },
    think: {
      prompt: `How many ${unit.name}s fill one whole 4/4 bar?`,
      choices: shuffle(
        [
          { id: "right", label: `${perBar}`, correct: true, why: `Each ${unit.name} is ${fracLabel(unit.value)} of the bar, so it takes ${perBar} of them to make 1.` },
          { id: "half", label: `${perBar / 2}`, correct: false, why: `That only fills half the bar: ${perBar / 2} × ${fracLabel(unit.value)} = 1/2.` },
          { id: "double", label: `${perBar * 2}`, correct: false, why: `That's two bars' worth: ${perBar * 2} × ${fracLabel(unit.value)} = 2.` },
        ],
        rng.next,
      ),
    },
    solve: {
      prompt: `This bar already has ${terms}. How many ${unit.name}s finish it?`,
      equation: `${terms} + [ ? ] × ${fracLabel(unit.value)} = 1`,
      exact: count,
      tolerancePct: 0,
      hint: `First add what's there: ${terms} = ${fracLabel(used)}. The bar needs ${fracLabel(remaining)} more. How many ${fracLabel(unit.value)}s make ${fracLabel(remaining)}?`,
      input: { min: 0, max: 16, step: 1, start: 0 },
    },
  };
}

function poly(tier: Tier, level: 0 | 1 | 2, seed: number): Problem {
  const rng = makeRng(seed);
  const [a, b] = rng.pick(POLY_PAIRS[level]);
  const cycle = lcm(a, b);
  return {
    ...base(tier, level, seed),
    params: { variant: "poly", a, b },
    idea: {
      sentence: "A polyrhythm is two beat patterns with different counts, played at the same time.",
      facts: [
        "One drummer hits every few steps, another hits every few different steps.",
        "They line up again on a step that both counts divide into evenly.",
        "That step is the least common multiple (LCM) of the two counts.",
      ],
      preview: [{ kind: "rhythm", bpm: 120, steps: 12, bars: 2, voices: [{ voice: "kick", hits: [0, 4, 8] }, { voice: "snare", hits: [0, 3, 6, 9] }] }],
    },
    think: {
      prompt: "Two drummers start together. One hits every 2 steps, the other every 3. When do they next hit together?",
      choices: shuffle(
        [
          { id: "lcm", label: "Step 6: the least common multiple", correct: true, why: "6 is the first step both 2 and 3 divide into evenly." },
          { id: "sum", label: "Step 5: 2 + 3", correct: false, why: "Adding doesn't work. At step 5, 2 doesn't divide evenly." },
          { id: "gcd", label: "Step 1: the greatest common factor", correct: false, why: "The GCF of 2 and 3 is 1, but neither drummer hits at step 1." },
        ],
        rng.next,
      ),
    },
    solve: {
      prompt: `Drummer A hits every ${a} steps. Drummer B hits every ${b} steps. Both hit on step 0. On what step do they hit together again?`,
      equation: `LCM(${a}, ${b}) = [ ? ]`,
      unit: "steps",
      exact: cycle,
      tolerancePct: 0,
      hint: `List A's hits: ${a}, ${2 * a}, ${3 * a}, … and B's: ${b}, ${2 * b}, ${3 * b}, … The first number on both lists is the answer.`,
      input: { min: 1, max: 64, step: 1, start: Math.max(a, b) },
    },
  };
}

function tempo(tier: Tier, level: 0 | 1 | 2, seed: number): Problem {
  const rng = makeRng(seed);
  const bpm = 72 + 4 * rng.int(0, 18);
  const noteId = rng.pick(TEMPO_BY_LEVEL[level]);
  const note = TEMPO_NOTES[noteId];
  const ms = noteMs(bpm, note.value);
  return {
    ...base(tier, level, seed),
    params: { variant: "tempo", bpm, note: noteId, noteFrac: note.value },
    idea: {
      sentence: "Tempo turns fractions of a whole note into real time.",
      facts: [
        "BPM is beats per minute, so one beat lasts 60,000 ÷ BPM milliseconds.",
        "In 4/4 the beat is a quarter note (1/4 of a whole note).",
        "Any note's length = beat length × (note fraction ÷ 1/4).",
      ],
      preview: [{ kind: "pulses", seconds: 3, voices: [{ voice: "click", periodS: 60 / bpm }] }],
    },
    think: {
      prompt: `If the tempo doubles, what happens to a ${note.name}'s length in milliseconds?`,
      choices: shuffle(
        [
          { id: "half", label: "It's cut in half", correct: true, why: "Twice as many beats per minute means each beat (and every note) takes half as long." },
          { id: "double", label: "It doubles", correct: false, why: "Faster tempo means shorter notes, not longer." },
          { id: "same", label: "It stays the same", correct: false, why: "Note length in ms depends on tempo: 60,000 ÷ BPM changes." },
        ],
        rng.next,
      ),
    },
    solve: {
      prompt: `At ${bpm} BPM (quarter note = 1 beat), how many milliseconds does a ${note.name} last?`,
      equation: `(60000 ÷ ${bpm}) × (${note.label} ÷ 1/4) = [ ? ]`,
      unit: "ms",
      exact: Math.round(ms * 100) / 100,
      tolerancePct: 2,
      hint: `One beat is 60000 ÷ ${bpm} ≈ ${(60000 / bpm).toFixed(1)} ms. A ${note.name} is ${note.label} ÷ 1/4 = ${(note.value * 4).toFixed(3).replace(/\.?0+$/, "")} beats.`,
      input: { min: 10, max: 3000, step: 1, start: Math.round(60000 / bpm) },
    },
  };
}

export const beatWheel: Experiment = {
  id: EXPERIMENT_ID,
  skillId: SKILL_ID,
  title: "Beat Wheel",
  emoji: "🥁",
  blurb: "Rhythm is fractions of a spinning wheel.",
  generate(tier, level, seed) {
    switch (tier) {
      case "elementary": return fill(tier, level, seed);
      case "middle": return finishBar(tier, level, seed);
      case "high": return poly(tier, level, seed);
      case "college": return tempo(tier, level, seed);
    }
  },
  answerCue(problem, value): SoundCue[] {
    const p = problem.params;
    const v = Math.max(0, Math.round(value));
    switch (p.variant) {
      case "fill": {
        const smallSteps = Number(p.smallFrac) * STEPS;
        const hits = Array.from({ length: v }, (_, i) => i * smallSteps).filter(h => h < STEPS);
        return [{ kind: "rhythm", bpm: BPM, steps: STEPS, bars: 2, voices: [{ voice: "kick", hits: [0] }, { voice: "click", hits }] }];
      }
      case "finish-bar": {
        const given = String(p.given).split(",").filter(Boolean);
        const kicks: number[] = [];
        let pos = 0;
        for (const id of given) {
          kicks.push(Math.round(pos * STEPS));
          pos += fracValue(noteValueById(id).value);
        }
        const unitSteps = Number(p.unitFrac) * STEPS;
        const snares = Array.from({ length: v }, (_, i) => Math.round(pos * STEPS + i * unitSteps)).filter(h => h < STEPS);
        return [{ kind: "rhythm", bpm: BPM, steps: STEPS, bars: 2, voices: [{ voice: "kick", hits: kicks }, { voice: "snare", hits: snares }] }];
      }
      case "poly": {
        const a = Number(p.a), b = Number(p.b);
        const steps = Math.min(64, Math.max(2, v));
        const range = Array.from({ length: steps }, (_, i) => i);
        return [{
          kind: "rhythm", bpm: 120, steps, bars: 2,
          voices: [
            { voice: "kick", hits: range.filter(i => i % a === 0) },
            { voice: "snare", hits: range.filter(i => i % b === 0) },
            { voice: "accent", hits: [0] },
          ],
        }];
      }
      default: {
        const bpm = Number(p.bpm);
        const periodS = Math.min(3, Math.max(0.03, value / 1000));
        return [{ kind: "pulses", seconds: 4, voices: [{ voice: "click", periodS: 60 / bpm }, { voice: "tone", periodS, hz: 660 }] }];
      }
    }
  },
};
