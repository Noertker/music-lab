import type { Song } from "./theory.ts";

/* A song = named parts (each a chord progression in scale degrees) + an
 * arrangement that repeats them. Degrees mean any key works. (From Jam Lab.) */
export const DEMO_SONG: Song = {
  title: "Demo Jam",
  key: "C",
  bpm: 92,
  beatsPerBar: 4,
  parts: {
    A: { name: "Verse", chords: [{ deg: 1, bars: 1 }, { deg: 6, bars: 1 }, { deg: 4, bars: 1 }, { deg: 5, bars: 1 }] },
    B: { name: "Chorus", chords: [{ deg: 1, bars: 1 }, { deg: 5, bars: 1 }, { deg: 6, bars: 1 }, { deg: 4, bars: 1 }] },
    C: { name: "Bridge", chords: [{ deg: 2, bars: 1 }, { deg: 3, bars: 1 }, { deg: 4, bars: 1 }, { deg: 5, bars: 1 }] },
  },
  arrangement: [{ part: "A", repeat: 2 }, { part: "B", repeat: 2 }, { part: "C", repeat: 1 }, { part: "B", repeat: 2 }],
};

/** Arrangement blocks with where each starts in the flattened bar list. */
export function songSegments(song: Song) {
  let start = 0;
  return song.arrangement.map((seg, index) => {
    const part = song.parts[seg.part];
    const count = seg.repeat * part.chords.reduce((x, c) => x + c.bars, 0);
    const out = { name: part.name, part: seg.part, repeat: seg.repeat, start, count, index };
    start += count;
    return out;
  });
}
