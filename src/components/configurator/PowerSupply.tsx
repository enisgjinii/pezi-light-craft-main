import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { SignDimensions } from "@/config/sizes";
import type { PowerType } from "@/config/product";
import {
  batteryCompartmentPose,
  plugCableCurve,
  plugCableRadius,
  plugGrommetPose,
  plugHeadPose,
} from "@/lib/configurator/powerSupply";

interface Props {
  dims: SignDimensions;
  powerType: PowerType;
}

const CABLE_COLOR = "#1a1a1a";
const CABLE_SHEEN = "#2e2e2e";
const PLUG_BODY = "#eceae4";
const PLUG_PIN = "#b8b4ac";
const BATTERY_HOUSING = "#2f2f2f";
const BATTERY_DOOR = "#454545";
const BATTERY_CELL = "#5a5a58";
const BATTERY_CAP = "#c9a227";

/**
 * One stack-level power accessory, parented to the base lamp so it travels
 * with the housing. Plug-in and battery are mutually exclusive — switching
 * unmounts the other tree immediately (no leftover tube, shadow, or light).
 */
export function BasePowerSupply({ dims, powerType }: Props) {
  return (
    <group name="pezi-power-supply">
      {powerType === "plug" ? <PlugInSupply dims={dims} /> : <BatterySupply dims={dims} />}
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
    return new THREE.TubeGeometry(curve, 72, radius, 10, false);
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

function BatterySupply({ dims }: { dims: SignDimensions }) {
  const pose = batteryCompartmentPose(dims);
  const [packW, packH, packD] = pose.size;
  const cellGap = pose.cellRadius * 2.45;

  return (
    <group name="pezi-battery-supply" position={pose.position}>
      {/* Recessed housing shell */}
      <mesh castShadow={false} receiveShadow={false}>
        <boxGeometry args={[packW * 1.06, packH * 1.08, packD]} />
        <meshStandardMaterial color={BATTERY_HOUSING} roughness={0.9} metalness={0.05} />
      </mesh>

      {/* Hinged door lip */}
      <mesh castShadow={false} position={[0, packH * 0.42, -packD * 0.5 - pose.doorInset * 0.35]}>
        <boxGeometry args={[packW * 0.96, packH * 0.12, pose.doorInset]} />
        <meshStandardMaterial color={BATTERY_DOOR} roughness={0.76} metalness={0.12} />
      </mesh>

      {/* Three AA cells */}
      {[-1, 0, 1].map((slot) => (
        <group key={slot} position={[slot * cellGap, 0, packD * 0.08]}>
          <mesh castShadow={false} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[pose.cellRadius, pose.cellRadius, pose.cellLength, 14]} />
            <meshStandardMaterial color={BATTERY_CELL} roughness={0.58} metalness={0.18} />
          </mesh>
          <mesh castShadow={false} position={[0, pose.cellLength * 0.44, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry
              args={[pose.cellRadius * 0.88, pose.cellRadius * 0.88, pose.cellLength * 0.14, 12]}
            />
            <meshStandardMaterial color={BATTERY_CAP} roughness={0.35} metalness={0.55} />
          </mesh>
          {slot === 0 ? (
            <mesh castShadow={false} position={[0, -pose.cellLength * 0.38, packD * 0.22]}>
              <boxGeometry args={[pose.cellRadius * 0.5, pose.cellRadius * 0.35, packD * 0.08]} />
              <meshStandardMaterial color="#6b6b6b" roughness={0.7} metalness={0.1} />
            </mesh>
          ) : null}
        </group>
      ))}
    </group>
  );
}
