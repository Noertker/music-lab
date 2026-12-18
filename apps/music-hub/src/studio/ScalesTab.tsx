import { useState } from "react";
import { MAJOR_SCALE, TUNINGS, keyByName, mod, noteName, scaleMapDiagram, midiToFreq } from "@music-lab/core";
import { play, unlockAudio } from "../audio/webAudio";
import { DiagramSvg } from "./DiagramSvg";

export function ScalesTab({ keyName, width }: { keyName: string; width: number }) {
  const [tuningKey, setTuningKey] = useState("standard");
  const [major, setMajor] = useState(false);
  const [labelMode, setLabelMode] = useState<"deg" | "note">("deg");
  const k = keyByName(keyName);
  const degs = MAJOR_SCALE.filter(d => major || d.pent);

  const hear = async () => {
    await unlockAudio();
    const root = 60 + k.pc - (k.pc > 6 ? 12 : 0);
    const up = [...degs.map(d => root + d.semitone), root + 12];
    play([{ kind: "tones", mode: "sequence", hz: up.map(m => midiToFreq(m)), seconds: 0.32, wave: "triangle" }]);
  };

  return (
    <>
      <div className="chips">
        {Object.entries(TUNINGS).map(([id, t]) => (
          <button key={id} className={"chip " + (tuningKey === id ? "on" : "")} onClick={() => setTuningKey(id)}>{t.name}</button>
        ))}
      </div>
      <div className="chips">
        <button className={"chip " + (!major ? "on" : "")} onClick={() => setMajor(false)}>Pentatonic</button>
        <button className={"chip " + (major ? "on" : "")} onClick={() => setMajor(true)}>Major</button>
        <span className="gap" />
        <button className={"chip " + (labelMode === "deg" ? "on" : "")} onClick={() => setLabelMode("deg")}>Degrees</button>
        <button className={"chip " + (labelMode === "note" ? "on" : "")} onClick={() => setLabelMode("note")}>Notes</button>
      </div>

      <section className="panel">
        <div className="chord-head">
          <span className="sym big">{keyName}</span>
          <span className="sub">{major ? "major scale" : "major pentatonic"}</span>
          <button className="chip" onClick={() => void hear()}>🔊 Hear it</button>
          <span className="mono push">{TUNINGS[tuningKey].name}</span>
        </div>
        <div className="hscroll">
          <DiagramSvg diagram={scaleMapDiagram(k.pc, tuningKey, major, labelMode, k.flats)} width={Math.max(width, 640)} label={`${keyName} scale on guitar`} />
        </div>
      </section>

      <section className="panel">
        <div className="chips">
          {degs.map(d => (
            <span key={d.degree} className={"degchip " + (d.degree === 1 ? "root" : d.pent ? "pent" : "extra")}>
              <b>{d.degree}</b> {noteName(mod(k.pc + d.semitone, 12), k.flats)}
            </span>
          ))}
        </div>
        <p className="tiny">Pentatonic is the major scale minus degrees 4 and 7, the two notes most likely to clash, so it is the safest scale to jam with over the song's chords.</p>
      </section>
    </>
  );
}
