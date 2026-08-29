import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { SignDimensions } from "@/config/sizes";
import { SCENE_UNITS_PER_CM } from "@/config/sizes";
import type { PowerType } from "@/config/product";
import {
  plugCableCurve,
  plugCableRadius,
  plugGrommetPose,
  plugHeadPose,
  portableBackPose,
} from "@/lib/configurator/powerSupply";

interface Props {
  dims: SignDimensions;
  powerType: PowerType;
}

const CABLE_COLOR = "#1a1a1a";
const CABLE_SHEEN = "#2e2e2e";
const PLUG_BODY = "#eceae4";
const PLUG_PIN = "#b8b4ac";
const USB_SHELL = "#2a2a2a";
const USB_RECESS = "#111111";
const USB_CONTACTS = "#c9c9c6";
const BUTTON_GOLD = "#c9a227";

/**
 * One stack-level power accessory, parented to the base lamp so it travels
 * with the housing. Plug-in and portable are mutually exclusive — switching
 * unmounts the other tree immediately (no leftover tube, shadow, or light).
 */
export function BasePowerSupply({ dims, powerType }: Props) {
  return (
    <group name="pezi-power-supply">
      {powerType === "plug" ? <PlugInSupply dims={dims} /> : <PortableSupply dims={dims} />}
    </group>
  );
}

function PlugInSupply({ dims }: { dims: SignDimensions }) {
  const radius = plugCableRadius(dims);
  const grommet = plugGrommetPose(dims);
  const head = plugHeadPose(dims);
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      plugCableCurve(dims).map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    // 16 radial segments keep the slimmer cord reading as round rather than faceted.
    return new THREE.TubeGeometry(curve, 96, radius, 16, false);
  }, [dims, radius]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const plugRef = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const group = plugRef.current;
    if (!group) return;
    const pose = plugHeadPose(dims);
    const origin = new THREE.Vector3(...pose.position);
    const target = origin.clone().add(new THREE.Vector3(...pose.tangent));
    group.position.copy(origin);
    group.lookAt(target);
  }, [dims]);

  const [bodyW, bodyH, bodyD] = head.body;

  return (
    <group name="pezi-plug-supply">
      {/* Rubber grommet + strain relief where cable exits the housing */}
      <mesh position={grommet.position} rotation={[Math.PI / 2, 0, 0]} castShadow={false}>
        <cylinderGeometry args={[grommet.radius, grommet.radius * 0.88, radius * 2.6, 16]} />
        <meshStandardMaterial color="#1f1f1f" roughness={0.82} metalness={0.06} />
      </mesh>
      <mesh position={grommet.position} rotation={[Math.PI / 2, 0, 0]} castShadow={false}>
        <torusGeometry args={[grommet.radius * 0.92, radius * 0.35, 8, 16]} />
        <meshStandardMaterial color="#3a3a3a" roughness={0.74} metalness={0.1} />
      </mesh>

      {/* Mains cable */}
      <mesh geometry={geometry} castShadow receiveShadow={false}>
        <meshStandardMaterial color={CABLE_COLOR} roughness={0.78} metalness={0.08} />
      </mesh>

      {/* EU-style mains plug */}
      <group ref={plugRef}>
        <mesh castShadow={false} position={[0, 0, bodyD * 0.08]}>
          <boxGeometry args={[bodyW, bodyH, bodyD]} />
          <meshStandardMaterial color={PLUG_BODY} roughness={0.48} metalness={0.06} />
        </mesh>
        <mesh castShadow={false} position={[0, bodyH * 0.38, bodyD * 0.42]}>
          <boxGeometry args={[bodyW * 0.72, bodyH * 0.22, bodyD * 0.28]} />
          <meshStandardMaterial color="#d8d6d0" roughness={0.55} metalness={0.04} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            castShadow={false}
            position={[side * head.pinSpan, bodyH * 0.08, bodyD * 0.72]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[head.pinRadius, head.pinRadius * 0.92, bodyD * 0.62, 12]} />
            <meshStandardMaterial color={PLUG_PIN} roughness={0.28} metalness={0.72} />
          </mesh>
        ))}
        {/* Cable ferrule where wire enters the plug body */}
        <mesh castShadow={false} position={[0, -bodyH * 0.28, -bodyD * 0.08]}>
          <cylinderGeometry args={[radius * 1.15, radius * 1.15, bodyH * 0.35, 10]} />
          <meshStandardMaterial color={CABLE_SHEEN} roughness={0.65} metalness={0.12} />
        </mesh>
      </group>
    </group>
  );
}

/** Portable back: USB-C port + 1 cm gold power button. */
function PortableSupply({ dims }: { dims: SignDimensions }) {
  const pose = portableBackPose(dims);
  const buttonRadius = SCENE_UNITS_PER_CM * 0.5; // 1 cm diameter
  const [portW, portH, portD] = pose.portSize;

  return (
    <group name="pezi-portable-supply">
      <group position={pose.portPosition}>
        <mesh castShadow={false} receiveShadow={false}>
          <boxGeometry args={[portW * 1.35, portH * 1.8, portD * 0.55]} />
          <meshStandardMaterial color={USB_SHELL} roughness={0.72} metalness={0.18} />
        </mesh>
        <mesh castShadow={false} position={[0, 0, -portD * 0.12]}>
          <boxGeometry args={[portW, portH, portD]} />
          <meshStandardMaterial color={USB_RECESS} roughness={0.88} metalness={0.08} />
        </mesh>
        <mesh castShadow={false} position={[0, 0, -portD * 0.02]}>
          <boxGeometry args={[portW * 0.72, portH * 0.28, portD * 0.35]} />
          <meshStandardMaterial color={USB_CONTACTS} roughness={0.35} metalness={0.55} />
        </mesh>
      </group>

      <mesh castShadow={false} position={pose.buttonPosition} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[buttonRadius, buttonRadius, pose.buttonDepth, 24]} />
        <meshStandardMaterial color={BUTTON_GOLD} roughness={0.32} metalness={0.72} />
      </mesh>
    </group>
  );
}
