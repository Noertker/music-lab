/* @music-lab/core — everything Music Lab knows about music, with no UI and no
 * platform code. Shared by the web app today and an Expo app later. */

export * from "./theory.ts";
export * from "./acoustics.ts";
export * from "./rhythm.ts";
export * from "./random.ts";
export * from "./problems/types.ts";
export * from "./problems/grade.ts";
export { beatWheel, TEMPO_NOTES } from "./problems/beatWheel.ts";
export { singingString } from "./problems/singingString.ts";
export * from "./progress/contract.ts";
export * from "./progress/mastery.ts";
export * from "./progress/localStore.ts";
export * from "./audio/player.ts";
export * from "./diagrams.ts";
export * from "./demoSong.ts";

import { beatWheel } from "./problems/beatWheel.ts";
import { singingString } from "./problems/singingString.ts";
import type { Experiment } from "./problems/types.ts";

export const EXPERIMENTS: Experiment[] = [beatWheel, singingString];
export const experimentById = (id: string) => EXPERIMENTS.find(e => e.id === id) ?? EXPERIMENTS[0];
