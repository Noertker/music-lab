/* sceneStore.ts — external store that bridges React state into the memoized
 * WebGPU canvas. The <Canvas> never re-renders or remounts; scene components
 * read this with useSyncExternalStore (Adventure Lab pattern). */

import type { PlayedEvent } from "@music-lab/core";

export type Graphics = "low" | "high";

export type SceneConfig = {
  experimentId: string;
  params: Record<string, number | string | boolean>;
  value: number;
  graphics: Graphics;
  /** Latest playback, so visuals can hit in time with the audio clock. */
  playback: { startTime: number; endTime: number; events: PlayedEvent[]; nonce: number } | null;
};

class SceneStore {
  private config: SceneConfig = {
    experimentId: "music.beat-wheel",
    params: {},
    value: 0,
    graphics: "low",
    playback: null,
  };
  private listeners = new Set<() => void>();

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getSnapshot = () => this.config;

  update(patch: Partial<SceneConfig>) {
    const next = { ...this.config, ...patch };
    const prev = this.config;
    if (
      next.experimentId === prev.experimentId &&
      next.params === prev.params &&
      next.value === prev.value &&
      next.graphics === prev.graphics &&
      next.playback === prev.playback
    )
      return;
    this.config = next;
    this.listeners.forEach(fn => fn());
  }

  /** Pointer drag rotates the scene; kept out of React state on purpose. */
  orbit = { yaw: 0, pitch: 0, dragging: false, lastX: 0, lastY: 0 };
}

export const sceneStore = new SceneStore();
