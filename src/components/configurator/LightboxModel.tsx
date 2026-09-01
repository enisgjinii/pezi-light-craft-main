import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { getCountryTheme } from "@/config/countryThemes";
import { NO_EMISSIVE_COLOR, SIGN_FACE_ALBEDO_MULTIPLIER } from "@/lib/configurator/colorPipeline";
import {
  LAMP_MATERIAL,
  faceEmissiveIntensity,
  housingLightLeak,
  lampFillIntensity,
  printedFaceLift,
  useFaceAreaLight,
} from "@/lib/configurator/lampLighting";
import { SIZES, getSignDimensions, type SizeId } from "@/config/sizes";
import { createSignMaps } from "@/lib/configurator/signTexture";
import { ARTWORK_LIMITS, type PowerType } from "@/config/product";
import { useConfigurator, type ConfiguratorPanel } from "@/store/configurator";
import { getStackLayout } from "./lightboxLayout";
import { BasePowerSupply } from "./PowerSupply";
import { stackBasePowerIndex } from "@/lib/configurator/powerSupply";

interface Props {
  panels: ConfiguratorPanel[];
  lightEnabled: boolean;
  night: boolean;
  powerType: PowerType;
  /** Per-lamp artwork previews, keyed by panel id. */
  artworkByPanel: Record<string, HTMLImageElement>;
  animationRevision: number;
  /** Desktop keeps physical materials + rect-area fill; mobile stays readable with emissive only. */
  advancedLighting: boolean;
}

const MODEL_URLS = Object.values(SIZES).map((size) => size.modelUrl);
if (typeof window !== "undefined") {
  const mobile = window.matchMedia?.("(max-width: 768px)").matches;
  if (!mobile) {
    MODEL_URLS.forEach((url) => useGLTF.preload(url));
  }
}

function createHousingMaterial(advancedLighting: boolean): THREE.MeshStandardMaterial {
  if (advancedLighting) {
    return new THREE.MeshPhysicalMaterial({
      color: SIGN_FACE_ALBEDO_MULTIPLIER,
      roughness: LAMP_MATERIAL.housingRoughness,
      metalness: LAMP_MATERIAL.housingMetalness,
      specularIntensity: LAMP_MATERIAL.housingSpecular,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: SIGN_FACE_ALBEDO_MULTIPLIER,
    roughness: LAMP_MATERIAL.housingRoughness,
    metalness: LAMP_MATERIAL.housingMetalness,
  });
}

function createFaceMaterial(advancedLighting: boolean): THREE.MeshStandardMaterial {
  if (advancedLighting) {
    return new THREE.MeshPhysicalMaterial({
      color: SIGN_FACE_ALBEDO_MULTIPLIER,
      roughness: LAMP_MATERIAL.faceRoughness,
      metalness: LAMP_MATERIAL.faceMetalness,
      clearcoat: LAMP_MATERIAL.faceClearcoat,
      clearcoatRoughness: LAMP_MATERIAL.faceClearcoatRoughness,
      ior: LAMP_MATERIAL.faceIor,
      specularIntensity: 0.35,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: SIGN_FACE_ALBEDO_MULTIPLIER,
    roughness: LAMP_MATERIAL.faceRoughness,
    metalness: LAMP_MATERIAL.faceMetalness,
  });
}

function interiorFillIntensity(
  lightEnabled: boolean,
  night: boolean,
  themeIntensity: number,
  advancedLighting: boolean,
): number {
  const intensity = lampFillIntensity(lightEnabled, night, "interior", themeIntensity);
  return advancedLighting ? intensity : intensity * 2.1;
}

/**
 * Renders the converted GLB lamps, country-themed materials, on-face textures,
 * and a single plug-in cable for the whole stack.
 */
export function LightboxModel({
  panels,
  lightEnabled,
  night,
  powerType,
  artworkByPanel,
  animationRevision,
  advancedLighting,
}: Props) {
  // Zoom lives on the stored upload record, not on the decoded image element.
  const uploads = useConfigurator((s) => s.artworkByPanel);
  const artworkScale = (panelId: string) => uploads[panelId]?.scale ?? ARTWORK_LIMITS.defaultScale;

  const textureSignature = panels
    .map(
      (panel) =>
        `${panel.id}|${panel.country}|${panel.size}|${panel.customText}|${panel.fontScale}|${
          artworkByPanel[panel.id]?.src ?? ""
        }|${artworkScale(panel.id)}`,
    )
    .join("||");
  const textures = useMemo(
    () =>
      panels.map((panel) => {
        const option = SIZES[panel.size];
        const theme = getCountryTheme(panel.country);
        return {
          panel,
          option,
          dims: getSignDimensions(option),
          theme,
          maps: createSignMaps({
            theme,
            text: panel.customText,
            fontScale: panel.fontScale,
            aspect: option.aspect,
            artwork: artworkByPanel[panel.id] ?? null,
            artworkScale: artworkScale(panel.id),
          }),
        };
      }),
    // Identity + printable content only. Expand/collapse must not rebuild GPU textures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [textureSignature],
  );

  useEffect(
    () => () => {
      textures.forEach(({ maps }) => {
        maps.albedo.dispose();
        maps.emissiveMask.dispose();
      });
    },
    [textures],
  );

  return (
    <AssetLightbox
      key={animationRevision}
      models={textures}
      lightEnabled={lightEnabled}
      night={night}
      powerType={powerType}
      advancedLighting={advancedLighting}
    />
  );
}

interface ModelEntry {
  panel: ConfiguratorPanel;
  option: (typeof SIZES)[SizeId];
  dims: ReturnType<typeof getSignDimensions>;
  theme: ReturnType<typeof getCountryTheme>;
  maps: { albedo: THREE.Texture; emissiveMask: THREE.Texture };
}

interface AssetProps {
  models: ModelEntry[];
  lightEnabled: boolean;
  night: boolean;
  powerType: PowerType;
  advancedLighting: boolean;
}

const getSkyDropY = (totalHeight: number) => totalHeight + Math.max(totalHeight * 0.75, 1.4);

const PANEL_Y_ROTATION_DEGREES = [-3, 4, -5, 3, -4, 2] as const;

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

function AssetLightbox({ models, lightEnabled, night, powerType, advancedLighting }: AssetProps) {
  const cloneKey = models.map(({ panel }) => `${panel.id}:${panel.size}`).join("|");
  const urls = useMemo(
    () => models.map(({ option }) => option.modelUrl),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cloneKey],
  );
  const loaded = useGLTF(urls);
  const scenes = (Array.isArray(loaded) ? loaded : [loaded]).map(
    (item) => (item as { scene: THREE.Group }).scene,
  );
  const sceneRevision = scenes.map((scene) => scene.uuid).join("|");

  const clones = useMemo(() => {
    return models.map(({ option, dims }, index) => {
      const sourceBoundsMm = option.sourceBoundsMm;
      const scene = scenes[index] ?? scenes[0];
      if (!scene) return { clone: new THREE.Group(), dims };
      const clone = scene.clone(true);
      clone.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          // Clone UVs locally. Never dispose the useGLTF-cached source geometry.
          object.geometry = withProjectedFaceUvsAndGroups(object.geometry, sourceBoundsMm);
          object.castShadow = false;
          object.receiveShadow = false;
          object.material = [
            createHousingMaterial(advancedLighting),
            createFaceMaterial(advancedLighting),
          ];
        }
      });
      return { clone, dims };
    });
    // Size/identity/quality only — text and colour updates patch materials below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advancedLighting, cloneKey, sceneRevision]);

  useEffect(() => {
    clones.forEach(({ clone }, index) => {
      const entry = models[index];
      if (!entry) return;
      clone.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || !Array.isArray(object.material)) return;
        object.castShadow = false;
        object.receiveShadow = false;
        const body = object.material[0];
        const face = object.material[1];
        if (body instanceof THREE.MeshStandardMaterial) {
          body.color.set(entry.theme.frame);
          body.emissive.set(lightEnabled ? entry.theme.emissive : NO_EMISSIVE_COLOR);
          body.emissiveIntensity = housingLightLeak(lightEnabled, night);
        }
        if (face instanceof THREE.MeshStandardMaterial) {
          // Albedo carries country graphics; emissive mask is white diffuser + opaque print.
          face.map = entry.maps.albedo;
          face.color.set(SIGN_FACE_ALBEDO_MULTIPLIER);
          if (lightEnabled) {
            face.emissiveMap = entry.maps.emissiveMask;
            face.emissive.set(entry.theme.emissive);
            face.emissiveIntensity = faceEmissiveIntensity(
              lightEnabled,
              night,
              entry.theme.emissiveIntensity,
            );
          } else {
            // Lift printed inks (France red, CH/ES black rings) so PBR fill
            // cannot crush them to black when the lamp is off.
            face.emissiveMap = entry.maps.albedo;
            face.emissive.set("#ffffff");
            face.emissiveIntensity = printedFaceLift(lightEnabled, night);
          }
          if ("clearcoat" in face) {
            face.clearcoat = lightEnabled ? LAMP_MATERIAL.faceClearcoat : 0;
          }
          face.needsUpdate = true;
        }
      });
    });
  }, [advancedLighting, clones, lightEnabled, models, night]);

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

  const sceneGroups = useRef(new Map<string, THREE.Group>());
  const initializedGroups = useRef(new WeakSet<THREE.Group>());
  const scratchTarget = useRef(new THREE.Vector3());
  const scratchForce = useRef(new THREE.Vector3());
  const scratchDamp = useRef(new THREE.Vector3());
  const scratchStep = useRef(new THREE.Vector3());
  const activeIds = useRef<string[]>([]);
  const layout = useMemo(() => getStackLayout(models.map(({ dims }) => dims)), [models]);

  useFrame(({ clock }, delta) => {
    const { positions, offsets, totalHeight } = layout;
    activeIds.current.length = 0;
    models.forEach(({ panel }, index) => {
      activeIds.current.push(panel.id);
      const target = scratchTarget.current.set(offsets[index] ?? 0, positions[index] ?? 0, 0);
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
        const stiffness = animation.phase === "entry" ? 82 : 115;
        const damping = animation.phase === "entry" ? 19 : 22;
        const step = Math.min(delta, 0.033);
        scratchForce.current.copy(animation.target).sub(animation.value).multiplyScalar(stiffness);
        scratchDamp.current.copy(animation.velocity).multiplyScalar(-damping);
        animation.velocity.add(scratchForce.current.add(scratchDamp.current).multiplyScalar(step));
        scratchStep.current.copy(animation.velocity).multiplyScalar(step);
        animation.value.add(scratchStep.current);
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
      if (!activeIds.current.includes(id)) animatedPositions.current.delete(id);
    });
  });

  useEffect(
    () => () => {
      clones.forEach(({ clone }) => {
        clone.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => material.dispose());
            // Local UV clone only — useGLTF keeps the source BufferGeometry.
            object.geometry.dispose();
          }
        });
      });
    },
    [clones],
  );

  const { positions, offsets, totalHeight } = layout;

  return (
    <group name="product-stack">
      {clones.map(({ clone, dims: panelDims }, index) => {
        const entry = models[index];
        if (!entry) return null;
        const panelId = entry.panel.id;
        const sourceBoundsMm = entry.option.sourceBoundsMm;
        const panelScaleVector: [number, number, number] = [
          panelDims.height / sourceBoundsMm.width,
          panelDims.width / sourceBoundsMm.height,
          panelDims.depth / sourceBoundsMm.depth,
        ];
        const isBase = index === stackBasePowerIndex(models.length);
        return (
          <group
            key={panelId}
            rotation={[0, getPanelYRotation(index), 0]}
            ref={(group) => {
              if (!group) {
                sceneGroups.current.delete(panelId);
                return;
              }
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
            {useFaceAreaLight(advancedLighting, night) ? (
              <rectAreaLight
                position={[0, 0, panelDims.depth * 0.52]}
                rotation={[0, Math.PI, 0]}
                width={panelDims.width * 0.94}
                height={panelDims.height * 0.82}
                color={entry.theme.emissive}
                intensity={lampFillIntensity(
                  lightEnabled,
                  night,
                  "area",
                  entry.theme.emissiveIntensity,
                )}
              />
            ) : null}
            {lightEnabled && !night ? (
              <pointLight
                position={[0, 0, -panelDims.depth * 0.08]}
                color={entry.theme.emissive}
                intensity={interiorFillIntensity(
                  lightEnabled,
                  night,
                  entry.theme.emissiveIntensity,
                  advancedLighting,
                )}
                distance={Math.max(panelDims.width, panelDims.height) * 1.15}
                decay={2}
              />
            ) : null}
            {isBase ? (
              <BasePowerSupply key={powerType} dims={panelDims} powerType={powerType} />
            ) : null}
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
