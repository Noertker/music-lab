/* localStore.ts — ProgressStore for Guest Explorers, kept on the device.
 * Storage is injected, so this works with window.localStorage on the web and
 * @react-native-async-storage/async-storage in an Expo app. Nothing here talks
 * to Supabase. */

import {
  LAB_ID,
  validateAttempt,
  type AttemptPayload,
  type AttemptRecord,
  type Explorer,
  type ProgressStore,
  type SkillMastery,
} from "./contract.ts";
import { nextMastery } from "./mastery.ts";

/** Satisfied by window.localStorage and by AsyncStorage. */
export type KeyValueStorage = {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
};

/** In-memory storage for tests and private-browsing fallbacks. */
export function memoryStorage(): KeyValueStorage {
  const m = new Map<string, string>();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

const KEY = {
  explorers: "roadschool.explorers.v1",
  attempts: `roadschool.${LAB_ID}.attempts.v1`,
  mastery: `roadschool.${LAB_ID}.mastery.v1`,
};

/** Keep local attempt history bounded; mastery rows carry the running totals. */
const MAX_ATTEMPTS = 2000;

const uid = () => {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return typeof c?.randomUUID === "function"
    ? c.randomUUID()
    : "guest-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
};

export function createLocalProgressStore(
  storage: KeyValueStorage,
  now: () => Date = () => new Date(),
): ProgressStore {
  async function read<T>(key: string, fallback: T): Promise<T> {
    try {
      const raw = await storage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }
  const write = async (key: string, value: unknown) => {
    await storage.setItem(key, JSON.stringify(value));
  };

  return {
    async listExplorers() {
      return read<Explorer[]>(KEY.explorers, []);
    },

    async createGuestExplorer(displayName) {
      const name = displayName.trim().slice(0, 40) || "Explorer";
      const explorers = await read<Explorer[]>(KEY.explorers, []);
      const explorer: Explorer = {
        explorer_id: uid(),
        display_name: name,
        is_guest: true,
        created_at: now().toISOString(),
      };
      await write(KEY.explorers, [...explorers, explorer]);
      return explorer;
    },

    async recordAttempt(attempt: AttemptPayload) {
      validateAttempt(attempt);
      const ts = now().toISOString();

      const attempts = await read<AttemptRecord[]>(KEY.attempts, []);
      attempts.push({ ...attempt, id: uid(), created_at: ts });
      await write(KEY.attempts, attempts.slice(-MAX_ATTEMPTS));

      const rows = await read<SkillMastery[]>(KEY.mastery, []);
      const i = rows.findIndex(r => r.explorer_id === attempt.explorer_id && r.skill_id === attempt.skill_id);
      const prev = i >= 0 ? rows[i] : { mastery_score: 0, streak: 0, attempts: 0 };
      const next = nextMastery(prev, attempt.passed, attempt.used_hint);
      const row: SkillMastery = {
        explorer_id: attempt.explorer_id,
        lab_id: LAB_ID,
        skill_id: attempt.skill_id,
        ...next,
        attempts: prev.attempts + 1,
        updated_at: ts,
      };
      if (i >= 0) rows[i] = row;
      else rows.push(row);
      await write(KEY.mastery, rows);
      return row;
    },

    async getMastery(explorerId, skillId) {
      const rows = await read<SkillMastery[]>(KEY.mastery, []);
      return rows.filter(r => r.explorer_id === explorerId && (!skillId || r.skill_id === skillId));
    },
  };
}
