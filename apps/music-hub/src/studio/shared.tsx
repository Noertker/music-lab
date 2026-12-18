import {
  KEYS,
  bassRoot,
  chordChartDiagram,
  bassChordStrings,
  diatonicChord,
  guitarVoicing,
  midiToFreq,
  pianoDiagram,
  pianoOnePosition,
  type SoundCue,
} from "@music-lab/core";
import { DiagramSvg } from "./DiagramSvg";

export type Instruments = { piano: boolean; guitar: boolean; bass: boolean };

/** Jam Lab's key row: the seven friendliest keys first, the rest one tap away. */
export function KeyBar({ keyName, setKey }: { keyName: string; setKey: (k: string) => void }) {
  return (
    <div className="keybar">
      <span className="eyebrow">Key</span>
      {KEYS.map((k, i) => (
        <button key={k.name} className={"keypill " + (k.name === keyName ? "on" : "") + (i >= 7 ? " more" : "")} onClick={() => setKey(k.name)}>
          {k.name}
        </button>
      ))}
    </div>
  );
}

export function InstrToggles({ value, onChange }: { value: Instruments; onChange: (v: Instruments) => void }) {
  return (
    <div className="chips">
      {(["piano", "guitar", "bass"] as const).map(k => (
        <button key={k} className={"chip " + (value[k] ? "on" : "")} onClick={() => onChange({ ...value, [k]: !value[k] })}>
          {k[0].toUpperCase() + k.slice(1)}
        </button>
      ))}
    </div>
  );
}

/** The chord as heard: one-position piano voicing plus the bass root an octave down. */
export function chordCue(keyName: string, degree: number, seconds = 1.6): SoundCue {
  const v = pianoOnePosition(keyName, degree);
  const b = bassRoot(keyName, degree);
  return { kind: "tones", mode: "together", hz: [...v.map(n => midiToFreq(n.midi)), midiToFreq(b.midi - 12)], seconds, wave: "triangle" };
}

/** Piano + guitar + bass charts for one chord, sized for screen or print. */
export function ChordInstruments({ keyName, degree, instruments, width, pentKey }: { keyName: string; degree: number; instruments: Instruments; width: number; pentKey?: string | null }) {
  const c = diatonicChord(keyName, degree);
  const g = guitarVoicing(keyName, degree);
  const b = bassChordStrings(keyName, degree);
  return (
    <div className="instruments">
      {instruments.piano && <DiagramSvg diagram={pianoDiagram(pianoOnePosition(keyName, degree), { pentKey })} width={width} label={`${c.symbol} on piano`} />}
      <div className="frets">
        {instruments.guitar && <DiagramSvg diagram={chordChartDiagram(g.strings, g.rootPc, 6)} width={Math.min(width * 0.52, 210)} label={`${c.symbol} on guitar`} />}
        {instruments.bass && <DiagramSvg diagram={chordChartDiagram(b.strings, b.rootPc, 4)} width={Math.min(width * 0.36, 140)} label={`${c.symbol} root on bass`} />}
      </div>
    </div>
  );
}
