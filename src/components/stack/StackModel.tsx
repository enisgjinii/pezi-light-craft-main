import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { FORMATS, STACK_GEOMETRY, STYLES } from "@/config/stack";
import { createPanelTexture } from "@/lib/stack/panelTexture";
import type { StackPanel } from "@/store/stack";

interface Props {
  panels: StackPanel[];
  lightOn: boolean;
  night: boolean;
  power: "battery" | "plug";
}

export interface PlacedPanel {
  panel: StackPanel;
  y: number;
  width: number;
  height: number;
}

/** Bottom-up placement: panels[0] is the top of the stack. */
export function placePanels(panels: StackPanel[]): {
  placed: PlacedPanel[];
  totalHeight: number;
  maxWidth: number;
} {
  const bottomUp = [...panels].reverse();
  let cursor = STACK_GEOMETRY.groundClearance;
  const placed: PlacedPanel[] = bottomUp.map((panel) => {
    const format = FORMATS[panel.format];
    const y = cursor + format.height / 2;
    cursor += format.height + STACK_GEOMETRY.gap;
    return { panel, y, width: format.width, height: format.height };
  });
  const maxWidth = placed.reduce((max, item) => Math.max(max, item.width), 1);
  return { placed, totalHeight: cursor, maxWidth };
}

export function StackModel({ panels, lightOn, night, power }: Props) {
  const { placed, totalHeight } = useMemo(() => placePanels(panels), [panels]);

  return (
    <group name="product-stack">
      {/* Base plate */}
      <mesh position={[0, STACK_GEOMETRY.baseHeight / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.34, 0.4, STACK_GEOMETRY.baseHeight, 32]} />
        <meshStandardMaterial color="#20242c" roughness={0.5} metalness={0.35} />
      </mesh>

      {/* Mounting pole */}
      <mesh position={[0, totalHeight / 2, -STACK_GEOMETRY.depth * 0.7]} castShadow>
        <cylinderGeometry
          args={[STACK_GEOMETRY.poleRadius, STACK_GEOMETRY.poleRadius, totalHeight, 20]}
        />
        <meshStandardMaterial color="#2c313a" roughness={0.45} metalness={0.5} />
      </mesh>

      {placed.map((item) => (
        <Panel key={item.panel.id} item={item} lightOn={lightOn} night={night} />
      ))}

      {power === "plug" && <PowerCable />}
    </group>
  );
}

function Panel({ item, lightOn, night }: { item: PlacedPanel; lightOn: boolean; night: boolean }) {
  const style = STYLES[item.panel.style];
  const aspect = item.width / item.height;

  const face = useMemo(
    () => createPanelTexture({ style, text: item.panel.text, aspect }),
    [style, item.panel.text, aspect],
  );
  const mask = useMemo(
    () => createPanelTexture({ style, text: item.panel.text, aspect, emissiveMask: true }),
    [style, item.panel.text, aspect],
  );

  useEffect(() => () => face.dispose(), [face]);
  useEffect(() => () => mask.dispose(), [mask]);

  const material = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useRef<THREE.PointLight>(null);
  const group = useRef<THREE.Group>(null);

  const targetEmissive = lightOn ? (night ? 1.5 : 0.6) : 0;
  const targetLight = lightOn ? (night ? 1.4 : 0.35) : 0;

  // Snap animation when the panel is added or re-ordered, plus smooth light.
  useFrame((_, delta) => {
    const k = Math.min(1, delta * 7);
    if (material.current) {
      material.current.emissiveIntensity +=
        (targetEmissive - material.current.emissiveIntensity) * k;
    }
    if (glow.current) glow.current.intensity += (targetLight - glow.current.intensity) * k;
    if (group.current) {
      group.current.position.y += (item.y - group.current.position.y) * Math.min(1, delta * 8);
    }
  });

  return (
    <group ref={group} position={[0, item.y, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[item.width, item.height, STACK_GEOMETRY.depth]} />
        <meshStandardMaterial color={style.face} roughness={0.5} metalness={0.1} />
      </mesh>

      {[1, -1].map((side) => (
        <mesh
          key={side}
          position={[0, 0, (STACK_GEOMETRY.depth / 2 + 0.002) * side]}
          rotation={[0, side === 1 ? 0 : Math.PI, 0]}
        >
          <planeGeometry args={[item.width, item.height]} />
          <meshStandardMaterial
            ref={side === 1 ? material : null}
            map={face}
            emissiveMap={mask}
            emissive={new THREE.Color(style.emissive)}
            emissiveIntensity={0}
            roughness={0.55}
            toneMapped={false}
          />
        </mesh>
      ))}

      <pointLight
        ref={glow}
        position={[0, 0, item.height * 1.6]}
        color={style.emissive}
        intensity={0}
        distance={item.width * 2.2}
        decay={2}
      />
    </group>
  );
}

function PowerCable() {
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.1, STACK_GEOMETRY.baseHeight * 0.6, -0.2),
        new THREE.Vector3(0.5, 0.05, -0.5),
        new THREE.Vector3(1.1, 0.03, -0.9),
        new THREE.Vector3(1.9, 0.03, -1.1),
      ]),
    [],
  );

  return (
    <mesh castShadow>
      <tubeGeometry args={[curve, 48, 0.018, 8, false]} />
      <meshStandardMaterial color="#15171c" roughness={0.85} />
    </mesh>
  );
}
