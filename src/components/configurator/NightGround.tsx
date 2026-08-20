import { useMemo } from "react";
import * as THREE from "three";
import { floorSpillOpacity } from "@/lib/configurator/lampLighting";

function createPoolMap() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const gradient = ctx.createRadialGradient(
    size * 0.5,
    size * 0.46,
    size * 0.03,
    size * 0.5,
    size * 0.5,
    size * 0.46,
  );
  gradient.addColorStop(0, "rgba(255, 232, 198, 0.9)");
  gradient.addColorStop(0.2, "rgba(255, 210, 165, 0.45)");
  gradient.addColorStop(0.45, "rgba(255, 185, 135, 0.12)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

interface Props {
  night: boolean;
  lightEnabled: boolean;
  centerX: number;
  stackWidth: number;
  depth: number;
}

/** Soft floor reflection under the emissive stack — no lamps. */
export function NightGround({ night, lightEnabled, centerX, stackWidth, depth }: Props) {
  const poolMap = useMemo(() => (typeof document === "undefined" ? null : createPoolMap()), []);
  const spill = floorSpillOpacity(night, lightEnabled);

  if (!night || spill <= 0 || !poolMap) return null;

  const span = Math.max(stackWidth, depth, 0.3);
  const poolWidth = span * 2.2;
  const poolDepth = span * 1.35;

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[centerX, 0.001, depth * 0.42]}>
      <planeGeometry args={[poolWidth, poolDepth]} />
      <meshBasicMaterial
        map={poolMap}
        transparent
        opacity={spill}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
