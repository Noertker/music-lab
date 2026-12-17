/* contract.ts — Roadschool Atlas Suite Contract v1, as types.
 * These shapes mirror the planned shared Supabase tables
 * (`lab_problem_attempts`, DB-computed `lab_skill_mastery`) so a Supabase-backed
 * ProgressStore can replace the local one without touching callers. */

export const LAB_ID = "music" as const;
export type LabId = typeof LAB_ID;

export const TIERS = ["elementary", "middle", "high", "college"] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_LABELS: Record<Tier, string> = {
  elementary: "Elementary (K–5)",
  middle: "Middle (6–8)",
  high: "High (9–12)",
  college: "College (AP/Univ)",
};

/** experiment_id and skill_id must match this. */
export const SLUG_RE = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
export const isSlug = (s: string) => SLUG_RE.test(s);

export type Explorer = {
  explorer_id: string;
  display_name: string;
  /** Local guests only; real explorers come from Roadschool Atlas later. */
  is_guest: boolean;
  created_at: string;
};

/** Exactly the v1 attempt payload. */
export type AttemptPayload = {
  explorer_id: string;
  lab_id: LabId;
  experiment_id: string;
  skill_id: string;
  tier: Tier;
  params_json: Record<string, unknown>;
  user_answer: number;
  exact_answer: number;
  error_pct: number;
  used_hint: boolean;
  passed: boolean;
};

export type AttemptRecord = AttemptPayload & { id: string; created_at: string };

export type SkillMastery = {
  explorer_id: string;
  lab_id: LabId;
  skill_id: string;
  mastery_score: number;
  streak: number;
  attempts: number;
  updated_at: string;
};

export interface ProgressStore {
  listExplorers(): Promise<Explorer[]>;
  createGuestExplorer(displayName: string): Promise<Explorer>;
  /** Saves the attempt and returns the skill's updated mastery. */
  recordAttempt(attempt: AttemptPayload): Promise<SkillMastery>;
  /** All mastery rows for an explorer in this lab, or one skill's row. */
  getMastery(explorerId: string, skillId?: string): Promise<SkillMastery[]>;
}

/** Throws if a payload would be rejected by the shared tables. */
export function validateAttempt(a: AttemptPayload): void {
  const problems: string[] = [];
  if (a.lab_id !== LAB_ID) problems.push(`lab_id must be "${LAB_ID}"`);
  if (!isSlug(a.experiment_id)) problems.push(`bad experiment_id "${a.experiment_id}"`);
  if (!isSlug(a.skill_id)) problems.push(`bad skill_id "${a.skill_id}"`);
  if (!TIERS.includes(a.tier)) problems.push(`bad tier "${a.tier}"`);
  if (!a.explorer_id) problems.push("missing explorer_id");
  for (const k of ["user_answer", "exact_answer", "error_pct"] as const)
    if (!Number.isFinite(a[k])) problems.push(`${k} must be a finite number`);
  if (problems.length) throw new Error("Invalid attempt: " + problems.join("; "));
}
