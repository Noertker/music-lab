import { useState } from "react";
import { diatonicChord } from "@music-lab/core";
import { play, unlockAudio } from "../audio/webAudio";
import { ChordInstruments, chordCue, type Instruments } from "./shared";

export function ChordsTab({ keyName, instruments, width }: { keyName: string; instruments: Instruments; width: number }) {
  const [deg, setDeg] = useState(1);
  const c = diatonicChord(keyName, deg);

  const pick = async (d: number) => {
    setDeg(d);
    await unlockAudio();
    play([chordCue(keyName, d)]);
  };

  return (
    <>
      <div className="degrees">
        {[1, 2, 3, 4, 5, 6, 7].map(d => {
          const ch = diatonicChord(keyName, d);
          return (
            <button key={d} className={"degree " + (d === deg ? "on" : "")} onClick={() => void pick(d)}>
              <span className="roman">{ch.roman}</span>
              <span className="sym">{ch.symbol}</span>
            </button>
          );
        })}
      </div>

      <section className="panel">
        <div className="chord-head">
          <span className="roman big">{c.roman}</span>
          <span className="sym big">{c.symbol}</span>
          <span className="mono">{c.noteNames.join(" · ")}</span>
          <button className="chip" onClick={() => void pick(deg)}>🔊 Play</button>
          <button className="chip" onClick={() => window.print()} title="Print or save a PDF of all 7 chords in this key">🖨 Print {keyName} chart</button>
        </div>
        <ChordInstruments keyName={keyName} degree={deg} instruments={instruments} width={width} />
        <p className="tiny">
          One-position method: your middle finger (teal) stays parked near the key's home note, and inversions keep the hand still.
          I and ii use 2nd inversion, iii and IV use 1st, V, vi and vii° are in root position.
        </p>
      </section>
    </>
  );
}

/** Print-only page: all seven chords for the key on one sheet (the old PDF guides, for any key). */
export function PrintSheet({ keyName, instruments }: { keyName: string; instruments: Instruments }) {
  return (
    <div className="print-sheet">
      <h1>{keyName} major: chords in the key</h1>
      <p className="print-sub">One-position method · fingers 1 = thumb, 3 = middle (teal anchor), 5 = pinky · Music Lab</p>
      <div className="print-grid">
        {[1, 2, 3, 4, 5, 6, 7].map(d => {
          const c = diatonicChord(keyName, d);
          return (
            <div key={d} className="print-card">
              <div className="print-card-head">
                <span className="roman">{c.roman}</span> <strong>{c.symbol}</strong> <span className="mono">{c.noteNames.join(" · ")}</span>
              </div>
              <ChordInstruments keyName={keyName} degree={d} instruments={instruments} width={300} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
