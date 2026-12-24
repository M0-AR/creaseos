import * as THREE from "three";
import type { Panel } from "@/lib/engine";

/** The flat outline of a panel as a three.js shape, with its cut-outs (windows, slots, holes) as holes. */
export function panelShape(p: Panel): THREE.Shape {
  const shape = new THREE.Shape(p.polygon.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of p.holes ?? []) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  return shape;
}
