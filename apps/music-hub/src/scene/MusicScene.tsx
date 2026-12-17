import React, { Component, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Canvas } from "@threegpu/fiber";
import * as THREE from "three/webgpu";
import { sceneStore } from "../sceneStore";
import { BeatWheel3D } from "./BeatWheel3D";
import { StringWave3D } from "./StringWave3D";

function SceneContent() {
  const cfg = useSyncExternalStore(sceneStore.subscribe, sceneStore.getSnapshot);
  const root = useRef<THREE.Group>(null);
  const setDpr = useThree(s => s.setDpr);

  // Low = 1x pixels (Chromebook-friendly); High = up to 2x.
  useEffect(() => {
    try {
      setDpr(cfg.graphics === "high" ? Math.min(2, window.devicePixelRatio || 1) : 1);
    } catch {
      /* renderer may not support live DPR changes; geometry detail still drops */
    }
  }, [cfg.graphics, setDpr]);

  useFrame((_, dt) => {
    const g = root.current;
    if (!g) return;
    const o = sceneStore.orbit;
    if (!o.dragging) o.yaw *= Math.exp(-dt * 1.5); // drift back to face the student
    g.rotation.y = o.yaw;
    g.rotation.x = o.pitch;
  });

  return (
    <>
      <color attach="background" args={["#0b1020"]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} />
      <pointLight position={[-5, -2, 6]} intensity={30} color="#818cf8" />
      {/* shift right so the walkthrough card on the left never covers the action */}
      <group ref={root} position={[1.4, 0, 0]}>
        {cfg.experimentId === "music.beat-wheel" ? <BeatWheel3D /> : <StringWave3D />}
      </group>
    </>
  );
}

class WebGPUErrorBoundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { message: error?.message || "The 3D renderer could not start." };
  }
  render() {
    if (this.state.message) {
      return (
        <div className="gpu-fallback">
          <h3>3D view unavailable</h3>
          <p>{this.state.message}</p>
          <p>Sound and all the questions still work. Try Chrome or Edge, or switch Graphics to Low.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

/** Memoized once: React updates flow through sceneStore, never through props. */
const StaticWebGPUCanvas = React.memo(function StaticWebGPUCanvas() {
  return (
    <Canvas
      camera={{ position: [0, 0.4, 10], fov: 45, near: 0.1, far: 200 }}
      dpr={[1, 2]}
      style={{ width: "100%", height: "100%", display: "block" }}
      onCreated={({ gl, size }: { gl: { setSize?: (w: number, h: number, s?: boolean) => void }; size: { width: number; height: number } }) => {
        if (gl && typeof gl.setSize === "function") gl.setSize(size.width, size.height, false);
      }}
    >
      <SceneContent />
    </Canvas>
  );
});

export function MusicScene() {
  const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
  return (
    <div
      className="viewport"
      onPointerDown={e => {
        const o = sceneStore.orbit;
        o.dragging = true;
        o.lastX = e.clientX;
        o.lastY = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        const o = sceneStore.orbit;
        if (!o.dragging) return;
        o.yaw = clamp(o.yaw + (e.clientX - o.lastX) * 0.006, -1.2, 1.2);
        o.pitch = clamp(o.pitch + (e.clientY - o.lastY) * 0.004, -0.6, 0.6);
        o.lastX = e.clientX;
        o.lastY = e.clientY;
      }}
      onPointerUp={e => {
        sceneStore.orbit.dragging = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => void (sceneStore.orbit.dragging = false)}
    >
      <WebGPUErrorBoundary>
        <StaticWebGPUCanvas />
      </WebGPUErrorBoundary>
    </div>
  );
}
