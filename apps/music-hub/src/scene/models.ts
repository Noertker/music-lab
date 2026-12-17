/* models.ts — turn a problem's params + the student's current answer into what
 * the 3D scene draws. Pure functions: the legend in the HTML overlay uses the
 * same model, so what you see on screen and what the legend says always agree. */

import { noteValueById, fracValue, fracLabel, type Voice } from "@music-lab/core";

export const COLORS = {
  gold: "#fbbf24",
  orange: "#fb923c",
  pink: "#f472b6",
  teal: "#2dd4bf",
  cyan: "#22d3ee",
  red: "#f43f5e",
  slate: "#475569",
  ghost: "#1e293b",
  white: "#f8fafc",
  green: "#4ade80",
  blue: "#60a5fa",
};

export type LegendItem = { color: string; label: string };

// ---------------------------------------------------------------------------
// Beat Wheel
// ---------------------------------------------------------------------------
export type Seg = { start: number; end: number; color: string };
export type Tick = { at: number; color: string; voice?: Voice };
export type Ring = { radius: number; segs: Seg[]; ticks: Tick[] };
export type WheelModel = { rings: Ring[]; loopSeconds: number; legend: LegendItem[] };

const STEP96 = 60 / 96 / 4;

export function wheelModel(params: Record<string, number | string | boolean>, value: number): WheelModel {
  const v = Math.max(0, Math.round(value));
  switch (params.variant) {
    case "fill": {
      const big = Number(params.bigFrac);
      const small = Number(params.smallFrac);
      const bigName = noteValueById(String(params.big));
      const smallName = noteValueById(String(params.small));
      const segs: Seg[] = [];
      const ticks: Tick[] = [];
      for (let i = 0; i < v && i * small < 1; i++) {
        const start = i * small;
        const end = Math.min(1, start + small);
        segs.push({ start, end, color: end > big + 1e-9 ? COLORS.red : i % 2 ? COLORS.cyan : COLORS.teal });
        ticks.push({ at: start, color: COLORS.white, voice: "click" });
      }
      return {
        loopSeconds: 16 * STEP96,
        rings: [
          { radius: 3, segs: [{ start: 0, end: big, color: COLORS.gold }, ...(big < 1 ? [{ start: big, end: 1, color: COLORS.ghost }] : [])], ticks: [{ at: 0, color: COLORS.gold, voice: "kick" }] },
          { radius: 2.3, segs, ticks },
        ],
        legend: [
          { color: COLORS.gold, label: `one ${bigName.name} (${fracLabel(bigName.value)})` },
          { color: COLORS.teal, label: `your ${smallName.name}s (${fracLabel(smallName.value)} each)` },
          { color: COLORS.red, label: `spills past the ${bigName.name}` },
        ],
      };
    }
    case "finish-bar": {
      const given = String(params.given).split(",").filter(Boolean);
      const unit = Number(params.unitFrac);
      const palette = [COLORS.gold, COLORS.orange, COLORS.pink];
      const outer: Seg[] = [];
      const ticks: Tick[] = [];
      const spill: Seg[] = [];
      let pos = 0;
      given.forEach((id, i) => {
        const len = fracValue(noteValueById(id).value);
        outer.push({ start: pos, end: pos + len, color: palette[i % palette.length] });
        ticks.push({ at: pos, color: COLORS.gold, voice: "kick" });
        pos += len;
      });
      for (let i = 0; i < v; i++) {
        const start = pos + i * unit;
        const end = start + unit;
        if (end <= 1 + 1e-9) {
          outer.push({ start, end, color: i % 2 ? COLORS.cyan : COLORS.teal });
          ticks.push({ at: start, color: COLORS.teal, voice: "snare" });
        } else if (start < 2) {
          spill.push({ start: Math.max(0, start - 1), end: Math.min(1, end - 1), color: COLORS.red });
        }
      }
      const filled = Math.min(1, pos + v * unit);
      if (filled < 1 - 1e-9) outer.push({ start: filled, end: 1, color: COLORS.ghost });
      return {
        loopSeconds: 16 * STEP96,
        rings: [{ radius: 3, segs: outer, ticks }, ...(spill.length ? [{ radius: 2.3, segs: spill, ticks: [] }] : [])],
        legend: [
          { color: COLORS.gold, label: "notes already in the bar" },
          { color: COLORS.teal, label: `your ${noteValueById(String(params.unit)).name}s` },
          { color: COLORS.ghost, label: "empty: bar not full yet" },
          { color: COLORS.red, label: "overflow: too many for one bar" },
        ],
      };
    }
    case "poly": {
      const a = Number(params.a), b = Number(params.b);
      const len = Math.min(64, Math.max(1, v));
      const ring = (every: number, c1: string, c2: string, voice: Voice, radius: number): Ring => {
        const hits = Array.from({ length: len }, (_, i) => i).filter(i => i % every === 0);
        return {
          radius,
          ticks: hits.map(i => ({ at: i / len, color: COLORS.white, voice })),
          segs: hits.map((h, i) => ({ start: h / len, end: (hits[i + 1] ?? len) / len, color: i % 2 ? c2 : c1 })),
        };
      };
      return {
        loopSeconds: len * (60 / 120 / 4),
        rings: [ring(a, COLORS.orange, COLORS.gold, "kick", 3), ring(b, COLORS.teal, COLORS.cyan, "snare", 2.3)],
        legend: [
          { color: COLORS.orange, label: `Drummer A: every ${a} steps` },
          { color: COLORS.teal, label: `Drummer B: every ${b} steps` },
          { color: COLORS.white, label: `wheel = your ${len}-step cycle; every slice should be the same size` },
        ],
      };
    }
    default: {
      const bpm = Number(params.bpm);
      const barS = (4 * 60) / bpm;
      const noteFrac = Math.max(0.005, value / 1000 / barS);
      const segs: Seg[] = [];
      for (let i = 0; i * noteFrac < 1 && i < 200; i++) {
        const start = i * noteFrac;
        const end = start + noteFrac;
        segs.push({ start, end: Math.min(1, end), color: end > 1 + 1e-6 ? COLORS.red : i % 2 ? COLORS.cyan : COLORS.teal });
      }
      return {
        loopSeconds: barS,
        rings: [
          { radius: 3, segs: [0, 1, 2, 3].map(i => ({ start: i / 4, end: (i + 1) / 4, color: i % 2 ? COLORS.slate : COLORS.gold })), ticks: [0, 1, 2, 3].map(i => ({ at: i / 4, color: COLORS.white, voice: "click" as Voice })) },
          { radius: 2.3, segs, ticks: segs.map(s => ({ at: s.start, color: COLORS.white, voice: "tone" as Voice })) },
        ],
        legend: [
          { color: COLORS.gold, label: `4 beats at ${bpm} BPM = one bar` },
          { color: COLORS.teal, label: `notes ${Math.round(value)} ms long` },
          { color: COLORS.red, label: "last note doesn't fit the bar" },
        ],
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Singing String
// ---------------------------------------------------------------------------
export type StringSpec = { hz: number; len: number; mode: number; color: string; label: string; ghost?: boolean };
export type Pulse = { rateHz: number; color: string; label: string; kind: "beat-envelope" | "blink" };
export type Ruler = { min: number; max: number; markers: { value: number; color: string; label: string }[] };
export type StringModel = { strings: StringSpec[]; pulses: Pulse[]; ruler?: Ruler; legend: LegendItem[] };

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function stringModel(params: Record<string, number | string | boolean>, value: number): StringModel {
  const v = Math.max(1, value);
  switch (params.variant) {
    case "octave":
    case "ratio": {
      const f = Number(params.baseHz);
      const strings: StringSpec[] = [
        { hz: f, len: 1, mode: 1, color: COLORS.slate, label: `${f} Hz: the full string` },
        { hz: v, len: clamp(f / v, 0.08, 1.3), mode: 1, color: COLORS.gold, label: `your note: ${Math.round(value)} Hz` },
      ];
      return { strings, pulses: [], legend: strings.map(s => ({ color: s.color, label: s.label })) };
    }
    case "harmonic": {
      const f = Number(params.baseHz);
      const k = clamp(value / f, 0.25, 12);
      return {
        strings: [
          { hz: f, len: 1, mode: 1, color: COLORS.slate, label: `fundamental ${f} Hz (1 loop)`, ghost: true },
          { hz: value, len: 1, mode: k, color: COLORS.gold, label: `your answer: ${k.toFixed(2).replace(/\.00$/, "")} loops` },
        ],
        pulses: [],
        legend: [
          { color: COLORS.slate, label: `fundamental ${f} Hz` },
          { color: COLORS.gold, label: "your harmonic: both ends must stay still (whole loops)" },
        ],
      };
    }
    case "beats": {
      const f1 = Number(params.f1), f2 = Number(params.f2);
      return {
        strings: [
          { hz: f1, len: 1, mode: 1, color: COLORS.blue, label: `${f1} Hz` },
          { hz: f2, len: f1 / f2, mode: 1, color: COLORS.teal, label: `${f2} Hz` },
        ],
        pulses: [
          { rateHz: Math.abs(f2 - f1), color: COLORS.green, label: "the real wobble", kind: "beat-envelope" },
          { rateHz: Math.max(0, value), color: COLORS.gold, label: `your count: ${Math.round(value)}/s`, kind: "blink" },
        ],
        legend: [
          { color: COLORS.green, label: "glow = loudness wobble you hear" },
          { color: COLORS.gold, label: "blink = your beats per second (match the glow!)" },
        ],
      };
    }
    default: {
      const f = Number(params.baseHz);
      const etC = Number(params.semitones) * 100;
      const n = Number(params.num), d = Number(params.den);
      const pure = 1200 * Math.log2(n / d) - etC;
      const you = Number(params.sign) * Math.max(0, value);
      return {
        strings: [
          { hz: f, len: 1, mode: 1, color: COLORS.slate, label: `root ${f} Hz` },
          { hz: f * Math.pow(2, (etC + you) / 1200), len: Math.pow(2, -(etC + you) / 1200), mode: 1, color: COLORS.gold, label: "your tuned note" },
        ],
        pulses: [],
        ruler: {
          // Zoom the ruler so tiny gaps (a fifth is ~2 cents) are still easy to see.
          min: -Math.max(4, Math.ceil(Math.abs(pure) * 1.6)),
          max: Math.max(4, Math.ceil(Math.abs(pure) * 1.6)),
          markers: [
            { value: 0, color: COLORS.blue, label: "piano (equal temperament)" },
            { value: pure, color: COLORS.green, label: `pure ${n}:${d}` },
            { value: you, color: COLORS.gold, label: "you" },
          ],
        },
        legend: [
          { color: COLORS.blue, label: "equal temperament (0 cents)" },
          { color: COLORS.green, label: `pure ${n}:${d}` },
          { color: COLORS.gold, label: "your correction: land on green and the beating stops" },
        ],
      };
    }
  }
}
