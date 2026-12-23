import * as polygonClipping from "polygon-clipping";
import type { Polygon, Ring } from "polygon-clipping";
import type {
  BuildInput,
  Convention,
  Dims,
  Dieline,
  FoldRoot,
  Panel,
  StructureDef,
  StructureMeta,
  Unit,
  Vec2,
} from "./types";

// The package ships named exports in CJS but only a default export in its ESM
// build, so resolve whichever shape the bundler hands us.
const pc =
  "default" in polygonClipping
    ? (polygonClipping as unknown as { default: typeof polygonClipping }).default
    : polygonClipping;

export const UNIT_MM: Record<Unit, number> = { mm: 1, cm: 10, in: 25.4 };

export function toMm(value: number, unit: Unit): number {
  return value * UNIT_MM[unit];
}

export function fromMm(mm: number, unit: Unit): number {
  return mm / UNIT_MM[unit];
}

export function fmt(value: number, digits = 1): string {
  const p = 10 ** digits;
  return String(Math.round(value * p) / p);
}

export const r05 = (v: number) => Math.round(v * 2) / 2;

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function rect(x: number, y: number, w: number, h: number): Vec2[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
}

export class Blank {
  panels: Panel[] = [];
  roots: FoldRoot[] = [];

  add(panel: Omit<Panel, "lift"> & { lift?: number }): string {
    this.panels.push({ lift: 0, ...panel });
    return panel.id;
  }

  root(panelId: string, opts: { target?: [number, number, number]; flip?: boolean } = {}): void {
    this.roots.push({ panelId, target: opts.target ?? null, flip: opts.flip ?? false });
  }
}

function ringArea(ring: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    s += x0 * y1 - x1 * y0;
  }
  return s / 2;
}

function ringPerimeter(ring: Vec2[]): number {
  let p = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    p += Math.hypot(x1 - x0, y1 - y0);
  }
  return p;
}

export function finalize(meta: StructureMeta, input: BuildInput, blank: Blank): Dieline {
  const { L, W, H, board } = input;
  const panels = blank.panels;
  const polys: Polygon[] = panels.map((p) => [[...p.polygon, p.polygon[0]] as Ring]);
  const merged = polys.length === 1 ? [polys[0]] : pc.union(polys[0], ...polys.slice(1));

  const outline: Vec2[][] = [];
  let blankArea = 0;
  let knife = 0;
  for (const poly of merged) {
    poly.forEach((ring, idx) => {
      const open = ring.slice(0, ring.length - 1) as Vec2[];
      outline.push(open);
      const area = Math.abs(ringArea(open));
      blankArea += idx === 0 ? area : -area;
      knife += ringPerimeter(open);
    });
  }
  if (outline.length === 0) throw new Error(`Structure ${meta.id} produced an empty blank`);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of outline) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  const creases: [Vec2, Vec2][] = panels
    .filter((p) => p.hinge)
    .map((p) => [p.hinge![0], p.hinge![1]] as [Vec2, Vec2]);
  const creaseMm = creases.reduce(
    (sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]),
    0,
  );

  return {
    styleId: meta.id,
    styleName: meta.name,
    code: meta.code,
    category: meta.category,
    dims: { L, W, H },
    board,
    panels,
    roots: blank.roots,
    outline,
    creases,
    bbox: { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
    stats: {
      blankAreaMm2: blankArea,
      boardAreaM2: blankArea / 1_000_000,
      knifeMm: knife,
      creaseMm,
    },
  };
}

export function defineStructure(
  meta: StructureMeta,
  buildFn: (input: BuildInput, b: Blank) => void,
): StructureDef {
  return {
    ...meta,
    build: (input) => {
      const b = new Blank();
      buildFn(input, b);
      return finalize(meta, input, b);
    },
  };
}

export function convertDims(
  convention: Convention,
  dims: Dims,
  caliper: number,
): Record<Convention, Dims> {
  const shift = (d: Dims, k: number): Dims => ({ L: d.L + k, W: d.W + k, H: d.H + k });
  if (convention === "inside") {
    return { inside: { ...dims }, mfg: shift(dims, caliper), outside: shift(dims, 2 * caliper) };
  }
  if (convention === "mfg") {
    return { inside: shift(dims, -caliper), mfg: { ...dims }, outside: shift(dims, caliper) };
  }
  return { inside: shift(dims, -2 * caliper), mfg: shift(dims, -caliper), outside: { ...dims } };
}

export function validateDims(meta: StructureMeta, dims: Dims): string | null {
  for (const key of ["L", "W", "H"] as const) {
    const spec = meta.dims[key];
    const v = dims[key];
    if (!Number.isFinite(v)) return `${spec.label} must be a number`;
    if (v < spec.min || v > spec.max) {
      return `${spec.label} must be between ${spec.min} and ${spec.max} mm`;
    }
  }
  return null;
}
