import * as THREE from "three";
import { panelShape } from "@/lib/client/panelShape";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { buildContainerObject, containerBounds } from "@/lib/client/containerMesh";
import { foldMatrices, transformPoint } from "@/lib/engine/fold";
import type { Dieline } from "@/lib/engine/types";
import { blankTint } from "./printSvg";

export async function exportDielineGlb(dieline: Dieline): Promise<Uint8Array> {
  const matrices = foldMatrices(dieline, 1);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  if (dieline.container) {
    // labels and wraps: the container body with its labels wrapped round it
    const b = containerBounds(dieline, 1);
    [minX, minY, minZ] = b.min;
    [maxX, maxY] = b.max;
  }
  for (const p of dieline.container ? [] : dieline.panels) {
    const m = matrices.get(p.id);
    if (!m) continue;
    for (const [x, y] of p.polygon) {
      const [tx, ty, tz] = transformPoint(m, x, y, p.lift);
      minX = Math.min(minX, tx);
      maxX = Math.max(maxX, tx);
      minY = Math.min(minY, ty);
      maxY = Math.max(maxY, ty);
      minZ = Math.min(minZ, tz);
    }
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const base = new THREE.Color(blankTint(dieline));
  const inner = new THREE.Group();
  inner.name = "Panels";

  if (dieline.container) {
    const obj = buildContainerObject(dieline, { t: 1, boardColor: `#${base.getHexString()}` });
    obj.userData = {}; // the wrap plan is for animation only; keep it out of the file's extras
    inner.add(obj);
  }
  for (const p of dieline.container ? [] : dieline.panels) {
    const shape = panelShape(p);
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.translate(0, 0, p.lift);
    const m = matrices.get(p.id);
    if (m) geometry.applyMatrix4(new THREE.Matrix4().fromArray(m));
    const material = new THREE.MeshStandardMaterial({
      color: base.clone(),
      roughness: 0.9,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = p.name || p.id;
    inner.add(mesh);
  }

  const root = new THREE.Group();
  root.name = dieline.styleName || "packaging";
  root.rotation.x = -Math.PI / 2;
  root.position.set(-cx, -minZ, cy);
  root.add(inner);

  const exporter = new GLTFExporter();
  const result = await exporter.parseAsync(root, { binary: true });
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose();
  });
  if (result instanceof ArrayBuffer) return new Uint8Array(result);
  return new TextEncoder().encode(JSON.stringify(result));
}
