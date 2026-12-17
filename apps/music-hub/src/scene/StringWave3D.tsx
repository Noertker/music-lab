import { useMemo, useRef, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three/webgpu";
import { sceneStore } from "../sceneStore";
import { useFiredEvents, playbackClock } from "./audioSync";
import { COLORS, stringModel } from "./models";

const WIDTH = 7; // world units for a full-length string
const X0 = -3.5;
const IDLE_AMP = 0.1;

/** Map audible frequency to a visible wiggle speed (real Hz would just blur). */
const visibleHz = (hz: number) => Math.min(9, Math.max(0.4, 0.8 + 1.6 * Math.log2(hz / 100)));

export function StringWave3D() {
  const cfg = useSyncExternalStore(sceneStore.subscribe, sceneStore.getSnapshot);
  const model = useMemo(() => stringModel(cfg.params, cfg.value), [cfg.params, cfg.value]);
  const high = cfg.graphics === "high";
  const points = high ? 90 : 36;

  const dots = useRef<(THREE.Mesh | null)[][]>([]);
  const amps = useRef<number[]>([]);
  const pulseRefs = useRef<(THREE.Mesh | null)[]>([]);
  const fired = useFiredEvents();
  const clockT = useRef(0);

  const rowY = (i: number) => (model.strings.length - 1) * 0.8 - i * 1.6 + (model.ruler ? 0.6 : 0);

  useFrame((_, dt) => {
    clockT.current += dt;
    const t = clockT.current;
    for (const ev of fired(cfg)) {
      if (ev.voice !== "tone" || ev.hz === undefined) continue;
      model.strings.forEach((s, i) => {
        if (Math.abs(s.hz - ev.hz!) < 0.75) amps.current[i] = 0.7;
      });
    }
    model.strings.forEach((s, i) => {
      const prev = amps.current[i] ?? IDLE_AMP;
      const amp = IDLE_AMP + (prev - IDLE_AMP) * Math.exp(-dt * 1.1);
      amps.current[i] = amp;
      const row = dots.current[i];
      if (!row) return;
      const phase = Math.cos(2 * Math.PI * visibleHz(s.hz) * t);
      const y0 = rowY(i);
      for (let p = 0; p < row.length; p++) {
        const m = row[p];
        if (!m) continue;
        const u = p / (row.length - 1);
        m.position.set(X0 + u * s.len * WIDTH, y0 + amp * Math.sin(s.mode * Math.PI * u) * phase, 0);
      }
    });

    const clock = playbackClock(cfg);
    model.pulses.forEach((pulse, i) => {
      const m = pulseRefs.current[i];
      if (!m) return;
      let level = 0.08;
      if (clock.playing && pulse.rateHz > 0) {
        level = pulse.kind === "beat-envelope"
          ? Math.abs(Math.cos(Math.PI * pulse.rateHz * clock.t)) * 2
          : (clock.t * pulse.rateHz) % 1 < 0.18 ? 2 : 0.08;
      }
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = level;
      m.scale.setScalar(0.8 + level * 0.2);
    });
  });

  const seg = high ? 12 : 6;
  return (
    <group position={[0, 0.2, 0]}>
      {model.strings.map((s, i) => {
        const y = rowY(i);
        return (
          <group key={i}>
            {/* pegs: the fixed ends of the string */}
            <mesh position={[X0 - 0.12, y, 0]}>
              <boxGeometry args={[0.18, 0.7, 0.3]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.6} />
            </mesh>
            <mesh position={[X0 + s.len * WIDTH + 0.12, y, 0]}>
              <boxGeometry args={[0.18, 0.7, 0.3]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.6} />
            </mesh>
            {Array.from({ length: points }, (_, p) => (
              <mesh
                key={p}
                ref={m => {
                  (dots.current[i] ??= [])[p] = m;
                  dots.current[i].length = points;
                }}
                position={[X0 + (p / (points - 1)) * s.len * WIDTH, y, 0]}
              >
                <sphereGeometry args={[s.ghost ? 0.035 : 0.06, seg, seg]} />
                <meshStandardMaterial
                  color={s.color}
                  emissive={s.color}
                  emissiveIntensity={s.ghost ? 0.15 : 0.55}
                  transparent={!!s.ghost}
                  opacity={s.ghost ? 0.5 : 1}
                />
              </mesh>
            ))}
          </group>
        );
      })}

      {model.pulses.map((pulse, i) => (
        <mesh key={pulse.label} ref={m => void (pulseRefs.current[i] = m)} position={[4.4, 0.6 - i * 1.3, 0]}>
          <sphereGeometry args={[0.38, high ? 32 : 14, high ? 24 : 10]} />
          <meshStandardMaterial color={pulse.color} emissive={pulse.color} emissiveIntensity={0.08} />
        </mesh>
      ))}

      {model.ruler && (
        <group position={[0, rowY(model.strings.length - 1) - 1.6, 0]}>
          <mesh>
            <boxGeometry args={[8, 0.06, 0.06]} />
            <meshStandardMaterial color={COLORS.slate} />
          </mesh>
          {model.ruler.markers.map(mk => {
            const r = model.ruler!;
            const x = -4 + (8 * (Math.min(r.max, Math.max(r.min, mk.value)) - r.min)) / (r.max - r.min);
            const isYou = mk.label === "you";
            return (
              <mesh key={mk.label} position={[x, isYou ? 0.35 : 0.2, isYou ? 0.08 : 0]}>
                <boxGeometry args={[isYou ? 0.12 : 0.08, isYou ? 0.7 : 0.45, 0.1]} />
                <meshStandardMaterial color={mk.color} emissive={mk.color} emissiveIntensity={0.7} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
}
