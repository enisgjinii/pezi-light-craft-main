/**
 * Convert the supplied binary STL sources to web-loadable GLB files.
 *
 * Usage: node scripts/convert-stl-to-glb.mjs
 * Requires the repository's `three` dependency; no global Blender/Assimp is
 * needed. Geometry is centered around its measured bounding box so every
 * variant shares a predictable origin. `sizes.ts` retains the original bounds
 * as an audit trail and the runtime applies the display scale.
 *
 * Runtime axis convention (see LightboxModel): X = face height, Y = face width,
 * Z = depth. Sources authored with the width already on X are rotated a quarter
 * turn about Z here so every GLB reaches the renderer in the same orientation.
 */
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

// GLTFExporter uses FileReader in browsers. This tiny Node shim is sufficient
// for its binary Blob path and keeps conversion reproducible in CI/local setup.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.();
    });
  }
};

const sources = [
  { source: "Modelisateur240mm.stl", target: "modelisateur240mm.glb" },
  { source: "Modelisateur320mm.stl", target: "modelisateur320mm.glb" },
  { source: "Modelisateur1m.stl", target: "modelisateur1m.glb" },
  // Client-corrected 25 × 8 × 6 cm housing. Authored with the 250 mm width on X.
  { source: "Pezi_boite_250x80x60_r3.stl", target: "pezi-250x80x60.glb", quarterTurnZ: true },
];
const outputDir = path.resolve("public/models");
fs.mkdirSync(outputDir, { recursive: true });

for (const { source, target, quarterTurnZ } of sources) {
  const geometry = new STLLoader().parse(fs.readFileSync(source).buffer);
  if (quarterTurnZ) geometry.rotateZ(Math.PI / 2);
  geometry.computeBoundingBox();
  geometry.center();
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color: "#b7b9bf",
    roughness: 0.48,
    metalness: 0.12,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, material));
  await new Promise((resolve, reject) => {
    new GLTFExporter().parse(
      scene,
      (result) => {
        fs.writeFileSync(path.join(outputDir, target), Buffer.from(result));
        resolve();
      },
      reject,
      { binary: true, onlyVisible: true },
    );
  });
  console.log(`${source} -> public/models/${target}`);
}
