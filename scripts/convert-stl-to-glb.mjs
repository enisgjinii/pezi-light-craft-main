/**
 * Convert the supplied binary STL sources to web-loadable GLB files.
 *
 * Usage: node scripts/convert-stl-to-glb.mjs
 * Requires the repository's `three` dependency; no global Blender/Assimp is
 * needed. Geometry is centered around its measured bounding box so every
 * variant shares a predictable origin. `sizes.ts` retains the original bounds
 * as an audit trail and the runtime applies the display scale.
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
  ["Modelisateur240mm.stl", "modelisateur240mm.glb"],
  ["Modelisateur320mm.stl", "modelisateur320mm.glb"],
  ["Modelisateur1m.stl", "modelisateur1m.glb"],
];
const outputDir = path.resolve("public/models");
fs.mkdirSync(outputDir, { recursive: true });

for (const [source, target] of sources) {
  const geometry = new STLLoader().parse(fs.readFileSync(source).buffer);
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
