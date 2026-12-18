import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EXPERIMENTS,
  TIERS,
  TIER_LABELS,
  experimentById,
  gradeAnswer,
  levelFromMastery,
  newSeed,
  readyForNextTier,
  toAttempt,
  type AttemptPayload,
  type Explorer,
  type SkillMastery,
  type SoundCue,
  type Tier,
} from "@music-lab/core";
import { MusicScene } from "./scene/MusicScene";
import { stringModel, wheelModel } from "./scene/models";
import { sceneStore, type Graphics } from "./sceneStore";
import { play, stopAll, unlockAudio } from "./audio/webAudio";
import { env, prefs, progressStore } from "./progress";
import { WalkthroughCard, type Result } from "./ui/WalkthroughCard";
import { ExplorerPicker } from "./ui/ExplorerPicker";
import { Inspector } from "./ui/Inspector";
import { Studio } from "./studio/Studio";

const defaultGraphics = (): Graphics => {
  const weak = (navigator.hardwareConcurrency || 4) <= 4;
  const gpu = "gpu" in navigator;
  return !gpu || weak ? "low" : "high";
};

export default function App() {
  const [explorers, setExplorers] = useState<Explorer[]>([]);
  const [explorerId, setExplorerId] = useState<string | null>(() => prefs.get("explorer"));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tier, setTier] = useState<Tier>(() => {
    const t = prefs.get("tier");
    return (TIERS as readonly string[]).includes(t ?? "") ? (t as Tier) : "elementary";
  });
  const [experimentId, setExperimentId] = useState(EXPERIMENTS[0].id);
  const [graphics, setGraphics] = useState<Graphics>(() => (prefs.get("graphics") as Graphics) || defaultGraphics());
  const [inspector, setInspector] = useState(false);
  const [mode, setMode] = useState<"lab" | "studio">(() => (prefs.get("mode") === "studio" ? "studio" : "lab"));
  const switchMode = (m: "lab" | "studio") => { stopAll(); setMode(m); prefs.set("mode", m); };

  const [mastery, setMastery] = useState<SkillMastery | null>(null);
  const [level, setLevel] = useState<0 | 1 | 2>(0);
  const [seed, setSeed] = useState(newSeed);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [usedHint, setUsedHint] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [lastAttempt, setLastAttempt] = useState<AttemptPayload | null>(null);
  const playNonce = useRef(0);

  const experiment = experimentById(experimentId);
  const problem = useMemo(() => experiment.generate(tier, level, seed), [experiment, tier, level, seed]);
  const [value, setValue] = useState(problem.solve.input.start);

  // --- explorers -----------------------------------------------------------
  useEffect(() => {
    void progressStore.listExplorers().then(list => {
      setExplorers(list);
      if (!explorerId || !list.some(e => e.explorer_id === explorerId)) setPickerOpen(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load mastery for this explorer + skill, pick the difficulty band, start a fresh problem.
  useEffect(() => {
    let live = true;
    const load = async () => {
      const rows = explorerId ? await progressStore.getMastery(explorerId, experiment.skillId) : [];
      if (!live) return;
      const m = rows[0] ?? null;
      setMastery(m);
      setLevel(levelFromMastery(m?.mastery_score ?? 0));
      setSeed(newSeed());
      setStep(1);
    };
    void load();
    return () => void (live = false);
  }, [explorerId, experiment.skillId, tier]);

  // Each new problem starts clean.
  useEffect(() => {
    setValue(problem.solve.input.start);
    setUsedHint(false);
    setResult(null);
  }, [problem]);

  // --- bridge into the 3D scene (the Canvas itself never re-renders) --------
  useEffect(() => {
    sceneStore.update({ experimentId, params: problem.params, value: Number.isFinite(value) ? value : 0, graphics });
  }, [experimentId, problem, value, graphics]);

  const sound = useCallback(async (cues: SoundCue[]) => {
    await unlockAudio();
    const pb = play(cues);
    sceneStore.update({ playback: { startTime: pb.startTime, endTime: pb.endTime, events: pb.events, nonce: ++playNonce.current } });
  }, []);

  const testAnswer = async () => {
    if (!Number.isFinite(value)) return;
    void sound(experiment.answerCue(problem, value));
    const { error_pct, passed } = gradeAnswer(problem, value);
    const tries = (result?.passed ? 0 : result?.tries ?? 0) + 1;
    setResult({ passed, error_pct, tries, direction: value > problem.solve.exact ? "high" : value < problem.solve.exact ? "low" : "exact" });
    if (!explorerId) return;
    const attempt = toAttempt(problem, explorerId, value, usedHint);
    setLastAttempt(attempt);
    try {
      setMastery(await progressStore.recordAttempt(attempt));
    } catch (e) {
      console.error(e);
    }
  };

  const nextProblem = () => {
    setLevel(levelFromMastery(mastery?.mastery_score ?? 0));
    setSeed(newSeed());
    setStep(3); // the Idea and Think steps are done; go straight to the next challenge
  };

  const nextTier = TIERS[TIERS.indexOf(tier) + 1];
  const legend = useMemo(
    () => (experimentId === "music.beat-wheel" ? wheelModel(problem.params, value) : stringModel(problem.params, value)).legend,
    [experimentId, problem, value],
  );
  const me = explorers.find(e => e.explorer_id === explorerId);

  return (
    <div className="app">
      <MusicScene />

      <header className="topbar">
        <div className="brand">🎵 Music Lab</div>
        <nav className="experiments">
          <button className={mode === "studio" ? "active" : ""} onClick={() => switchMode(mode === "studio" ? "lab" : "studio")} title="Chord charts, song player and scale maps">
            🎹 Studio
          </button>
          {EXPERIMENTS.map(ex => (
            <button key={ex.id} className={mode === "lab" && ex.id === experimentId ? "active" : ""} onClick={() => { setExperimentId(ex.id); if (mode !== "lab") switchMode("lab"); }} title={ex.blurb}>
              {ex.emoji} {ex.title}
            </button>
          ))}
        </nav>
        <div className="controls">
          {mode === "lab" && <select
            value={tier}
            onChange={e => {
              setTier(e.target.value as Tier);
              prefs.set("tier", e.target.value);
            }}
            aria-label="Learning tier"
          >
            {TIERS.map(t => <option key={t} value={t}>{TIER_LABELS[t]}</option>)}
          </select>}
          {mode === "lab" && mastery && (
            <span className="pill" title="Mastery for this skill (0-100) and hint-free streak">
              ⭐ {mastery.mastery_score}{mastery.streak > 0 ? ` · 🔥${mastery.streak}` : ""}
            </span>
          )}
          <button className="pill" onClick={() => setPickerOpen(true)}>👤 {me?.display_name ?? "Who's playing?"}</button>
          <button
            className="pill"
            onClick={() => {
              const g = graphics === "low" ? "high" : "low";
              setGraphics(g);
              prefs.set("graphics", g);
            }}
            title="Low is easier on Chromebooks"
          >
            Graphics: {graphics === "low" ? "Low" : "High"}
          </button>
          {mode === "lab" && <button className={"pill " + (inspector ? "on" : "")} onClick={() => setInspector(i => !i)}>🔬 Inspector</button>}
          <a className="pill" href={env.atlasUrl} target="_blank" rel="noreferrer">Roadschool Atlas ↗</a>
        </div>
      </header>

      {mode === "studio" && <Studio />}

      {mode === "lab" && <>
      <WalkthroughCard
        key={`${problem.experimentId}-${problem.tier}-${problem.seed}`}
        problem={problem}
        value={value}
        setValue={setValue}
        step={step}
        setStep={setStep}
        usedHint={usedHint}
        onHint={() => setUsedHint(true)}
        onPreview={() => void sound(problem.idea.preview)}
        onListen={() => Number.isFinite(value) && void sound(experiment.answerCue(problem, value))}
        onTest={() => void testAnswer()}
        onNext={nextProblem}
        result={result}
      />

      {mastery && nextTier && readyForNextTier(mastery) && (
        <button className="levelup" onClick={() => { setTier(nextTier); prefs.set("tier", nextTier); }}>
          Ready for {TIER_LABELS[nextTier]}? ⬆
        </button>
      )}

      <ul className="legend" aria-label="What the colors mean">
        {legend.map(l => (
          <li key={l.label}><span className="swatch" style={{ background: l.color }} />{l.label}</li>
        ))}
      </ul>

      {inspector && <Inspector problem={problem} value={value} mastery={mastery} lastAttempt={lastAttempt} />}
      </>}

      {pickerOpen && (
        <ExplorerPicker
          explorers={explorers}
          currentId={explorerId}
          onPick={id => {
            setExplorerId(id);
            prefs.set("explorer", id);
            setPickerOpen(false);
          }}
          onCreate={async name => {
            const e = await progressStore.createGuestExplorer(name);
            setExplorers(await progressStore.listExplorers());
            setExplorerId(e.explorer_id);
            prefs.set("explorer", e.explorer_id);
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
