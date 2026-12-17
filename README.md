# 🎵 Music Lab

**See & hear the math of music.** Part of the **Roadschool Atlas** suite of interactive 3D learning labs,
alongside [Adventure Lab](https://noertker.github.io/adventure-lab/) and Financial Lab.

Music Lab combines the early-lesson charm of **Jam-Bot** (`TheCreativeLearningLab/jam-bot-web`) with the
**Music Theory Visualizer** (`Noertker/MusicTheoryApp`). Every answer a student enters reshapes the 3D
WebGPU scene *and* the live Web Audio sound at the same time.

## Experiments

| Experiment | `experiment_id` | `skill_id` | Elementary | Middle | High | College |
|---|---|---|---|---|---|---|
| 🥁 Beat Wheel | `music.beat-wheel` | `music.rhythm-fractions` | how many small notes fill a big one | finish a 4/4 bar | polyrhythms & LCM | BPM → milliseconds |
| 🎻 Singing String | `music.singing-string` | `music.interval-ratios` | half the string = octave | interval ratios (3:2, 4:3, 5:4) | harmonics & beat frequency | equal temperament vs pure ratios, in cents |

Each problem is generated from a seed and scaled to the explorer's mastery (three difficulty bands inside each tier).
The walkthrough is one card: **1. Idea → 2. Think → 3. Solve & Play!**, with the 3D view keeping most of the screen.

Planned next: Twelve-Step Spiral (`music.frequency-ratios`), Chord Stacker (`music.chord-building`),
Wave Mixer (`music.timbre-harmonics`), and the Jam Session capstone (`music.scale-degrees`).

## Layout

```
packages/music-core/   @music-lab/core: pure TypeScript, no UI, no platform code
  src/theory.ts          chords, voicings, scales, song model (ported from MusicTheoryApp)
  src/acoustics.ts       frequencies, ratios, cents, harmonics, beats
  src/rhythm.ts          fractions, polyrhythms, tempo math, Jam-Bot step grids
  src/problems/          parametric problem generators per experiment and tier
  src/progress/          Suite Contract v1 types, mastery rule, local ProgressStore
  src/audio/player.ts    plays SoundCues on any Web-Audio-shaped context
  tests/                 node:test, no dependencies
apps/music-hub/        the web app (React 19 + Vite + @threegpu/fiber + three/webgpu)
  src/audio/webAudio.ts  browser audio backend (Jam-Bot's kick/snare samples in public/samples)
  src/scene/             static WebGPU canvas + useSyncExternalStore bridge, 3D experiments
  src/ui/                walkthrough card, Who's playing?, Inspector
  src/progress.ts        the one place the app picks where progress is saved
```

### Expo-ready by design

`@music-lab/core` has no web, DOM, or React dependencies, so an Expo app can import it unchanged.
To add `apps/music-expo` later, only three platform pieces need native versions:

| Piece | Web (today) | Expo |
|---|---|---|
| Audio backend | `AudioContext` → `playCues()` | `react-native-audio-api` `AudioContext` → the same `playCues()` |
| Progress storage | `window.localStorage` | `@react-native-async-storage/async-storage` (same `KeyValueStorage` shape) |
| 3D | `@threegpu/fiber` on WebGPU | `@threegpu/fiber` on `react-native-webgpu` |

Core sources import each other with `.ts` extensions so they run directly in Node (tests), Vite, and Metro.

## Roadschool Atlas Suite Contract (v1)

- `lab_id`: `"music"`. Slugs match `^[a-z0-9][a-z0-9_.-]{0,63}$` (checked by `validateAttempt`).
- Every graded answer becomes the exact v1 attempt payload:
  `{ explorer_id, lab_id, experiment_id, skill_id, tier, params_json, user_answer, exact_answer, error_pct, used_hint, passed }`.
- Mastery mirrors the DB trigger: `value = passed ? (used_hint ? 60 : 100) : 0`,
  `mastery_score = round(0.8 * prev + 0.2 * value)`, and `streak` counts hint-free passes.
- **Supabase is not live yet, so nothing writes to it.** Progress is saved for Guest Explorers on the device
  (`createLocalProgressStore`). When `lab_problem_attempts` ships, swap the store in `apps/music-hub/src/progress.ts`;
  `listExplorers`, `recordAttempt`, and `getMastery` keep the same signatures.
- Local mastery is tracked per explorer + skill (not per tier). Adjust if the shared `lab_skill_mastery` table keys differently.

Optional env vars (see `.env.example`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_LAB_ID=music`,
`VITE_ATLAS_URL=https://www.roadschoolatlas.com`.

## Develop

```bash
npm install --legacy-peer-deps   # same as Adventure Lab
npm run dev                      # http://localhost:5191
npm test                         # core tests (Node 22.18+ runs .ts directly)
npm run build                    # typecheck + production build to apps/music-hub/dist
```

`@threegpu/fiber` is pinned to exactly `0.1.0`. `vite.config.ts` uses `base: "./"`, so the build runs from any
static path. Pushing to `main` tests, builds, and deploys to GitHub Pages (enable Pages → "GitHub Actions" once in repo settings).

**Graphics: Low / High.** Low renders at 1× pixel density with lighter geometry and is the default on machines
with 4 or fewer cores or no WebGPU. On browsers without WebGPU, `three/webgpu` falls back to WebGL2.
