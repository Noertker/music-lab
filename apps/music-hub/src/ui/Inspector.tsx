import { useEffect, useRef } from "react";
import type { AttemptPayload, Problem, SkillMastery } from "@music-lab/core";
import { getAnalyser } from "../audio/webAudio";

type Props = { problem: Problem; value: number; mastery: SkillMastery | null; lastAttempt: AttemptPayload | null };

/** Live spectrum of whatever Music Lab is playing. */
function Spectrum() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const c = canvas.current;
      const a = getAnalyser();
      if (!c || !a) return;
      const g = c.getContext("2d");
      if (!g) return;
      const bins = new Uint8Array(a.frequencyBinCount);
      a.getByteFrequencyData(bins);
      g.clearRect(0, 0, c.width, c.height);
      // log-frequency axis from 40 Hz to 4 kHz, where musical pitch lives
      const nyquist = a.context.sampleRate / 2;
      for (let x = 0; x < c.width; x++) {
        const hz = 40 * Math.pow(100, x / c.width);
        const v = bins[Math.min(bins.length - 1, Math.round((hz / nyquist) * bins.length))] / 255;
        g.fillStyle = `hsl(${180 + v * 120}, 80%, ${30 + v * 40}%)`;
        g.fillRect(x, c.height * (1 - v), 1, c.height * v);
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={canvas} width={300} height={80} className="spectrum" />;
}

export function Inspector({ problem, value, mastery, lastAttempt }: Props) {
  return (
    <aside className="inspector">
      <h3>🔬 Inspector</h3>
      <Spectrum />
      <p className="tiny">Spectrum 40 Hz – 4 kHz (log scale)</p>
      <dl>
        <dt>experiment / skill</dt><dd>{problem.experimentId} / {problem.skillId}</dd>
        <dt>tier · level · seed</dt><dd>{problem.tier} · {problem.level} · {problem.seed}</dd>
        <dt>your value / exact</dt><dd>{value} / {problem.solve.exact} (±{problem.solve.tolerancePct}%)</dd>
        <dt>mastery</dt><dd>{mastery ? `${mastery.mastery_score} · streak ${mastery.streak} · ${mastery.attempts} tries` : "no attempts yet"}</dd>
      </dl>
      <details>
        <summary>params_json</summary>
        <pre>{JSON.stringify(problem.params, null, 2)}</pre>
      </details>
      {lastAttempt && (
        <details>
          <summary>last attempt payload (v1)</summary>
          <pre>{JSON.stringify(lastAttempt, null, 2)}</pre>
        </details>
      )}
    </aside>
  );
}
