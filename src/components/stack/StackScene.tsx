import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { StackModel, placePanels } from "./StackModel";
import { useStack } from "@/store/stack";
import { registerViewport } from "@/lib/stack/viewport";
import { useIsMobile } from "@/hooks/use-mobile";

function ViewportBridge() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    registerViewport({ gl, scene, camera });
    return () => registerViewport({ gl: null, scene: null, camera: null });
  }, [gl, scene, camera]);
  return null;
}

function CameraRig({ height, width, mobile }: { height: number; width: number; mobile: boolean }) {
  const { camera } = useThree();
  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    const fov = (persp.fov * Math.PI) / 180;
    const aspect = persp.aspect || 1;
    // Fit both the stack height and the widest panel inside the frustum.
    const fitHeight = (height * 0.62) / Math.tan(fov / 2);
    const fitWidth = (width * 0.62) / (Math.tan(fov / 2) * aspect);
    const distance = Math.max(3.4, fitHeight, fitWidth) * (mobile ? 1.25 : 1.12);
    camera.position.set(distance * 0.45, height * 0.62, distance);
    camera.lookAt(0, height * 0.52, 0);
    camera.updateProjectionMatrix();
  }, [camera, height, width, mobile]);
  return null;
}

export function StackScene() {
  const panels = useStack((s) => s.panels);
  const lightOn = useStack((s) => s.lightOn);
  const power = useStack((s) => s.power);
  const background = useStack((s) => s.background);

  const mobile = useIsMobile();
  const night = background === "night";
  const { totalHeight, maxWidth } = useMemo(() => placePanels(panels), [panels]);

  return (
    <Canvas
      shadows={!mobile}
      dpr={[1, mobile ? 1.5 : 2]}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" }}
      camera={{ fov: mobile ? 45 : 38, near: 0.05, far: 200 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
      }}
    >
      <color attach="background" args={[night ? "#0a0c11" : "#eceef3"]} />
      <fog attach="fog" args={[night ? "#0a0c11" : "#eceef3", totalHeight * 3, totalHeight * 10]} />

      <ViewportBridge />
      <CameraRig height={totalHeight} width={maxWidth} mobile={mobile} />

      <ambientLight intensity={night ? 0.1 : 0.7} />
      <directionalLight
        castShadow={!mobile}
        position={[4, 8, 6]}
        intensity={night ? 0.3 : 2}
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-5, 3, -4]} intensity={night ? 0.15 : 0.5} />

      <Suspense fallback={null}>
        <StackModel panels={panels} lightOn={lightOn} night={night} power={power} />
        <Environment preset={night ? "night" : "city"} />
      </Suspense>

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[30, 48]} />
        <meshStandardMaterial color={night ? "#0d1016" : "#e0e3e9"} roughness={0.95} />
      </mesh>
      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={night ? 0.55 : 0.35}
        scale={12}
        blur={2.4}
        far={6}
        frames={1}
      />

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        target={[0, totalHeight * 0.52, 0]}
        minDistance={2}
        maxDistance={Math.max(12, totalHeight * 4)}
        minPolarAngle={Math.PI * 0.12}
        maxPolarAngle={Math.PI * 0.54}
        zoomSpeed={0.7}
      />
    </Canvas>
  );
}

/** Client-only wrapper with WebGL capability fallback. */
export function StackStage() {
  const [state, setState] = useState<"checking" | "ok" | "failed">("checking");

  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const ok = Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
      setState(ok ? "ok" : "failed");
    } catch {
      setState("failed");
    }
  }, []);

  if (state === "checking") {
    return <div className="cfg-stage__msg">Preparing preview…</div>;
  }
  if (state === "failed") {
    return (
      <div className="cfg-stage__msg">
        <p className="font-medium">3D preview unavailable</p>
        <p className="max-w-xs text-xs">
          Your browser could not start WebGL. All configuration options stay fully usable.
        </p>
      </div>
    );
  }
  return <StackScene />;
}
