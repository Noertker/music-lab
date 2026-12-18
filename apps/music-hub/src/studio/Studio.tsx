import { useEffect, useState } from "react";
import { prefs } from "../progress";
import { stopAll } from "../audio/webAudio";
import { ChordsTab, PrintSheet } from "./ChordsTab";
import { SongTab } from "./SongTab";
import { ScalesTab } from "./ScalesTab";
import { InstrToggles, KeyBar, type Instruments } from "./shared";
import "./studio.css";

type Tab = "chords" | "song" | "scales";
const TABS: { id: Tab; label: string }[] = [
  { id: "chords", label: "🎹 Chords" },
  { id: "song", label: "🎶 Song" },
  { id: "scales", label: "🎸 Scales" },
];

function useWidth() {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

/** Jam Lab's reference studio: chords, song player and scale maps. One key threads through every tab. */
export function Studio() {
  const [tab, setTab] = useState<Tab>(() => (prefs.get("studioTab") as Tab) || "chords");
  const [keyName, setKeyName] = useState(() => prefs.get("studioKey") || "C");
  const [instruments, setInstruments] = useState<Instruments>(() => {
    try { return { piano: true, guitar: true, bass: true, ...JSON.parse(prefs.get("instruments") || "{}") }; } catch { return { piano: true, guitar: true, bass: true }; }
  });
  const full = useWidth();
  const width = Math.min(full - 64, 560); // chord diagrams
  const wide = Math.min(full - 64, 900); // the scale fretboard

  useEffect(() => () => stopAll(), []);

  return (
    <div className="studio">
      <div className="studio-screen">
        <nav className="studio-tabs">
          {TABS.map(t => (
            <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => { setTab(t.id); prefs.set("studioTab", t.id); }}>{t.label}</button>
          ))}
        </nav>
        <KeyBar keyName={keyName} setKey={k => { setKeyName(k); prefs.set("studioKey", k); }} />
        {tab !== "scales" && (
          <InstrToggles value={instruments} onChange={v => { setInstruments(v); prefs.set("instruments", JSON.stringify(v)); }} />
        )}
        {tab === "chords" && <ChordsTab keyName={keyName} instruments={instruments} width={width} />}
        {tab === "song" && <SongTab keyName={keyName} instruments={instruments} width={width} />}
        {tab === "scales" && <ScalesTab keyName={keyName} width={wide} />}
      </div>
      <PrintSheet keyName={keyName} instruments={instruments} />
    </div>
  );
}
