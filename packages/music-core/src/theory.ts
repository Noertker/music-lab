/* musicEngine.ts — framework-agnostic music theory + fingering engine.
 * Pure functions, no UI, no deps. Same file runs in web, React Native, Node.
 * Progressions are scale DEGREES, so changing key transposes everything. */

export type Note = { midi: number; pc: number; octave: number; name: string; finger?: number; anchor?: boolean };
export type GString = { string: number; muted?: boolean; open?: boolean; fret?: number; finger?: number; pc?: number; name?: string; midi?: number };
export type Quality = "maj" | "min" | "dim";

const SHARP = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const FLAT  = ["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"];

export const KEYS = [
  { name: "C",  pc: 0,  flats: false }, { name: "G",  pc: 7,  flats: false },
  { name: "D",  pc: 2,  flats: false }, { name: "A",  pc: 9,  flats: false },
  { name: "E",  pc: 4,  flats: false }, { name: "B",  pc: 11, flats: false },
  { name: "F#", pc: 6,  flats: false }, { name: "Db", pc: 1,  flats: true  },
  { name: "Ab", pc: 8,  flats: true  }, { name: "Eb", pc: 3,  flats: true  },
  { name: "Bb", pc: 10, flats: true  }, { name: "F",  pc: 5,  flats: true  },
];

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const DEGREE_QUALITY: Quality[] = ["maj","min","min","maj","maj","min","dim"];
export const ROMAN = ["I","ii","iii","IV","V","vi","vii\u00b0"];

export const mod = (n: number, m: number) => ((n % m) + m) % m;
export const noteName = (pc: number, flats: boolean) => (flats ? FLAT : SHARP)[mod(pc, 12)];
export const keyByName = (n: string) => KEYS.find(k => k.name === n) || KEYS[0];
export const midiToNote = (midi: number, flats: boolean): Note => ({ midi, pc: mod(midi, 12), octave: Math.floor(midi / 12) - 1, name: noteName(mod(midi, 12), flats) });

function chordTones(keyPc: number, degree: number) {
  const rootPc = mod(keyPc + MAJOR_STEPS[degree - 1], 12);
  const quality = DEGREE_QUALITY[degree - 1];
  return { rootPc, thirdPc: mod(rootPc + (quality === "maj" ? 4 : 3), 12), fifthPc: mod(rootPc + (quality === "dim" ? 6 : 7), 12), quality };
}
const symbolOf = (r: string, q: Quality) => r + (q === "min" ? "m" : q === "dim" ? "\u00b0" : "");

export function diatonicChord(keyName: string, degree: number) {
  const k = keyByName(keyName);
  const { rootPc, thirdPc, fifthPc, quality } = chordTones(k.pc, degree);
  const rootName = noteName(rootPc, k.flats);
  return { degree, roman: ROMAN[degree - 1], quality, rootPc, rootName, symbol: symbolOf(rootName, quality), noteNames: [rootPc, thirdPc, fifthPc].map(p => noteName(p, k.flats)) };
}

const nearestMidi  = (pc: number, t: number) => pc + 12 * Math.round((t - pc) / 12);
const highestBelow = (pc: number, r: number) => pc + 12 * Math.floor((r - 1 - pc) / 12);
const lowestAbove  = (pc: number, r: number) => pc + 12 * Math.ceil((r + 1 - pc) / 12);

export function pianoOnePosition(keyName: string, degree: number): Note[] {
  const k = keyByName(keyName);
  const { rootPc, thirdPc, fifthPc } = chordTones(k.pc, degree);
  let lo: number, mi: number, hi: number;
  if (degree <= 2)      { lo = fifthPc; mi = rootPc;  hi = thirdPc; }
  else if (degree <= 4) { lo = thirdPc; mi = fifthPc; hi = rootPc;  }
  else                  { lo = rootPc;  mi = thirdPc; hi = fifthPc; }
  const m = nearestMidi(mi, nearestMidi(k.pc, 69));
  return [
    { ...midiToNote(highestBelow(lo, m), k.flats), finger: 1 },
    { ...midiToNote(m, k.flats), finger: 3, anchor: true },
    { ...midiToNote(lowestAbove(hi, m), k.flats), finger: 5 },
  ];
}

const GUITAR_OPEN = [40, 45, 50, 55, 59, 64];
const SHAPES: Record<string, { rel: (number | "x")[]; fin: (number | "x")[] }> = {
  maj_E: { rel: [0, 2, 2, 1, 0, 0], fin: [1, 3, 4, 2, 1, 1] },
  maj_A: { rel: ["x", 0, 2, 2, 2, 0], fin: ["x", 1, 2, 3, 4, 1] },
  min_E: { rel: [0, 2, 2, 0, 0, 0], fin: [1, 3, 4, 1, 1, 1] },
  min_A: { rel: ["x", 0, 2, 2, 1, 0], fin: ["x", 1, 3, 4, 2, 1] },
  dim_A: { rel: ["x", 0, 1, 2, 1, "x"], fin: ["x", 1, 2, 4, 3, "x"] },
};
const fretOnString = (pc: number, s: number) => mod(pc - GUITAR_OPEN[s], 12);

function buildShape(sh: { rel: (number | "x")[]; fin: (number | "x")[] }, base: number, flats: boolean): GString[] {
  return sh.rel.map((off, s) => off === "x"
    ? { string: s, muted: true }
    : { string: s, fret: base + off, finger: sh.fin[s] as number, open: base + off === 0, ...midiToNote(GUITAR_OPEN[s] + base + off, flats) });
}

export function guitarVoicing(keyName: string, degree: number) {
  const k = keyByName(keyName);
  const { rootPc, quality } = chordTones(k.pc, degree);
  let c: { sh: any; base: number }[];
  if (quality === "maj") c = [{ sh: SHAPES.maj_E, base: fretOnString(rootPc, 0) }, { sh: SHAPES.maj_A, base: fretOnString(rootPc, 1) }];
  else if (quality === "min") c = [{ sh: SHAPES.min_E, base: fretOnString(rootPc, 0) }, { sh: SHAPES.min_A, base: fretOnString(rootPc, 1) }];
  else c = [{ sh: SHAPES.dim_A, base: fretOnString(rootPc, 1) }];
  c.sort((a, b) => a.base - b.base);
  return { rootPc, strings: buildShape(c[0].sh, c[0].base, k.flats) };
}

const BASS_OPEN = [28, 33, 38, 43];
export function bassRoot(keyName: string, degree: number) {
  const k = keyByName(keyName);
  const { rootPc } = chordTones(k.pc, degree);
  const c = [0, 1].map(s => ({ string: s, fret: mod(rootPc - BASS_OPEN[s], 12) })).sort((a, b) => a.fret - b.fret)[0];
  return { ...c, ...midiToNote(BASS_OPEN[c.string] + c.fret, k.flats) };
}

export const pentatonicPcs = (keyName: string) => [0, 2, 4, 7, 9].map(s => mod(keyByName(keyName).pc + s, 12));

export const MAJOR_SCALE = [
  { degree: 1, semitone: 0,  pent: true  }, { degree: 2, semitone: 2,  pent: true  },
  { degree: 3, semitone: 4,  pent: true  }, { degree: 4, semitone: 5,  pent: false },
  { degree: 5, semitone: 7,  pent: true  }, { degree: 6, semitone: 9,  pent: true  },
  { degree: 7, semitone: 11, pent: false },
];
export const TUNINGS: Record<string, { name: string; strings: number[] }> = {
  standard: { name: "Standard", strings: [40, 45, 50, 55, 59, 64] },
  openG:    { name: "Open G",   strings: [38, 43, 50, 55, 59, 62] },
  dropD:    { name: "Drop D",   strings: [38, 45, 50, 55, 59, 64] },
  openE:    { name: "Open E",   strings: [40, 47, 52, 56, 59, 64] },
};
export function fretboardScale(rootPc: number, tuningStrings: number[], maxFret: number, major: boolean) {
  const byInterval = new Map(MAJOR_SCALE.map(d => [d.semitone, d]));
  const out: { stringIdx: number; fret: number; midi: number; degree: number; pent: boolean }[] = [];
  tuningStrings.forEach((open, stringIdx) => {
    for (let fret = 0; fret <= maxFret; fret++) {
      const d = byInterval.get(mod((open + fret) - rootPc, 12));
      if (!d) continue;
      if (!major && !d.pent) continue;
      out.push({ stringIdx, fret, midi: open + fret, degree: d.degree, pent: d.pent });
    }
  });
  return out;
}

export type Song = {
  title: string; key: string; bpm: number; beatsPerBar: number;
  parts: Record<string, { name: string; chords: { deg: number; bars: number }[] }>;
  arrangement: { part: string; repeat: number }[];
};
export function flattenSong(song: Song) {
  const bars: { partName: string; deg: number; segIndex: number }[] = [];
  song.arrangement.forEach((seg, segIndex) => {
    const part = song.parts[seg.part];
    for (let r = 0; r < seg.repeat; r++)
      part.chords.forEach(ch => { for (let b = 0; b < ch.bars; b++) bars.push({ partName: part.name, deg: ch.deg, segIndex }); });
  });
  return bars;
}
