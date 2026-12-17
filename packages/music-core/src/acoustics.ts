/* acoustics.ts — the physics side of pitch: frequencies, ratios, cents, beats.
 * Pure functions, no platform deps (runs in web, React Native/Expo, Node). */

export const A4_HZ = 440;

/** MIDI note number -> frequency in Hz (12-tone equal temperament). */
export const midiToFreq = (midi: number, a4 = A4_HZ) => a4 * Math.pow(2, (midi - 69) / 12);

/** Frequency in Hz -> fractional MIDI note number. */
export const freqToMidi = (hz: number, a4 = A4_HZ) => 69 + 12 * Math.log2(hz / a4);

/** Frequency ratio of n equal-tempered half steps: 2^(n/12). */
export const etRatio = (semitones: number) => Math.pow(2, semitones / 12);

/** Size of a frequency ratio in cents (1200 cents = 1 octave). */
export const cents = (ratio: number) => 1200 * Math.log2(ratio);

/** Beat frequency heard when two close tones sound together. */
export const beatFrequency = (f1: number, f2: number) => Math.abs(f1 - f2);

/** nth harmonic (n = 1 is the fundamental). */
export const harmonic = (fundamental: number, n: number) => fundamental * n;

/** An ideal string's pitch is inversely proportional to its vibrating length. */
export const stringFrequency = (fullStringHz: number, lengthFraction: number) => fullStringHz / lengthFraction;

/** (3/2)^12 / 2^7 — twelve pure fifths overshoot seven octaves by this ratio. */
export const PYTHAGOREAN_COMMA = Math.pow(1.5, 12) / Math.pow(2, 7);

export type Interval = {
  id: string;
  name: string;
  /** Just-intonation ratio [numerator, denominator]. */
  ratio: [number, number];
  /** Size in equal-tempered half steps. */
  semitones: number;
};

export const INTERVALS: Interval[] = [
  { id: "octave", name: "Octave", ratio: [2, 1], semitones: 12 },
  { id: "fifth", name: "Perfect fifth", ratio: [3, 2], semitones: 7 },
  { id: "fourth", name: "Perfect fourth", ratio: [4, 3], semitones: 5 },
  { id: "major-third", name: "Major third", ratio: [5, 4], semitones: 4 },
  { id: "minor-third", name: "Minor third", ratio: [6, 5], semitones: 3 },
  { id: "major-sixth", name: "Major sixth", ratio: [5, 3], semitones: 9 },
];

export const intervalById = (id: string) => INTERVALS.find(i => i.id === id) ?? INTERVALS[0];

/** Cents of the just (whole-number) version of an interval. */
export const justCents = (iv: Interval) => cents(iv.ratio[0] / iv.ratio[1]);

/** How far equal temperament misses the pure ratio, in cents (signed: just − ET). */
export const etErrorCents = (iv: Interval) => justCents(iv) - iv.semitones * 100;
