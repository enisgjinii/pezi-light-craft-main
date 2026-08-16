import type * as THREE from "three";

/**
 * Bridge between the R3F canvas and sidebar utilities (snapshot / AR export).
 * The scene registers itself once; the sidebar never imports three-fiber.
 */
interface Registry {
  gl: THREE.WebGLRenderer | null;
  scene: THREE.Scene | null;
  camera: THREE.Camera | null;
}

const registry: Registry = { gl: null, scene: null, camera: null };

export function registerViewport(next: Registry) {
  registry.gl = next.gl;
  registry.scene = next.scene;
  registry.camera = next.camera;
}

export function isViewportReady() {
  return Boolean(registry.gl && registry.scene && registry.camera);
}

/** Renders one fresh frame and returns a PNG data URL. */
export function captureSnapshot(): string | null {
  const { gl, scene, camera } = registry;
  if (!gl || !scene || !camera) return null;
  gl.render(scene, camera);
  return gl.domElement.toDataURL("image/png");
}

/** Exports the current product group as a GLB blob for AR viewers. */
export async function exportGlb(): Promise<Blob | null> {
  const { scene } = registry;
  if (!scene) return null;
  const target = scene.getObjectByName("product-stack") ?? scene;
  const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(target, { binary: true, onlyVisible: true });
  return new Blob([result as ArrayBuffer], { type: "model/gltf-binary" });
}
