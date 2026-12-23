import type { Dieline } from "./types";

export interface FlatPaths {
  width: number;
  height: number;
  margin: number;
  transform: string;
  cutPath: string;
  creasePath: string;
}

const num = (v: number) => String(Math.round(v * 1000) / 1000);

export function flatPaths(d: Dieline): FlatPaths {
  const { bbox } = d;
  const margin =
    Math.round(Math.max(8, Math.min(24, Math.max(bbox.width, bbox.height) * 0.04)) * 10) / 10;
  const width = bbox.width + 2 * margin;
  const height = bbox.height + 2 * margin;
  const transform = `translate(${num(margin - bbox.minX)} ${num(margin + bbox.maxY)}) scale(1 -1)`;

  const cutPath = d.outline
    .map(
      (ring) =>
        ring.map(([x, y], i) => `${i === 0 ? "M" : "L"}${num(x)} ${num(y)}`).join(" ") + " Z",
    )
    .join(" ");
  const creasePath = d.creases
    .map(([a, b]) => `M${num(a[0])} ${num(a[1])} L${num(b[0])} ${num(b[1])}`)
    .join(" ");

  return { width, height, margin, transform, cutPath, creasePath };
}
