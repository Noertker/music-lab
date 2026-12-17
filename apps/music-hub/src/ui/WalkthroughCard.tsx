import { useState } from "react";
import type { Problem } from "@music-lab/core";

export type Result = { passed: boolean; error_pct: number; tries: number; direction: "high" | "low" | "exact" } | null;

type Props = {
  problem: Problem;
  value: number;
  setValue: (v: number) => void;
  step: 1 | 2 | 3;
  setStep: (s: 1 | 2 | 3) => void;
  usedHint: boolean;
  onHint: () => void;
  onPreview: () => void;
  onListen: () => void;
  onTest: () => void;
  onNext: () => void;
  result: Result;
};

const STEPS: { n: 1 | 2 | 3; label: string }[] = [
  { n: 1, label: "1. Idea" },
  { n: 2, label: "2. Think" },
  { n: 3, label: "3. Solve & Play!" },
];

const fmt = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(2).replace(/0+$/, "").replace(/\.$/, ""));

export function WalkthroughCard(p: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const { problem } = p;
  const s = problem.solve;
  const [before, after] = s.equation.split("[ ? ]");
  const choice = problem.think.choices.find(c => c.id === picked);

  return (
    <section className="card" aria-live="polite">
      <nav className="card-steps">
        {STEPS.map(st => (
          <button key={st.n} className={p.step === st.n ? "active" : ""} onClick={() => p.setStep(st.n)}>
            {st.label}
          </button>
        ))}
      </nav>

      {p.step === 1 && (
        <div className="card-body">
          <p className="lead">{problem.idea.sentence}</p>
          <ul className="facts">
            {problem.idea.facts.map(f => <li key={f}>{f}</li>)}
          </ul>
          <div className="row">
            <button className="btn secondary" onClick={p.onPreview}>🔊 Hear It</button>
            <button className="btn" onClick={() => p.setStep(2)}>Next →</button>
          </div>
        </div>
      )}

      {p.step === 2 && (
        <div className="card-body">
          <p className="lead">{problem.think.prompt}</p>
          <div className="choices">
            {problem.think.choices.map(c => (
              <button
                key={c.id}
                className={"choice " + (picked === c.id ? (c.correct ? "right" : "wrong") : "")}
                onClick={() => setPicked(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
          {choice && <p className={"explain " + (choice.correct ? "good" : "bad")}>{choice.correct ? "✅ " : "🤔 "}{choice.why}</p>}
          <div className="row">
            <button className="btn" onClick={() => p.setStep(3)}>Next →</button>
          </div>
        </div>
      )}

      {p.step === 3 && (
        <div className="card-body">
          <p className="lead">{s.prompt}</p>
          <div className="equation">
            <span>{before}</span>
            <input
              className="blank"
              type="number"
              inputMode="decimal"
              value={Number.isFinite(p.value) ? p.value : ""}
              min={s.input.min}
              max={s.input.max}
              step={s.input.step}
              aria-label="Your answer"
              onChange={e => p.setValue(e.target.value === "" ? NaN : Number(e.target.value))}
            />
            <span>{after}{s.unit ? ` ${s.unit}` : ""}</span>
          </div>
          <input
            className="slider"
            type="range"
            min={s.input.min}
            max={s.input.max}
            step={s.input.step}
            value={Number.isFinite(p.value) ? p.value : s.input.start}
            onChange={e => p.setValue(Number(e.target.value))}
            aria-label="Answer slider"
          />
          <p className="tiny">The 3D view changes as you move it. Press 👂 to hear your answer.</p>

          {p.usedHint ? <p className="hint">💡 {s.hint}</p> : null}

          <div className="row">
            <button className="btn secondary" onClick={p.onListen}>👂 Listen</button>
            {!p.usedHint && <button className="btn secondary" onClick={p.onHint}>💡 Hint</button>}
            <button className="btn play" onClick={p.onTest} disabled={!Number.isFinite(p.value)}>🎵 Play &amp; Test Answer!</button>
          </div>

          {p.result && (
            <div className={"result " + (p.result.passed ? "good" : "bad")}>
              {p.result.passed ? (
                <>
                  <strong>🎉 Yes! {fmt(s.exact)}{s.unit ? ` ${s.unit}` : ""}.</strong>
                  <span>{p.usedHint ? " Solved with a hint." : " Hint-free streak +1."}</span>
                  <button className="btn" onClick={p.onNext}>Next problem ▶</button>
                </>
              ) : (
                <>
                  <strong>Not yet. Your answer is a bit {p.result.direction === "high" ? "too high" : "too low"}.</strong>
                  <span> Watch the 3D view and listen for what's off, then try again.</span>
                  {p.result.tries >= 3 && (
                    <span className="reveal"> The answer is {fmt(s.exact)}{s.unit ? ` ${s.unit}` : ""}. Set it and press Play to see and hear why.</span>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
