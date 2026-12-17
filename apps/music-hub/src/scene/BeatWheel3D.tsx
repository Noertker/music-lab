import { useMemo, useRef, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three/webgpu";
import { sceneStore } from "../sceneStore";
import { useFiredEvents, playbackClock } from "./audioSync";
import { COLORS, wheelModel, type Seg } from "./models";

const TAU = Math.PI * 2;
/** Fraction of the wheel -> angle, starting at 12 o'clock and going clockwise. */
const angleAt = (f: number) => Math.PI / 2 - TAU * f;

function Arc({ radius, seg, tube, detail }: { radius: number; seg: Seg; tube: number; detail: number }) {
  const gap = 0.004;
  const start = seg.start + gap;
  const end = Math.max(start + 0.001, seg.end - gap);
  const len = end - start;
  return (
    <mesh rotation={[0, 0, angleAt(end)]}>
      <torusGeometry args={[radius, tube, 8, Math.max(4, Math.ceil(detail * len)), TAU * len]} />
      <meshStandardMaterial color={seg.color} emissive={seg.color} emissiveIntensity={0.28} roughness={0.45} />
    </mesh>
  );
}

export function BeatWheel3D() {
  const cfg = useSyncExternalStore(sceneStore.subscribe, sceneStore.getSnapshot);
  const model = useMemo(() => wheelModel(cfg.params, cfg.value), [cfg.params, cfg.value]);
  const high = cfg.graphics === "high";
  const detail = high ? 160 : 56;

  const needle = useRef<THREE.Group>(null);
  const hub = useRef<THREE.Mesh>(null);
  const outerGlow = useRef<THREE.Mesh>(null);
  const flash = useRef({ hub: 0, ring: 0 });
  const fired = useFiredEvents();
  const idle = useRef(0);

  useFrame((_, dt) => {
    for (const ev of fired(cfg)) {
      if (ev.voice === "kick" || ev.voice === "accent") flash.current.hub = 1;
      else flash.current.ring = 1;
    }
    const clock = playbackClock(cfg);
    let frac: number;
    if (clock.playing) frac = (clock.t / model.loopSeconds) % 1;
    else {
      idle.current += dt / (model.loopSeconds * 2);
      frac = idle.current % 1;
    }
    if (needle.current) needle.current.rotation.z = angleAt(frac);

    flash.current.hub = Math.max(0, flash.current.hub - dt * 5);
    flash.current.ring = Math.max(0, flash.current.ring - dt * 6);
    if (hub.current) {
      const s = 1 + flash.current.hub * 0.45;
      hub.current.scale.setScalar(s);
      (hub.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + flash.current.hub * 2;
    }
    if (outerGlow.current) {
      (outerGlow.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.05 + flash.current.ring * 1.2;
    }
  });

  return (
    <group rotation={[-0.32, 0, 0]}>
      {model.rings.map((ring, ri) => (
        <group key={ri}>
          {ring.segs.map((seg, si) => (
            <Arc key={si} radius={ring.radius} seg={seg} tube={ri === 0 ? 0.2 : 0.16} detail={detail} />
          ))}
          {ring.ticks.map((t, ti) => {
            const a = angleAt(t.at);
            return (
              <mesh key={ti} position={[Math.cos(a) * ring.radius, Math.sin(a) * ring.radius, 0.22]}>
                <sphereGeometry args={[0.09, high ? 16 : 8, high ? 12 : 6]} />
                <meshStandardMaterial color={t.color} emissive={t.color} emissiveIntensity={0.6} />
              </mesh>
            );
          })}
        </group>
      ))}

      {/* glow halo that pulses on snares / clicks / tones */}
      <mesh ref={outerGlow}>
        <torusGeometry args={[3.55, 0.03, 6, high ? 128 : 48]} />
        <meshStandardMaterial color={COLORS.cyan} emissive={COLORS.cyan} emissiveIntensity={0.05} />
      </mesh>

      {/* hub thumps on kicks */}
      <mesh ref={hub} position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.55, 0.55, 0.25, high ? 48 : 20]} />
        <meshStandardMaterial color={COLORS.orange} emissive={COLORS.orange} emissiveIntensity={0.3} roughness={0.35} />
      </mesh>

      {/* the play head */}
      <group ref={needle} position={[0, 0, 0.3]}>
        <mesh position={[1.85, 0, 0]}>
          <boxGeometry args={[3.7, 0.07, 0.07]} />
          <meshStandardMaterial color={COLORS.white} emissive={COLORS.white} emissiveIntensity={0.5} />
        </mesh>
      </group>
    </group>
  );
}
