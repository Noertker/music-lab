/* audioSync.ts — lets 3D components react on the exact audio-clock time a hit sounds. */

import { useRef } from "react";
import type { PlayedEvent } from "@music-lab/core";
import type { SceneConfig } from "../sceneStore";
import { audioNow } from "../audio/webAudio";

/** Returns a function to call once per frame; it yields the events that just sounded. */
export function useFiredEvents() {
  const cursor = useRef({ nonce: -1, idx: 0 });
  return (cfg: SceneConfig): PlayedEvent[] => {
    const pb = cfg.playback;
    if (!pb) return [];
    if (pb.nonce !== cursor.current.nonce) cursor.current = { nonce: pb.nonce, idx: 0 };
    const now = audioNow();
    const out: PlayedEvent[] = [];
    while (cursor.current.idx < pb.events.length && pb.events[cursor.current.idx].time <= now) {
      out.push(pb.events[cursor.current.idx]);
      cursor.current.idx++;
    }
    return out;
  };
}

/** True while a playback is sounding; also gives seconds since it started. */
export function playbackClock(cfg: SceneConfig) {
  const pb = cfg.playback;
  const now = audioNow();
  if (!pb || now < pb.startTime || now > pb.endTime) return { playing: false, t: 0 };
  return { playing: true, t: now - pb.startTime };
}
