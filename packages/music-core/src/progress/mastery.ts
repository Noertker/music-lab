/* mastery.ts — local copy of the DB trigger's mastery rule (Suite Contract v1).
 *   value         = passed ? (used_hint ? 60 : 100) : 0
 *   mastery_score = round(0.8 * prev + 0.2 * value)
 *   streak        = +1 on a hint-free pass, otherwise reset to 0 */

export type MasteryState = { mastery_score: number; streak: number };

export function attemptValue(passed: boolean, usedHint: boolean) {
  return passed ? (usedHint ? 60 : 100) : 0;
}

export function nextMastery(prev: MasteryState, passed: boolean, usedHint: boolean): MasteryState {
  const value = attemptValue(passed, usedHint);
  return {
    mastery_score: Math.round(0.8 * prev.mastery_score + 0.2 * value),
    streak: passed && !usedHint ? prev.streak + 1 : 0,
  };
}

/** Difficulty band inside a tier, picked from mastery (0 = gentle, 2 = stretch). */
export function levelFromMastery(score: number): 0 | 1 | 2 {
  return score < 50 ? 0 : score < 80 ? 1 : 2;
}

/** Suggest moving up a tier once a skill is solid. */
export const readyForNextTier = (m: MasteryState) => m.mastery_score >= 85 && m.streak >= 3;
