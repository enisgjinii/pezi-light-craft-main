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
    return new THREE.TubeGeometry(curve, 64, radius, 8, false);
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

  return (
    <group name="pezi-plug-supply">
      <mesh position={grommet.position} rotation={[Math.PI / 2, 0, 0]} castShadow={false}>
        <cylinderGeometry args={[grommet.radius, grommet.radius * 0.82, radius * 2.2, 12]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.72} metalness={0.18} />
      </mesh>
      <mesh geometry={geometry} castShadow={false} receiveShadow={false}>
        <meshStandardMaterial color="#1c1c1c" roughness={0.9} metalness={0.04} />
      </mesh>
      <group ref={plugRef}>
        <mesh castShadow={false} position={[0, 0, head.body[2] * 0.12]}>
          <boxGeometry args={head.body} />
          <meshStandardMaterial color="#d8d8d4" roughness={0.55} metalness={0.12} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            castShadow={false}
            position={[side * head.body[0] * 0.22, 0, head.body[2] * 0.62]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[radius * 0.55, radius * 0.55, head.body[2] * 0.55, 8]} />
            <meshStandardMaterial color="#c4c4c0" roughness={0.35} metalness={0.55} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function BatterySupply({ dims }: { dims: SignDimensions }) {
  const pose = batteryCompartmentPose(dims);
  const [packW, packH, packD] = pose.size;
  const cellGap = pose.cellRadius * 2.35;

  return (
    <group name="pezi-battery-supply" position={pose.position}>
      <mesh castShadow={false} receiveShadow={false}>
        <boxGeometry args={[packW, packH, packD]} />
        <meshStandardMaterial color="#3d3d3d" roughness={0.88} metalness={0.08} />
      </mesh>
      {[-1, 0, 1].map((slot) => (
        <mesh
          key={slot}
          castShadow={false}
          position={[slot * cellGap, 0, packD * 0.42]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[pose.cellRadius, pose.cellRadius, pose.cellLength, 10]} />
          <meshStandardMaterial color="#4a4a4a" roughness={0.62} metalness={0.22} />
        </mesh>
      ))}
    </group>
  );
}
