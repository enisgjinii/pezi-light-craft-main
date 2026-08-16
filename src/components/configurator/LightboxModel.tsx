import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { getCountryTheme, type CountryId } from "@/config/countryThemes";
import { SIZES, getSignDimensions, type SizeId } from "@/config/sizes";
import { createSignTexture } from "@/lib/configurator/signTexture";
import type { PowerType } from "@/config/product";
import type { ConfiguratorPanel } from "@/store/configurator";
import { getStackLayout } from "./lightboxLayout";

interface Props {
  panels: ConfiguratorPanel[];
  lightEnabled: boolean;
  night: boolean;
  powerType: PowerType;
  artwork: HTMLImageElement | null;
  animationRevision: number;
}

/**
 * The preview renders only the supplied STL-derived GLB model. It deliberately
 * does not add a procedural face, cable, frame, text mesh, or product fallback.
 */
export function LightboxModel({
  panels,
  lightEnabled,
  night,
  powerType: _powerType,
  artwork,
  animationRevision,
}: Props) {
  const models = useMemo(
    () =>
      panels.map((panel) => {
        const option = SIZES[panel.size];
        const theme = getCountryTheme(panel.country);
        return {
          panel,
          option,
          dims: getSignDimensions(option),
          theme,
          texture: createSignTexture({
            theme,
            text: panel.customText,
            fontScale: panel.fontScale,
            aspect: option.aspect,
            artwork,
          }),
          emissiveTexture: createSignTexture({
            theme,
            text: panel.customText,
            fontScale: panel.fontScale,
            aspect: option.aspect,
            artwork,
            emissiveMask: true,
          }),
        };
      }),
    [artwork, panels],
  );
  useEffect(
    () => () => {
      models.forEach(({ emissiveTexture, texture }) => {
        texture.dispose();
        emissiveTexture.dispose();
      });
    },
    [models],
  );
  return (
    <AssetLightbox
      key={animationRevision}
      models={models}
      lightEnabled={lightEnabled}
      night={night}
    />
  );
}

interface AssetProps {
  models: Array<{
    panel: ConfiguratorPanel;
    option: (typeof SIZES)[SizeId];
    dims: ReturnType<typeof getSignDimensions>;
    theme: ReturnType<typeof getCountryTheme>;
    texture: THREE.Texture;
    emissiveTexture: THREE.Texture;
  }>;
  lightEnabled: boolean;
  night: boolean;
}

const getSkyDropY = (totalHeight: number) => totalHeight + Math.max(totalHeight * 0.75, 1.4);

const PANEL_Y_ROTATION_DEGREES = [-3, 4, -5, 3, -4, 2] as const;
const LAMP_LIGHT_COLOR = "#fff2ce";

function getPanelYRotation(index: number) {
  return THREE.MathUtils.degToRad(PANEL_Y_ROTATION_DEGREES[index] ?? 0);
}

type PositionAnimation = {
  value: THREE.Vector3;
  target: THREE.Vector3;
  velocity: THREE.Vector3;
  phase: "entry" | "reposition" | "settled";
  startAt: number;
};

/** Real converted source mesh. No additional visible geometry is allowed here. */
function AssetLightbox({ models, lightEnabled, night }: AssetProps) {
  const loaded = useGLTF(models.map(({ option }) => option.modelUrl));
  const scenes = (Array.isArray(loaded) ? loaded : [loaded]).map(
    (item) => (item as { scene: THREE.Group }).scene,
  );
  const model = useMemo(
    () =>
      models.map(({ option, dims, theme, texture, emissiveTexture }, index) => {
        const sourceBoundsMm = option.sourceBoundsMm;
        const scene = scenes[index] ?? scenes[0];
        if (!scene) return { clone: new THREE.Group(), dims, theme };
        const clone = scene.clone(true);
        clone.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            object.geometry = withProjectedFaceUvsAndGroups(object.geometry, sourceBoundsMm);
            object.castShadow = true;
            object.receiveShadow = true;
            object.material = [
              new THREE.MeshStandardMaterial({
                color: "#f7f3e9",
                emissive: new THREE.Color("#fff2ce"),
                emissiveIntensity: 0.08,
                roughness: 0.7,
                metalness: 0.01,
              }),
              new THREE.MeshStandardMaterial({
                color: "#ffffff",
                map: texture,
                emissive: new THREE.Color(theme.emissive),
                emissiveMap: emissiveTexture,
                emissiveIntensity: 0.2 * theme.emissiveIntensity,
                roughness: 0.58,
                metalness: 0.02,
              }),
            ];
          }
        });
        return { clone, dims, theme };
      }),
    [models, scenes],
  );

  const animatedPositions = useRef(new Map<string, PositionAnimation>());
  const reducedMotion = useRef(
    typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (event: MediaQueryListEvent) => {
      reducedMotion.current = event.matches;
      if (event.matches) {
        animatedPositions.current.forEach((animation) => {
          animation.value.copy(animation.target);
          animation.velocity.set(0, 0, 0);
          animation.phase = "settled";
        });
      }
    };
    media.addEventListener?.("change", onChange);
    return () => media.removeEventListener?.("change", onChange);
  }, []);

  useFrame(({ clock }, delta) => {
    const { positions, offsets, totalHeight } = getStackLayout(models.map(({ dims }) => dims));
    const active = new Set<string>();
    models.forEach(({ panel }, index) => {
      active.add(panel.id);
      const target = new THREE.Vector3(offsets[index] ?? 0, positions[index] ?? 0, 0);
      let animation = animatedPositions.current.get(panel.id);
      if (!animation) {
        const reduced = reducedMotion.current;
        animation = {
          value: reduced
            ? target.clone()
            : new THREE.Vector3(target.x, getSkyDropY(totalHeight), 0),
          target: target.clone(),
          velocity: new THREE.Vector3(),
          phase: reduced ? "settled" : "entry",
          // panels are ordered top-down, so the last panel lands first.
          startAt: clock.elapsedTime + (models.length - 1 - index) * 0.2,
        };
        animatedPositions.current.set(panel.id, animation);
      } else if (target.distanceTo(animation.target) > 0.0001) {
        animation.target.copy(target);
        if (animation.phase === "settled") {
          animation.phase = "reposition";
        }
      }
      if (reducedMotion.current) {
        animation.value.copy(animation.target);
        animation.velocity.set(0, 0, 0);
        animation.phase = "settled";
      } else if (animation.phase !== "settled" && clock.elapsedTime >= animation.startAt) {
        // A critically damped-ish spring gives a clear drop with a restrained
        // landing bounce, while velocity keeps edits continuous from mid-air.
        const stiffness = animation.phase === "entry" ? 82 : 115;
        const damping = animation.phase === "entry" ? 19 : 22;
        const step = Math.min(delta, 0.033);
        const force = animation.target.clone().sub(animation.value).multiplyScalar(stiffness);
        animation.velocity.add(
          force.add(animation.velocity.clone().multiplyScalar(-damping)).multiplyScalar(step),
        );
        animation.value.add(animation.velocity.clone().multiplyScalar(step));
        if (index === models.length - 1 && animation.value.y < animation.target.y) {
          animation.value.y = animation.target.y;
          animation.velocity.y = Math.max(animation.velocity.y, 0);
        }
        if (
          animation.value.distanceTo(animation.target) < 0.0015 &&
          animation.velocity.length() < 0.012
        ) {
          animation.value.copy(animation.target);
          animation.velocity.set(0, 0, 0);
          animation.phase = "settled";
        }
      }
      const group = sceneGroups.current.get(panel.id);
      if (group) {
        group.position.copy(animation.value);
        group.rotation.z = 0;
      }
    });
    animatedPositions.current.forEach((_, id) => {
      if (!active.has(id)) animatedPositions.current.delete(id);
    });
  });

  const sceneGroups = useRef(new Map<string, THREE.Group>());
  const initializedGroups = useRef(new WeakSet<THREE.Group>());

  useEffect(
    () => () => {
      model.forEach(({ clone }) => {
        clone.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => material.dispose());
            object.geometry.dispose();
          }
        });
      });
    },
    [model],
  );

  const { positions, offsets, totalHeight } = getStackLayout(models.map(({ dims }) => dims));
  return (
    <group>
      {model.map(({ clone, dims: panelDims, theme }, index) => {
        const panelId = models[index]?.panel.id ?? `panel-${index}`;
        const sourceBoundsMm = models[index]?.option.sourceBoundsMm ?? {
          width: 1,
          height: 1,
          depth: 1,
        };
        const panelScaleVector: [number, number, number] = [
          panelDims.height / sourceBoundsMm.width,
          panelDims.width / sourceBoundsMm.height,
          panelDims.depth / sourceBoundsMm.depth,
        ];
        return (
          <group
            key={panelId}
            rotation={[0, getPanelYRotation(index), 0]}
            ref={(group) => {
              if (!group) {
                sceneGroups.current.delete(panelId);
                return;
              }
              // Set first-paint placement once; animation owns the position
              // after this so prop rerenders cannot restart a drop.
              if (!initializedGroups.current.has(group)) {
                group.position.set(
                  offsets[index] ?? 0,
                  reducedMotion.current ? (positions[index] ?? 0) : getSkyDropY(totalHeight),
                  0,
                );
                group.rotation.z = 0;
                initializedGroups.current.add(group);
              }
              sceneGroups.current.set(panelId, group);
            }}
          >
            <group rotation={[0, 0, -Math.PI / 2]} scale={panelScaleVector}>
              <primitive object={clone} />
            </group>
            <rectAreaLight
              position={[0, 0, panelDims.depth * 0.62]}
              rotation={[0, Math.PI, 0]}
              width={panelDims.width * 0.9}
              height={panelDims.height * 0.72}
              color={LAMP_LIGHT_COLOR}
              intensity={lightEnabled ? (night ? 1.2 : 0.22) : 0}
            />
            <pointLight
              position={[0, 0, panelDims.depth * 0.2]}
              color={LAMP_LIGHT_COLOR}
              intensity={lightEnabled ? (night ? 0.14 : 0.03) : 0}
              distance={panelDims.width * 2.1}
              decay={2}
            />
          </group>
        );
      })}
    </group>
  );
}

/** Adds planar UVs to a clone of the supplied mesh; vertex positions are unchanged. */
function withProjectedFaceUvsAndGroups(
  source: THREE.BufferGeometry,
  bounds: { width: number; height: number },
): THREE.BufferGeometry {
  const geometry = source.clone();
  const positions = geometry.getAttribute("position");
  if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
  const normals = geometry.getAttribute("normal");
  const indices = geometry.getIndex();
  const uvs = new Float32Array(positions.count * 2);

  for (let index = 0; index < positions.count; index += 1) {
    // Source Y becomes horizontal after the display rotation; source X
    // becomes vertical. The source conversion has already centered the mesh.
    uvs[index * 2] = positions.getY(index) / bounds.height + 0.5;
    uvs[index * 2 + 1] = 0.5 - positions.getX(index) / bounds.width;
  }

  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.clearGroups();

  const elementCount = indices?.count ?? positions.count;
  let runStart = 0;
  let runMaterial = -1;
  for (let offset = 0; offset < elementCount; offset += 3) {
    const a = indices?.getX(offset) ?? offset;
    const b = indices?.getX(offset + 1) ?? offset + 1;
    const c = indices?.getX(offset + 2) ?? offset + 2;
    const averageZ = (normals.getZ(a) + normals.getZ(b) + normals.getZ(c)) / 3;
    const material = averageZ > 0.82 ? 1 : 0;

    if (runMaterial === -1) runMaterial = material;
    if (material !== runMaterial) {
      geometry.addGroup(runStart, offset - runStart, runMaterial);
      runStart = offset;
      runMaterial = material;
    }
  }
  geometry.addGroup(runStart, elementCount - runStart, runMaterial);
  return geometry;
}
