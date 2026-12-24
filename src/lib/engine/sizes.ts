// Inside, manufacturer's and outside sizes measured from the built blank, per structure.
//
// Conventions (sources):
// - A box is specified by its INSIDE dimensions L × W × D: "Inside dimensions are used to assure proper fit around a
//   product. Outside dimensions are used in the carrier classifications and in determining pallet patterns."
//   (Fibre Box Association glossary, iopp.org/files/Fibrebox_Association_Glossary.pdf). FEFCO and ECMA codes give
//   L × W × H as inside sizes too (FEFCO Code 12th ed.; research note 03, tis-gdv.de/?p=124).
// - The MANUFACTURER'S (joint, score-to-score) dimension is measured on the flat blank from crease centre to crease
//   centre. It is larger than the inside by the scoring allowance: "The interior size of a box can be estimated from
//   the score to score measurements when the scoring allowance is taken into account" (ASTM D2658-18). For an RSC the
//   allowance is about one caliper on length and width and two on depth, where the inner and outer flaps stack
//   (Atlantic Packaging, "How to Measure a Corrugated Box": E 1/16, 1/16, 1/8 in; B 1/8, 1/8, 1/4; C 3/16, 3/16, 3/8).
// - The OUTSIDE adds the full board thickness of every layer at both ends of an axis.
//
// The model used here, checked against those figures: on each axis count the board layers lying flat across each
// end (0 for an open end such as a tray top or a sleeve end, 1 for a wall or lid, 2 where flaps stack as on an RSC).
// Each layer puts the crease centre half a caliper further out (score allowance = layers × t / 2), and the outside a
// whole caliper further (outside = inside + layers × t). The engine draws zero-thickness panels at crease positions,
// and some builders already widen panels for the board (cartons.ts draws inside + t, lids are inside + 2 × clearance):
// whatever the folded pack measures beyond the entered inside counts as the manufacturer's allowance when it is
// larger than the layer rule. Glue flaps, dust flaps and tucks are not counted: carton practice ignores them
// (cardboardshaper ECMA A20.20.03.01: every panel inside + t, blank 2L + 2W + 4t + glue).
import { getBoard } from "./boards";
import { foldMatrices, foldedBounds, transformPoint } from "./fold";
import type { Board, Convention, Dieline, Dims, PanelRole, StructureDef } from "./types";

type Key = "L" | "W" | "H";
type Axis = 0 | 1 | 2;
const KEYS: Key[] = ["L", "W", "H"];

export interface SizeSets {
  inside: Dims;
  mfg: Dims;
  outside: Dims;
}

/** Labels that mean the three numbers are not a box's length, width and height. */
const NOT_BOX =
  /diameter|curve|across flats|bottom (length|width)|side length|face|protector|flange|partition|panel|spine|cover|opening|corner|band|tuck depth|cap depth|product/i;
/** Panels that do not make a face's thickness in carton practice. */
const SKIP_ROLES = new Set<PanelRole>(["glue", "dust", "tuck"]);
/** How far a panel may sit off a face (panel lifts are 0.1–0.5 mm) and still count as lying on it. */
const FACE_TOL = 0.75;

const axisCache = new Map<string, Record<Key, Axis> | null>();

const defaultsOf = (s: StructureDef): Dims => ({ L: s.dims.L.default, W: s.dims.W.default, H: s.dims.H.default });

function extents(d: Dieline): [number, number, number] {
  const b = foldedBounds(d, 1);
  return [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
}

/**
 * Which folded axis each of L, W and H drives, found by growing each size a little and watching the folded pack.
 * Null when the three sizes are not a box's length, width and height: a size moves two axes (hexagons), moves none
 * (flap depths), moves an axis by a different amount (two-piece heights split between base and lid, polygons), or the
 * piece is flat, a label or a wrap.
 */
function axisMap(structure: StructureDef): Record<Key, Axis> | null {
  if (axisCache.has(structure.id)) return axisCache.get(structure.id) ?? null;
  let map: Record<Key, Axis> | null = null;
  try {
    map = findAxes(structure);
  } catch {
    map = null;
  }
  axisCache.set(structure.id, map);
  return map;
}

function findAxes(structure: StructureDef): Record<Key, Axis> | null {
  if (["container", "card", "folder"].includes(structure.category)) return null;
  if (KEYS.some((k) => NOT_BOX.test(structure.dims[k].label))) return null;
  const board = boardOf(structure);
  const base = defaultsOf(structure);
  const d0 = structure.build({ ...base, board });
  if (d0.container) return null;
  const e0 = extents(d0);
  if (e0.some((v) => v < 1)) return null;
  const bounds = foldedBounds(d0, 1);
  const matrices = foldMatrices(d0, 1);
  const map = {} as Record<Key, Axis>;
  const used = new Set<Axis>();
  for (const key of KEYS) {
    const spec = structure.dims[key];
    const up = Math.min(5, spec.max - base[key]);
    const delta = up >= 1 ? up : -Math.min(5, base[key] - spec.min);
    if (Math.abs(delta) < 1) return null;
    const e1 = extents(structure.build({ ...base, [key]: base[key] + delta, board }));
    const diff = e1.map((v, i) => v - e0[i]);
    const axis = [0, 1, 2].reduce((a, i) => (Math.abs(diff[i]) > Math.abs(diff[a]) ? i : a), 0) as Axis;
    const ratio = diff[axis] / delta;
    if (ratio < 0.8 || ratio > 1.25) return null;
    if (diff.some((v, i) => i !== axis && Math.abs(v) > 0.2 * Math.abs(delta))) return null;
    if (used.has(axis)) return null;
    // The folded pack must measure about the entered size: not less (a polygon's corner size), nor much more (a
    // hang tab or a flared top), beyond the walls a builder may double.
    const excess = e0[axis] - base[key];
    if (excess < -1 || excess > 3 * board.caliper + 3) return null;
    // A slanted panel at either end (polygon corners, a pyramid apex, tapered walls) means it is not a box axis.
    if (obliqueAt(d0, matrices, axis, bounds.min[axis]) || obliqueAt(d0, matrices, axis, bounds.max[axis])) return null;
    used.add(axis);
    map[key] = axis;
  }
  return map;
}

/** Unit normal of a folded panel (Newell's method). */
function normalOf(pts: [number, number, number][]): [number, number, number] {
  let [nx, ny, nz] = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0, z0] = pts[i];
    const [x1, y1, z1] = pts[(i + 1) % pts.length];
    nx += (y0 - y1) * (z0 + z1);
    ny += (z0 - z1) * (x0 + x1);
    nz += (x0 - x1) * (y0 + y1);
  }
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/** True when a panel that is neither flat across nor square to this axis touches the end plane. */
function obliqueAt(d: Dieline, matrices: Map<string, number[]>, axis: Axis, value: number): boolean {
  return d.panels.some((p) => {
    if (SKIP_ROLES.has(p.role)) return false;
    const m = matrices.get(p.id);
    if (!m) return false;
    const pts = p.polygon.map(([x, y]) => transformPoint(m, x, y, p.lift));
    if (!pts.some((pt) => Math.abs(pt[axis] - value) <= FACE_TOL)) return false;
    const n = Math.abs(normalOf(pts)[axis]);
    return n > 0.05 && n < 0.995;
  });
}

/** The structure's first board: only used to find the axes, which do not depend on the caliper. */
const boardOf = (structure: StructureDef): Board => getBoard(structure.materials[0]);

/**
 * True when L, W and H are the box's length, width and height, so manufacturer's and outside sizes apply.
 * False for diameters, curve depths, flat pieces, labels and wraps, polygons and two-piece sets whose height is split
 * between base and lid: there only "as entered" applies.
 */
export function sizesApply(structure: StructureDef): boolean {
  return axisMap(structure) !== null;
}

function pointInPolygon(u: number, v: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ui, vi] = poly[i];
    const [uj, vj] = poly[j];
    if (vi > v !== vj > v && u < ((uj - ui) * (v - vi)) / (vj - vi) + ui) inside = !inside;
  }
  return inside;
}

/** Most board layers lying flat on the plane axis = value, sampled over a grid (0 = open end). */
function faceLayers(d: Dieline, matrices: Map<string, number[]>, axis: Axis, value: number): number {
  const [ua, va] = [0, 1, 2].filter((i) => i !== axis);
  const polys: [number, number][][] = [];
  for (const p of d.panels) {
    if (SKIP_ROLES.has(p.role)) continue;
    const m = matrices.get(p.id);
    if (!m) continue;
    const pts = p.polygon.map(([x, y]) => transformPoint(m, x, y, p.lift));
    if (pts.every((pt) => Math.abs(pt[axis] - value) <= FACE_TOL)) polys.push(pts.map((pt) => [pt[ua], pt[va]]));
  }
  if (polys.length <= 1) return polys.length;
  let [u0, v0, u1, v1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of polys) {
    for (const [u, v] of poly) {
      u0 = Math.min(u0, u);
      v0 = Math.min(v0, v);
      u1 = Math.max(u1, u);
      v1 = Math.max(v1, v);
    }
  }
  const N = 13;
  let most = 1;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      // Offset samples so they do not fall on the edges where flaps meet.
      const u = u0 + ((i + 0.537) / N) * (u1 - u0);
      const v = v0 + ((j + 0.463) / N) * (v1 - v0);
      let n = 0;
      for (const poly of polys) if (pointInPolygon(u, v, poly)) n++;
      most = Math.max(most, n);
    }
  }
  return most;
}

/**
 * Inside, manufacturer's and outside sizes of this structure built at the given inside size, measured from the folded
 * blank and returned in the structure's own L / W / H. Where sizes do not apply (see sizesApply) all three are the
 * entered size.
 */
export function structureSizes(structure: StructureDef, inside: Dims, board: Board): SizeSets {
  const map = axisMap(structure);
  if (!map) return { inside: { ...inside }, mfg: { ...inside }, outside: { ...inside } };
  const d = structure.build({ ...inside, board });
  const bounds = foldedBounds(d, 1);
  const matrices = foldMatrices(d, 1);
  const t = board.caliper;
  const mfg = { ...inside };
  const outside = { ...inside };
  for (const key of KEYS) {
    const ax = map[key];
    const shell = bounds.max[ax] - bounds.min[ax];
    const layers = faceLayers(d, matrices, ax, bounds.min[ax]) + faceLayers(d, matrices, ax, bounds.max[ax]);
    const half = (layers * t) / 2;
    mfg[key] = inside[key] + Math.max(shell - inside[key], half);
    outside[key] = mfg[key] + half;
  }
  return { inside: { ...inside }, mfg, outside };
}

function clampDims(structure: StructureDef, d: Dims): Dims {
  const fix = (k: Key) => Math.min(structure.dims[k].max, Math.max(structure.dims[k].min, d[k]));
  return { L: fix("L"), W: fix("W"), H: fix("H") };
}

/**
 * The inside size that gives the entered manufacturer's or outside size: build, measure, correct, a few times.
 * Clamped to the structure's size range. "inside" (and structures where sizes do not apply) return the entry as is.
 */
export function insideFromConvention(structure: StructureDef, convention: Convention, entered: Dims, board: Board): Dims {
  if (convention === "inside" || !sizesApply(structure)) return { ...entered };
  let x = clampDims(structure, entered);
  for (let i = 0; i < 8; i++) {
    let got: Dims;
    try {
      got = structureSizes(structure, x, board)[convention];
    } catch {
      break;
    }
    const err = { L: entered.L - got.L, W: entered.W - got.W, H: entered.H - got.H };
    if (KEYS.every((k) => Math.abs(err[k]) < 0.005)) break;
    x = clampDims(structure, { L: x.L + err.L, W: x.W + err.W, H: x.H + err.H });
  }
  return x;
}
