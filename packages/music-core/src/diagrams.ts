/* diagrams.ts — piano, chord-chart and scale-map drawings as plain shape data.
 * Ported from Jam Lab's react-native-svg components (same coordinate math).
 * Each platform renders the shapes with a tiny adapter: <svg> on the web,
 * react-native-svg in Expo. No platform code here. */

import { mod, noteName, pentatonicPcs, fretboardScale, TUNINGS, bassRoot, type Note, type GString } from "./theory.ts";

export type Shape =
  | { t: "rect"; x: number; y: number; w: number; h: number; rx?: number; fill: string; stroke?: string; sw?: number }
  | { t: "circle"; cx: number; cy: number; r: number; fill: string; stroke?: string; sw?: number }
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; sw: number }
  | { t: "text"; x: number; y: number; text: string; size: number; fill: string; weight?: number; anchor?: "start" | "middle" | "end"; mono?: boolean };

/** w/h are the viewBox size; renderers scale it to any width. */
export type Diagram = { w: number; h: number; shapes: Shape[] };

/** Jam Lab palette. */
export const DIAGRAM_COLORS = {
  amber: "#f3b73f",
  amberDk: "#cf901d",
  teal: "#2dd4bf",
  sky: "#38bdf8",
  ink: "#0b0e16",
  ivory: "#efe9dd",
  ebony: "#1b1e28",
  wood: "#2b2018",
  woodline: "#5a4632",
  stringc: "#d8cfbf",
  extra: "#334155",
  subtle: "#94a3b8",
  faint: "#475569",
};
const C = DIAGRAM_COLORS;

/** Fixed keyboard window (A3–A5), so the keys never move between chords. */
export const PIANO_LOW = 57;
export const PIANO_HIGH = 81;

export function pianoDiagram(notes: Note[], opts: { pentKey?: string | null } = {}): Diagram {
  const wp = [0, 2, 4, 5, 7, 9, 11];
  const isW = (m: number) => wp.includes(mod(m, 12));
  const whites: number[] = [], blacks: number[] = [];
  for (let m = PIANO_LOW; m <= PIANO_HIGH; m++) (isW(m) ? whites : blacks).push(m);
  const WKW = 20, WKH = 84, BKW = 12, BKH = 52;
  const wIdx = (m: number) => whites.indexOf(m);
  const byMidi = new Map(notes.map(n => [n.midi, n]));
  const ps = opts.pentKey ? new Set(pentatonicPcs(opts.pentKey)) : null;
  const shapes: Shape[] = [];

  for (const m of whites)
    shapes.push({ t: "rect", x: wIdx(m) * WKW, y: 0, w: WKW, h: WKH, rx: 3, fill: byMidi.has(m) ? C.amber : C.ivory, stroke: "#bdb6a6", sw: 1 });
  if (ps)
    for (const m of whites)
      if (ps.has(mod(m, 12)) && !byMidi.has(m))
        shapes.push({ t: "circle", cx: wIdx(m) * WKW + WKW / 2, cy: WKH - 12, r: 4.5, fill: "none", stroke: C.sky, sw: 2 });
  for (const m of blacks)
    shapes.push({ t: "rect", x: (wIdx(m - 1) + 1) * WKW - BKW / 2, y: 0, w: BKW, h: BKH, rx: 2, fill: byMidi.has(m) ? C.amberDk : C.ebony, stroke: "#000", sw: 1 });
  if (ps)
    for (const m of blacks)
      if (ps.has(mod(m, 12)) && !byMidi.has(m))
        shapes.push({ t: "circle", cx: (wIdx(m - 1) + 1) * WKW, cy: BKH - 10, r: 4, fill: "none", stroke: C.sky, sw: 2 });

  for (const n of notes) {
    if (n.midi < PIANO_LOW || n.midi > PIANO_HIGH) continue;
    const [cx, cy] = isW(n.midi) ? [wIdx(n.midi) * WKW + WKW / 2, WKH - 15] : [(wIdx(n.midi - 1) + 1) * WKW, BKH - 13];
    shapes.push({ t: "circle", cx, cy, r: 8, fill: n.anchor ? C.teal : C.ink, stroke: "#fff", sw: 1.1 });
    if (n.finger !== undefined)
      shapes.push({ t: "text", x: cx, y: cy + 3.2, text: String(n.finger), size: 9.5, weight: 700, fill: n.anchor ? "#06231f" : "#fff", anchor: "middle", mono: true });
  }
  return { w: whites.length * WKW, h: WKH + 8, shapes };
}

export function chordChartDiagram(strings: GString[], rootPc: number, nStrings: number): Diagram {
  const played = strings.filter(x => !x.muted && (x.fret ?? 0) > 0).map(x => x.fret as number);
  const maxF = played.length ? Math.max(...played) : 0;
  const minF = played.length ? Math.min(...played) : 0;
  const startFret = maxF <= 4 ? 0 : minF, showNut = startFret === 0, N = 4;
  const rowOf = (fv: number) => (startFret > 0 ? fv - startFret + 1 : fv);
  const padX = 20, colW = 22, padTop = 26, fretH = 26;
  const sx = (i: number) => padX + i * colW;
  const neckW = (nStrings - 1) * colW;
  const shapes: Shape[] = [{ t: "rect", x: padX, y: padTop, w: neckW, h: N * fretH, rx: 3, fill: C.wood }];
  if (showNut) shapes.push({ t: "rect", x: padX - 1, y: padTop - 3, w: neckW + 2, h: 4, rx: 1, fill: C.stringc });
  for (let r = 0; r <= N; r++)
    if (!(r === 0 && showNut)) shapes.push({ t: "line", x1: padX, y1: padTop + r * fretH, x2: padX + neckW, y2: padTop + r * fretH, stroke: C.woodline, sw: 1.3 });
  for (let i = 0; i < nStrings; i++)
    shapes.push({ t: "line", x1: sx(i), y1: padTop, x2: sx(i), y2: padTop + N * fretH, stroke: C.stringc, sw: 1 + i * 0.25 });
  if (!showNut)
    shapes.push({ t: "text", x: padX - 7, y: padTop + fretH * 0.62, text: String(startFret), size: 9, weight: 700, fill: C.amber, anchor: "end", mono: true });
  for (const st of strings) {
    const x = sx(st.string);
    if (st.muted) shapes.push({ t: "text", x, y: padTop - 8, text: "×", size: 11, weight: 700, fill: "#6b7280", anchor: "middle" });
    else if (st.open) shapes.push({ t: "circle", cx: x, cy: padTop - 12, r: 4, fill: "none", stroke: C.stringc, sw: 1.5 });
    else {
      const isR = st.pc === rootPc;
      const cy = padTop + (rowOf(st.fret as number) - 0.5) * fretH;
      shapes.push({ t: "circle", cx: x, cy, r: 8.5, fill: isR ? C.teal : C.amber });
      shapes.push({ t: "text", x, y: cy + 3.2, text: String(st.finger ?? ""), size: 10, weight: 700, fill: isR ? "#06231f" : C.ink, anchor: "middle", mono: true });
    }
  }
  return { w: padX * 2 + neckW, h: padTop + N * fretH + 8, shapes };
}

/** Bass shows the chord's root only, on a 4-string chart. */
export function bassChordStrings(keyName: string, degree: number): { strings: GString[]; rootPc: number } {
  const b = bassRoot(keyName, degree);
  const strings: GString[] = [0, 1, 2, 3].map(st =>
    st === b.string ? { string: st, fret: b.fret, finger: 1, open: b.fret === 0, pc: b.pc } : { string: st, muted: true },
  );
  return { strings, rootPc: b.pc };
}

export function scaleMapDiagram(rootPc: number, tuningKey: string, major: boolean, labelMode: "deg" | "note", flats: boolean, maxFret = 12): Diagram {
  const tuning = TUNINGS[tuningKey] ?? TUNINGS.standard;
  const notes = fretboardScale(rootPc, tuning.strings, maxFret, major);
  const leftPad = 40, openW = 28, fretW = 40, rowH = 28, topY = 22;
  const nutX = leftPad + openW, neckW = maxFret * fretW;
  const stringY = (i: number) => topY + (5 - i) * rowH;
  const fretX = (f: number) => (f === 0 ? nutX - openW / 2 : nutX + (f - 0.5) * fretW);
  const midY = topY + 2.5 * rowH;
  const shapes: Shape[] = [{ t: "rect", x: nutX, y: topY, w: neckW, h: 5 * rowH, rx: 4, fill: C.wood }];
  for (const f of [3, 5, 7, 9]) if (f <= maxFret) shapes.push({ t: "circle", cx: fretX(f), cy: midY, r: 3.5, fill: "#4a3a2a" });
  if (maxFret >= 12) {
    shapes.push({ t: "circle", cx: fretX(12), cy: midY - rowH, r: 3.5, fill: "#4a3a2a" });
    shapes.push({ t: "circle", cx: fretX(12), cy: midY + rowH, r: 3.5, fill: "#4a3a2a" });
  }
  for (let f = 0; f <= maxFret; f++)
    shapes.push({ t: "line", x1: nutX + f * fretW, y1: topY, x2: nutX + f * fretW, y2: topY + 5 * rowH, stroke: f === 0 ? C.stringc : C.woodline, sw: f === 0 ? 4 : 1.3 });
  tuning.strings.forEach((open, i) => {
    shapes.push({ t: "line", x1: nutX, y1: stringY(i), x2: nutX + neckW, y2: stringY(i), stroke: C.stringc, sw: 1 + (5 - i) * 0.3 });
    shapes.push({ t: "text", x: leftPad - 4, y: stringY(i) + 3.5, text: noteName(mod(open, 12), flats), size: 11, weight: 700, fill: C.subtle, anchor: "end", mono: true });
  });
  for (const n of notes) {
    const root = n.degree === 1;
    shapes.push({ t: "circle", cx: fretX(n.fret), cy: stringY(n.stringIdx), r: 10, fill: root ? C.teal : n.pent ? C.amber : C.extra, stroke: root ? "#fff" : undefined, sw: root ? 1.4 : undefined });
    shapes.push({
      t: "text", x: fretX(n.fret), y: stringY(n.stringIdx) + 3.4, size: 10, weight: 700, anchor: "middle", mono: true,
      text: labelMode === "deg" ? String(n.degree) : noteName(mod(n.midi, 12), flats),
      fill: root ? "#06231f" : n.pent ? C.ink : "#e2e8f0",
    });
  }
  for (let i = 0; i <= maxFret; i++)
    shapes.push({ t: "text", x: fretX(i), y: topY + 5 * rowH + 18, text: String(i), size: 8, fill: [0, 3, 5, 7, 9, 12].includes(i) ? C.subtle : C.faint, anchor: "middle", mono: true });
  return { w: nutX + neckW + 12, h: topY + 5 * rowH + 30, shapes };
}
