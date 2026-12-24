import * as polygonClipping from "polygon-clipping";
import type { Polygon, Ring } from "polygon-clipping";
import type { ContainerSpec } from "./container";
import type {
  BuildInput,
  Convention,
  Dims,
  Dieline,
  FoldRoot,
  Mark,
  MarkKind,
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
  /** Set by label and wrap structures: the container the blank goes on, shown in 3D instead of a fold. */
  container?: ContainerSpec;

  add(panel: Omit<Panel, "lift"> & { lift?: number }): string {
    this.panels.push({ lift: 0, ...panel });
    return panel.id;
  }

  root(panelId: string, opts: { target?: [number, number, number]; flip?: boolean; rotate?: [number, number, number] } = {}): void {
    this.roots.push({ panelId, target: opts.target ?? null, flip: opts.flip ?? false, ...(opts.rotate ? { rotate: opts.rotate } : {}) });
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

/**
 * Every edge two panels share, other than the hinge between them, with how it is made. The outline union erases
 * these edges, but on a real die they are knife cuts (slits) unless a panel's `joins` says otherwise: without the
 * cut, the slotted flaps of a case or a corner tab beside its wall could not fold apart.
 */
export function sharedEdges(panels: Panel[]): { seg: [Vec2, Vec2]; kind: "cut" | "crease" | "none" }[] {
  const EPS = 0.01;
  const edges = (p: Panel) => p.polygon.map((v, i) => [v, p.polygon[(i + 1) % p.polygon.length]] as [Vec2, Vec2]);
  const box = (p: Panel) => {
    const xs = p.polygon.map((v) => v[0]);
    const ys = p.polygon.map((v) => v[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const boxes = panels.map(box);
  const out: { seg: [Vec2, Vec2]; kind: "cut" | "crease" | "none" }[] = [];
  for (let i = 0; i < panels.length; i++) {
    for (let j = i + 1; j < panels.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a[2] < b[0] - EPS || b[2] < a[0] - EPS || a[3] < b[1] - EPS || b[3] < a[1] - EPS) continue;
      const pi = panels[i];
      const pj = panels[j];
      const hinge = pj.parent === pi.id ? pj.hinge : pi.parent === pj.id ? pi.hinge : null;
      const kind = pi.joins?.[pj.id] ?? pj.joins?.[pi.id] ?? "cut";
      for (const [p, q] of edges(pi)) {
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (len < EPS) continue;
        const ux = (q[0] - p[0]) / len;
        const uy = (q[1] - p[1]) / len;
        const off = (v: Vec2) => Math.abs((v[0] - p[0]) * uy - (v[1] - p[1]) * ux);
        const t = (v: Vec2) => (v[0] - p[0]) * ux + (v[1] - p[1]) * uy;
        for (const [r, s] of edges(pj)) {
          if (off(r) > EPS || off(s) > EPS) continue;
          const lo = Math.max(0, Math.min(t(r), t(s)));
          const hi = Math.min(len, Math.max(t(r), t(s)));
          if (hi - lo <= EPS) continue;
          // the crease between the two panels is not a cut
          let parts: [number, number][] = [[lo, hi]];
          if (hinge && off(hinge[0]) <= EPS && off(hinge[1]) <= EPS) {
            const h0 = Math.min(t(hinge[0]), t(hinge[1]));
            const h1 = Math.max(t(hinge[0]), t(hinge[1]));
            parts = parts.flatMap(([x0, x1]) => [[x0, Math.min(x1, h0)], [Math.max(x0, h1), x1]] as [number, number][]);
          }
          for (const [x0, x1] of parts) {
            if (x1 - x0 > 0.05) out.push({ seg: [[p[0] + ux * x0, p[1] + uy * x0], [p[0] + ux * x1, p[1] + uy * x1]], kind });
          }
        }
      }
    }
  }
  return out;
}

export function finalize(meta: StructureMeta, input: BuildInput, blank: Blank): Dieline {
  const { L, W, H, board } = input;
  const panels = blank.panels;
  const polys: Polygon[] = panels.map((p) => [[...p.polygon, p.polygon[0]] as Ring]);
  let merged = polys.length === 1 ? [polys[0]] : pc.union(polys[0], ...polys.slice(1));
  // Cut-outs are knife lines inside the blank: take them out of the board.
  const holes: Polygon[] = panels.flatMap((p) => (p.holes ?? []).map((h) => [[...h, h[0]] as Ring]));
  if (holes.length > 0) merged = pc.difference(merged, ...holes);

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
  const shared = sharedEdges(panels);
  const cuts = shared.filter((e) => e.kind === "cut").map((e) => e.seg);
  for (const [a, b] of cuts) knife += Math.hypot(b[0] - a[0], b[1] - a[1]);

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

  const plainCrease = (p: Panel) => !p.hingeKind || p.hingeKind === "crease";
  const creases: [Vec2, Vec2][] = [
    ...panels.filter((p) => p.hinge && plainCrease(p)).map((p) => [p.hinge![0], p.hinge![1]] as [Vec2, Vec2]),
    ...shared.filter((e) => e.kind === "crease").map((e) => e.seg),
  ];
  const marks: Mark[] = [
    ...panels
      .filter((p) => p.hinge && !plainCrease(p))
      .map((p) => ({ kind: p.hingeKind as MarkKind, points: [p.hinge![0], p.hinge![1]] })),
    ...panels.flatMap((p) => p.marks ?? []),
  ];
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
    cuts,
    creases,
    marks,
    ...(blank.container ? { container: blank.container } : {}),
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
