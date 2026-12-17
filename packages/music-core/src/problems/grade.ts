import type { Problem } from "./types.ts";
import type { AttemptPayload } from "../progress/contract.ts";
import { LAB_ID } from "../progress/contract.ts";

export function gradeAnswer(problem: Problem, userAnswer: number) {
  const { exact, tolerancePct } = problem.solve;
  const diff = Math.abs(userAnswer - exact);
  const raw = exact === 0 ? diff * 100 : (diff / Math.abs(exact)) * 100;
  const error_pct = Math.round(raw * 1000) / 1000;
  const passed = tolerancePct === 0 ? diff < 1e-9 : error_pct <= tolerancePct;
  return { error_pct, passed };
}

/** Build the exact v1 attempt payload for a graded answer. */
export function toAttempt(
  problem: Problem,
  explorerId: string,
  userAnswer: number,
  usedHint: boolean,
): AttemptPayload {
  const { error_pct, passed } = gradeAnswer(problem, userAnswer);
  return {
    explorer_id: explorerId,
    lab_id: LAB_ID,
    experiment_id: problem.experimentId,
    skill_id: problem.skillId,
    tier: problem.tier,
    params_json: { ...problem.params, level: problem.level, seed: problem.seed },
    user_answer: userAnswer,
    exact_answer: problem.solve.exact,
    error_pct,
    used_hint: usedHint,
    passed,
  };
}

export function shuffle<T>(items: T[], next: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
