/* progress.ts — the one place the app chooses where progress is saved.
 * Today: Guest Explorers in localStorage (Suite Contract v1 shapes).
 * Later: when `lab_problem_attempts` is live in Roadschool Atlas's Supabase,
 * return a Supabase-backed ProgressStore here. Nothing else changes.
 * DO NOT write to Supabase before that migration ships. */

import { createLocalProgressStore, memoryStorage, type KeyValueStorage, type ProgressStore } from "@music-lab/core";

function browserStorage(): KeyValueStorage {
  try {
    const k = "__musiclab_probe";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return memoryStorage(); // private browsing / storage blocked
  }
}

export const progressStore: ProgressStore = createLocalProgressStore(browserStorage());

export const env = {
  labId: import.meta.env.VITE_LAB_ID ?? "music",
  atlasUrl: import.meta.env.VITE_ATLAS_URL ?? "https://www.roadschoolatlas.com",
  // Reserved for the Supabase ProgressStore; intentionally unused today.
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
};

/** Small UI preferences (not progress). */
export const prefs = {
  get: (k: string) => {
    try { return window.localStorage.getItem("musiclab." + k); } catch { return null; }
  },
  set: (k: string, v: string) => {
    try { window.localStorage.setItem("musiclab." + k, v); } catch { /* ignore */ }
  },
};
