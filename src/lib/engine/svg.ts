import { MARK_KINDS, type Dieline, type MarkKind } from "./types";

export interface FlatPaths {
  width: number;
  height: number;
  margin: number;
  transform: string;
  cutPath: string;
  creasePath: string;
  /** One SVG path per extra line type; empty string when the blank has none. */
  markPaths: Record<MarkKind, string>;
}

/**
 * How each extra line type is drawn and named in exports. Layer names follow ISO 19593-1 processing steps;
 * cut stays solid red and crease dashed blue, as before.
 */
export const MARK_STYLE: Record<MarkKind, { label: string; color: string; dash: number[]; layer: string; iso: string }> = {
  perforation: { label: "Perforation", color: "#dc2626", dash: [1.2, 1.2], layer: "PERFORATION", iso: "Perforating" },
  tear: { label: "Tear line", color: "#c2410c", dash: [4, 1, 1, 1], layer: "TEAR", iso: "Perforating" },
  "partial-cut": { label: "Partial cut", color: "#d97706", dash: [6, 2], layer: "PARTIAL_CUT", iso: "PartialCutting" },
  "reverse-crease": { label: "Reverse crease", color: "#0891b2", dash: [4, 1.5, 1, 1.5], layer: "REVERSE_CREASE", iso: "ReverseCreasing" },
};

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
    .concat((d.cuts ?? []).map(([a, b]) => `M${num(a[0])} ${num(a[1])} L${num(b[0])} ${num(b[1])}`))
    .join(" ");
  const creasePath = d.creases
    .map(([a, b]) => `M${num(a[0])} ${num(a[1])} L${num(b[0])} ${num(b[1])}`)
    .join(" ");

  const markPaths = Object.fromEntries(
    MARK_KINDS.map((kind) => [
      kind,
      (d.marks ?? [])
        .filter((m) => m.kind === kind && m.points.length > 1)
        .map((m) => m.points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${num(x)} ${num(y)}`).join(" "))
        .join(" "),
    ]),
  ) as Record<MarkKind, string>;

  return { width, height, margin, transform, cutPath, creasePath, markPaths };
}
