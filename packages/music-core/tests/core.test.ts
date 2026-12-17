import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EXPERIMENTS, TIERS, isSlug, gradeAnswer, toAttempt, nextMastery, levelFromMastery,
  createLocalProgressStore, memoryStorage, intervalById, etErrorCents, PYTHAGOREAN_COMMA,
  diatonicChord, lcm, noteMs, playCues, type AudioContextLike,
} from "../src/index.ts";

test("mastery EMA matches the v1 DB trigger", () => {
  let m = { mastery_score: 0, streak: 0 };
  m = nextMastery(m, true, false); assert.deepEqual(m, { mastery_score: 20, streak: 1 });
  m = nextMastery(m, true, false); assert.deepEqual(m, { mastery_score: 36, streak: 2 });
  m = nextMastery(m, true, true);  assert.deepEqual(m, { mastery_score: 41, streak: 0 }); // 28.8 + 12 = 40.8
  m = nextMastery(m, false, false); assert.deepEqual(m, { mastery_score: 33, streak: 0 }); // 32.8
  assert.equal(levelFromMastery(49), 0);
  assert.equal(levelFromMastery(50), 1);
  assert.equal(levelFromMastery(80), 2);
});

test("local ProgressStore records attempts and mastery per explorer + skill", async () => {
  const store = createLocalProgressStore(memoryStorage(), () => new Date("2026-12-17T00:00:00Z"));
  const kid = await store.createGuestExplorer("  Ada  ");
  assert.equal(kid.display_name, "Ada");
  assert.equal((await store.listExplorers()).length, 1);

  const p = EXPERIMENTS[0].generate("elementary", 0, 42);
  const row1 = await store.recordAttempt(toAttempt(p, kid.explorer_id, p.solve.exact, false));
  assert.equal(row1.mastery_score, 20);
  assert.equal(row1.streak, 1);
  const row2 = await store.recordAttempt(toAttempt(p, kid.explorer_id, p.solve.exact + 1, false));
  assert.equal(row2.mastery_score, 16);
  assert.equal(row2.streak, 0);
  assert.equal(row2.attempts, 2);
  assert.equal((await store.getMastery(kid.explorer_id)).length, 1);
  assert.equal((await store.getMastery("someone-else")).length, 0);

  const bad = { ...toAttempt(p, kid.explorer_id, 1, false), skill_id: "Music Lab!" };
  await assert.rejects(store.recordAttempt(bad), /bad skill_id/);
});

test("every experiment x tier x level x seed produces a well-formed problem", () => {
  for (const ex of EXPERIMENTS) {
    assert.ok(isSlug(ex.id) && isSlug(ex.skillId), ex.id);
    for (const tier of TIERS)
      for (const level of [0, 1, 2] as const)
        for (let seed = 1; seed <= 60; seed++) {
          const p = ex.generate(tier, level, seed);
          const tag = `${ex.id}/${tier}/${level}/${seed}`;
          assert.ok(p.solve.equation.includes("[ ? ]"), tag + " equation blank");
          assert.ok(Number.isFinite(p.solve.exact), tag + " exact");
          assert.ok(p.solve.exact >= p.solve.input.min && p.solve.exact <= p.solve.input.max, `${tag} exact ${p.solve.exact} outside input range`);
          assert.equal(p.think.choices.filter(c => c.correct).length, 1, tag + " one correct choice");
          assert.equal(new Set(p.think.choices.map(c => c.label)).size, p.think.choices.length, tag + " duplicate choice labels");
          assert.equal(p.idea.facts.length, 3, tag);
          assert.ok(gradeAnswer(p, p.solve.exact).passed, tag + " exact answer passes");
          const off = p.solve.exact * 1.2 + 1;
          assert.ok(!gradeAnswer(p, off).passed, tag + " wrong answer fails");
          if (p.solve.tolerancePct === 0) assert.ok(Number.isInteger(p.solve.exact), tag + " exact-match answers are whole numbers");
          assert.ok(ex.answerCue(p, p.solve.exact).length > 0, tag + " answer cue");
          // same seed -> same problem (needed to rebuild from params_json)
          assert.deepEqual(ex.generate(tier, level, seed).params, p.params, tag + " deterministic");
        }
  }
});

test("acoustics and rhythm math", () => {
  assert.ok(Math.abs(etErrorCents(intervalById("fifth")) - 1.955) < 0.001);
  assert.ok(Math.abs(etErrorCents(intervalById("major-third")) + 13.686) < 0.001);
  assert.ok(Math.abs(PYTHAGOREAN_COMMA - 1.013643) < 1e-6);
  assert.equal(lcm(4, 6), 12);
  assert.equal(noteMs(120, 1 / 4), 500);
  assert.equal(noteMs(120, 3 / 16), 375);
});

test("ported theory engine still works", () => {
  assert.equal(diatonicChord("C", 5).symbol, "G");
  assert.equal(diatonicChord("G", 2).symbol, "Am");
  assert.equal(diatonicChord("F", 7).symbol, "E\u00b0");
});

test("player schedules every hit on the audio clock", () => {
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = () => ({ connect() {}, disconnect() {} });
  const started: number[] = [];
  const src = () => ({ ...node(), start(t?: number) { started.push(t ?? 0); }, stop() {} });
  const ctx: AudioContextLike = {
    currentTime: 1, sampleRate: 8000, destination: {},
    createOscillator: () => ({ ...src(), type: "sine", frequency: param() }),
    createGain: () => ({ ...node(), gain: param() }),
    createBufferSource: () => ({ ...src(), buffer: null }),
    createBuffer: (_c, len) => ({ getChannelData: () => new Float32Array(len) }),
  };
  const pb = playCues(ctx, [{ kind: "rhythm", bpm: 120, steps: 16, bars: 2, voices: [{ voice: "kick", hits: [0, 8] }, { voice: "snare", hits: [4, 12] }] }]);
  assert.equal(pb.events.length, 8);
  assert.equal(started.length, 8);
  assert.ok(Math.abs(pb.events[1].time - pb.events[0].time - 0.5) < 1e-9); // step 4 at 120 BPM = one beat
  assert.ok(pb.endTime > pb.startTime);
});
