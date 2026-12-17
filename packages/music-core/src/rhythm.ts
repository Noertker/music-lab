/* rhythm.ts — rhythm as fractions of a whole note, polyrhythms, tempo math.
 * Pure functions, no platform deps. */

export type Fraction = { n: number; d: number };

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const lcm = (a: number, b: number) => Math.abs(a * b) / gcd(a, b);

export const frac = (n: number, d: number): Fraction => {
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
};
export const addFrac = (a: Fraction, b: Fraction) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const subFrac = (a: Fraction, b: Fraction) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const divFrac = (a: Fraction, b: Fraction) => frac(a.n * b.d, a.d * b.n);
export const fracValue = (f: Fraction) => f.n / f.d;
export const fracLabel = (f: Fraction) => (f.d === 1 ? `${f.n}` : `${f.n}/${f.d}`);

export type NoteValue = { id: string; name: string; value: Fraction };

/** Note lengths as fractions of a whole note (one 4/4 bar). */
export const NOTE_VALUES: NoteValue[] = [
  { id: "whole", name: "whole note", value: frac(1, 1) },
  { id: "half", name: "half note", value: frac(1, 2) },
  { id: "quarter", name: "quarter note", value: frac(1, 4) },
  { id: "eighth", name: "eighth note", value: frac(1, 8) },
  { id: "sixteenth", name: "sixteenth note", value: frac(1, 16) },
];
export const noteValueById = (id: string) => NOTE_VALUES.find(v => v.id === id) ?? NOTE_VALUES[2];

/** Milliseconds per beat at a tempo (the beat is a quarter note by default). */
export const beatMs = (bpm: number) => 60000 / bpm;

/** Milliseconds a note lasts, given its length as a fraction of a whole note. */
export const noteMs = (bpm: number, wholeNoteFraction: number, beatUnit = 1 / 4) =>
  beatMs(bpm) * (wholeNoteFraction / beatUnit);

/** Where two pulses of a and b evenly spaced hits per cycle land. */
export function polyrhythm(a: number, b: number) {
  const cycle = lcm(a, b);
  const hitsA = Array.from({ length: cycle }, (_, i) => i % (cycle / a) === 0);
  const hitsB = Array.from({ length: cycle }, (_, i) => i % (cycle / b) === 0);
  return { cycle, hitsA, hitsB };
}

/** Jam-Bot style step grid (1 = hit) from a list of note lengths placed end to end. */
export function stepsFromNotes(notes: Fraction[], stepsPerBar = 16): number[] {
  const steps = new Array(stepsPerBar).fill(0);
  let pos = 0;
  for (const n of notes) {
    const idx = Math.round(pos * stepsPerBar);
    if (idx < stepsPerBar) steps[idx] = 1;
    pos += fracValue(n);
  }
  return steps;
}
