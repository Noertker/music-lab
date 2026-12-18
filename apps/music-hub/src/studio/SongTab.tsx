import { useEffect, useMemo, useRef, useState } from "react";
import { DEMO_SONG, diatonicChord, flattenSong, songSegments, type Playback, type SoundCue } from "@music-lab/core";
import { audioNow, scheduleAt, unlockAudio } from "../audio/webAudio";
import { ChordInstruments, chordCue, type Instruments } from "./shared";

const BEATS = DEMO_SONG.beatsPerBar;

type Run = { t0: number; bar0: number; bpm: number; nextBar: number; timer: number; raf: number; scheduled: Playback[] };

/* Song player. Each bar is scheduled ~0.3 s ahead on the audio clock (chord +
 * metronome), and the beat display reads the same clock, so sound and visuals
 * never drift apart the way a setTimeout metronome does. */
export function SongTab({ keyName, instruments, width }: { keyName: string; instruments: Instruments; width: number }) {
  const bars = useMemo(() => flattenSong(DEMO_SONG), []);
  const segments = useMemo(() => songSegments(DEMO_SONG), []);
  const [bpm, setBpm] = useState(DEMO_SONG.bpm);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [jam, setJam] = useState(false);
  const [pos, setPos] = useState({ bar: 0, beat: 0 });

  const run = useRef<Run | null>(null);
  const keyRef = useRef(keyName);
  const loopRef = useRef(loop);
  const posRef = useRef(pos);
  useEffect(() => void (keyRef.current = keyName), [keyName]);
  useEffect(() => void (loopRef.current = loop), [loop]);
  useEffect(() => void (posRef.current = pos), [pos]);

  const halt = () => {
    const r = run.current;
    if (!r) return;
    clearInterval(r.timer);
    cancelAnimationFrame(r.raf);
    r.scheduled.forEach(p => p.stop());
    run.current = null;
  };

  const start = async (fromBar: number, tempo: number) => {
    halt();
    await unlockAudio();
    const beatS = 60 / tempo;
    const barS = beatS * BEATS;
    const r: Run = { t0: audioNow() + 0.12, bar0: fromBar, bpm: tempo, nextBar: fromBar, timer: 0, raf: 0, scheduled: [] };

    const pump = () => {
      for (;;) {
        const at = r.t0 + (r.nextBar - r.bar0) * barS;
        if (at > audioNow() + 0.3) break;
        if (r.nextBar >= bars.length && !loopRef.current) break;
        const bar = bars[r.nextBar % bars.length];
        const click: SoundCue = {
          kind: "rhythm", bpm: tempo, steps: BEATS * 4, bars: 1,
          voices: [{ voice: "accent", hits: [0] }, { voice: "click", hits: Array.from({ length: BEATS - 1 }, (_, i) => (i + 1) * 4) }],
        };
        r.scheduled.push(scheduleAt([chordCue(keyRef.current, bar.deg, barS * 0.92), click], at));
        if (r.scheduled.length > 8) r.scheduled.shift();
        r.nextBar++;
      }
    };
    const frame = () => {
      const elapsed = audioNow() - r.t0;
      const beats = Math.max(0, Math.floor(elapsed / beatS));
      const absBar = r.bar0 + Math.floor(beats / BEATS);
      if (absBar >= bars.length && !loopRef.current) {
        halt();
        setPlaying(false);
        setPos({ bar: 0, beat: 0 });
        return;
      }
      const next = { bar: absBar % bars.length, beat: beats % BEATS };
      if (next.bar !== posRef.current.bar || next.beat !== posRef.current.beat) setPos(next);
      r.raf = requestAnimationFrame(frame);
    };
    pump();
    r.timer = window.setInterval(pump, 40);
    r.raf = requestAnimationFrame(frame);
    run.current = r;
    setPlaying(true);
  };

  const pause = () => { halt(); setPlaying(false); };
  const stop = () => { halt(); setPlaying(false); setPos({ bar: 0, beat: 0 }); };
  const changeBpm = (n: number) => {
    const next = Math.min(180, Math.max(50, n));
    setBpm(next);
    if (run.current) void start(posRef.current.bar, next); // keep playing from this bar at the new tempo
  };

  useEffect(() => halt, []); // stop sound when leaving the tab

  const bar = bars[pos.bar];
  const c = diatonicChord(keyName, bar.deg);
  const nextC = diatonicChord(keyName, bars[(pos.bar + 1) % bars.length].deg);

  return (
    <>
      <section className="panel">
        <div className="song-head">
          <div>
            <div className="part">{bar.partName}</div>
            <div className="mono">bar {pos.bar + 1}/{bars.length}</div>
          </div>
          <div className="chord-now">
            <span className="roman">{c.roman}</span>
            <span className="sym big">{c.symbol}</span>
            <span className="mono">next: {nextC.symbol}</span>
          </div>
          <div className="beats">
            {Array.from({ length: BEATS }, (_, i) => (
              <span key={i} className={"beat " + (playing && i === pos.beat ? (i === 0 ? "one" : "on") : "")}>{i + 1}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="panel">
        <ChordInstruments keyName={keyName} degree={bar.deg} instruments={instruments} width={width} pentKey={jam ? keyName : null} />
        {jam && <p className="tiny">Blue rings = pentatonic notes you can jam with over every chord.</p>}
      </section>

      <section className="panel">
        <div className="chips">
          <button className="btn" onClick={() => (playing ? pause() : void start(pos.bar, bpm))}>{playing ? "⏸ Pause" : "▶ Play"}</button>
          <button className="chip" onClick={stop}>⏹ Stop</button>
          <button className={"chip " + (loop ? "on" : "")} onClick={() => setLoop(l => !l)}>🔁 Loop</button>
          <button className={"chip " + (jam ? "on" : "")} onClick={() => setJam(j => !j)}>🎸 Jam scale</button>
          <span className="gap" />
          <span className="mono">{bpm} BPM</span>
          <button className="chip" onClick={() => changeBpm(bpm - 4)}>–</button>
          <button className="chip" onClick={() => changeBpm(bpm + 4)}>+</button>
        </div>
      </section>

      <section className="panel">
        <span className="eyebrow">Arrangement · {DEMO_SONG.title}</span>
        <div className="chips">
          {segments.map(seg => {
            const here = pos.bar >= seg.start && pos.bar < seg.start + seg.count;
            return (
              <button key={seg.index} className={"seg " + (here ? "on" : "")} onClick={() => (playing ? void start(seg.start, bpm) : setPos({ bar: seg.start, beat: 0 }))}>
                <b>{seg.part} · {seg.name}</b>
                <small>×{seg.repeat} · {seg.count} bars · {DEMO_SONG.parts[seg.part].chords.map(ch => diatonicChord(keyName, ch.deg).roman).join(" ")}</small>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
