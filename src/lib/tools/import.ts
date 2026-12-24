import * as polygonClipping from "polygon-clipping";
import type { Ring } from "polygon-clipping";
import { getBoard } from "../engine/boards";
import { centroid, foldMatrices, transformPoint } from "../engine/fold";
import type { Dieline, FoldRoot, Panel, Vec2 } from "../engine/types";

const pc =
  "default" in polygonClipping
    ? (polygonClipping as unknown as { default: typeof polygonClipping }).default
    : polygonClipping;

export type ImportFormat = "dxf" | "svg" | "cf2";
export type ImportRole = "cut" | "crease" | "perf" | "glue" | "ignore";
export type ImportUnit = "mm" | "cm" | "in";

export const IMPORT_ROLES: ImportRole[] = ["cut", "crease", "perf", "glue", "ignore"];

export const IMPORT_ROLE_LABELS: Record<ImportRole, string> = {
  cut: "Cut",
  crease: "Crease",
  perf: "Perforation",
  glue: "Glue",
  ignore: "Ignore",
};

export interface RawShape {
  layer: string;
  points: Vec2[];
  closed: boolean;
  kind: string;
}

export interface RawFile {
  format: ImportFormat;
  units: ImportUnit | null;
  shapes: RawShape[];
  warnings: string[];
}

export interface ImportOptions {
  units: "auto" | ImportUnit;
  layerRoles?: Record<string, ImportRole>;
}

export interface ImportedShape {
  layer: string;
  role: ImportRole;
  points: Vec2[];
  closed: boolean;
  kind: string;
}

export interface LayerSummary {
  layer: string;
  role: ImportRole;
  count: number;
}

export interface ImportIssue {
  level: "error" | "warning" | "info";
  code: string;
  message: string;
}

export interface FoldPlan {
  panels: Panel[];
  roots: FoldRoot[];
  connected: boolean;
  folds: number;
  insideLines: number;
  unmatched: [Vec2, Vec2][];
}

export interface ImportStats {
  widthMm: number;
  heightMm: number;
  blankAreaMm2: number;
  knifeMm: number;
  creaseMm: number;
  perfMm: number;
  panels: number;
  folds: number;
  closedRings: number;
  openChains: number;
  shapes: number;
}

export interface ImportResult {
  format: ImportFormat;
  fileName: string;
  raw: RawFile;
  shapes: ImportedShape[];
  layers: LayerSummary[];
  scale: number;
  outline: Vec2[][];
  openCut: Vec2[][];
  creases: [Vec2, Vec2][];
  foldSegments: { a: Vec2; b: Vec2; role: "crease" | "perf" | "glue" }[];
  bbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
  issues: ImportIssue[];
  stats: ImportStats;
  foldPlan: FoldPlan | null;
}

// ---------------------------------------------------------------------------
// Layer roles
// ---------------------------------------------------------------------------

function ringContains(ring: Vec2[], [x, y]: Vec2): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function ringDistance(ring: Vec2[], p: Vec2): number {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
    best = Math.min(best, Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)));
  }
  return best;
}

export function guessRole(layer: string): ImportRole {
  const s = layer.toLowerCase();
  if (/(ignore|dimension|dim[_-]?|text|note|annotation|title|barcode|info|guide|bleed|safe|doc|ref|varnish|print|artwork|emboss|stamp|window|foil|image|photo|non[_-]?print)/.test(s)) {
    return "ignore";
  }
  if (/(perf|dash|tear|zipper|easy.?open)/.test(s)) return "perf";
  if (/(glue|adhesive)/.test(s)) return "glue";
  // ISO 19593-1 processing steps (CreaseOS exports use them): Creasing, ReverseCreasing, PartialCutting.
  // A partial cut (V-groove, kiss cut) does not separate the board, so it folds like a crease.
  if (/(creas|fold|score|rule|partial.?cut|kiss.?cut|half.?cut|v.?groove)/.test(s)) return "crease";
  if (/(cut|die|knife|trim|outline|contour|edge|stanz|steel|through)/.test(s)) return "cut";
  return "cut";
}

export function unitScale(units: ImportUnit | null, override: "auto" | ImportUnit): number {
  const chosen = override === "auto" ? units ?? "mm" : override;
  return chosen === "mm" ? 1 : chosen === "cm" ? 10 : 25.4;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function signedArea(ring: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    s += x0 * y1 - x1 * y0;
  }
  return s / 2;
}

function polylineLength(points: Vec2[], closed: boolean): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += dist(points[i - 1], points[i]);
  if (closed && points.length > 2) len += dist(points[points.length - 1], points[0]);
  return len;
}

function dedupe(points: Vec2[], tol = 1e-6): Vec2[] {
  const out: Vec2[] = [];
  for (const p of points) {
    if (out.length === 0 || dist(out[out.length - 1], p) > tol) out.push(p);
  }
  return out;
}

function distPointSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function pointInPoly(p: Vec2, poly: Vec2[]): boolean {
  for (let i = 0; i < poly.length; i++) {
    if (distPointSegment(p, poly[i], poly[(i + 1) % poly.length]) < 1e-4) return true;
  }
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function ensureCCW(ring: Vec2[]): Vec2[] {
  return signedArea(ring) < 0 ? [...ring].reverse() : ring;
}

function toRing(ring: Vec2[]): Ring {
  const r: Ring = ring.map(([x, y]) => [x, y] as [number, number]);
  if (r.length > 0) r.push([r[0][0], r[0][1]]);
  return r;
}

function pcPolys(geom: [number, number][][][]): Vec2[][][] {
  return geom.map((poly) => poly.map((ring) => ring.slice(0, -1) as Vec2[]));
}

function unionArea(rings: Vec2[][]): number {
  if (rings.length === 0) return 0;
  try {
    const polys = rings.map((r) => [toRing(r)]);
    const merged = rings.length === 1 ? polys[0] : pc.union(polys[0], ...polys.slice(1));
    let total = 0;
    for (const poly of merged) {
      poly.forEach((ring, idx) => {
        const a = Math.abs(signedArea(ring.slice(0, -1) as Vec2[]));
        total += idx === 0 ? a : -a;
      });
    }
    return total;
  } catch {
    return rings.reduce((sum, r) => sum + Math.abs(signedArea(r)), 0);
  }
}

interface Chain {
  points: Vec2[];
  closed: boolean;
}

export function chainOpenPolylines(input: Vec2[][], tol = 0.05): Chain[] {
  const remaining = input.filter((s) => s.length >= 2).map((s) => dedupe(s, 1e-9));
  const chains: Chain[] = [];
  const near = (a: Vec2, b: Vec2) => dist(a, b) <= tol;

  while (remaining.length > 0) {
    const chain = remaining.shift()!;
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < remaining.length; i++) {
        const s = remaining[i];
        const head = chain[0];
        const tail = chain[chain.length - 1];
        if (near(tail, s[0])) {
          chain.push(...s.slice(1));
          remaining.splice(i, 1);
          changed = true;
          break;
        }
        if (near(tail, s[s.length - 1])) {
          chain.push(...[...s].reverse().slice(1));
          remaining.splice(i, 1);
          changed = true;
          break;
        }
        if (near(head, s[s.length - 1])) {
          chain.unshift(...s.slice(0, -1));
          remaining.splice(i, 1);
          changed = true;
          break;
        }
        if (near(head, s[0])) {
          chain.unshift(...[...s].reverse().slice(0, -1));
          remaining.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    const loop = chain.length >= 4 && near(chain[0], chain[chain.length - 1]);
    if (loop) chain.pop();
    chains.push({ points: dedupe(chain, 1e-9), closed: loop });
  }
  return chains;
}

// ---------------------------------------------------------------------------
// DXF
// ---------------------------------------------------------------------------

interface DxfPair {
  code: number;
  value: string;
}

function parseDxfPairs(text: string): DxfPair[] {
  const lines = text.split(/\r?\n/);
  const pairs: DxfPair[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number.parseInt(lines[i].trim(), 10);
    if (!Number.isFinite(code)) continue;
    pairs.push({ code, value: lines[i + 1].trim() });
  }
  return pairs;
}

function flattenArc(cx: number, cy: number, r: number, a0Deg: number, a1Deg: number, ccw = true): Vec2[] {
  const a0 = (a0Deg * Math.PI) / 180;
  let a1 = (a1Deg * Math.PI) / 180;
  if (ccw) {
    while (a1 <= a0) a1 += Math.PI * 2;
  } else {
    while (a1 >= a0) a1 -= Math.PI * 2;
  }
  const delta = a1 - a0;
  const steps = Math.max(4, Math.min(180, Math.ceil(Math.abs(delta) / (Math.PI / 24))));
  const pts: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (delta * i) / steps;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function circlePts(cx: number, cy: number, r: number): Vec2[] {
  const steps = 64;
  const pts: Vec2[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function dxfPairValue(pairs: DxfPair[], code: number): string | undefined {
  return pairs.find((p) => p.code === code)?.value;
}

function dxfPairNumber(pairs: DxfPair[], code: number): number | undefined {
  const v = dxfPairValue(pairs, code);
  if (v === undefined) return undefined;
  const n = Number.parseFloat(v);
  return Number.isFinite(n) ? n : undefined;
}

export function parseDxf(text: string): RawFile {
  const pairs = parseDxfPairs(text);
  const shapes: RawShape[] = [];
  const warnings: string[] = [];
  let units: ImportUnit | null = null;
  let section = "";
  let i = 0;

  const skipped = new Map<string, number>();
  const noteSkip = (kind: string) => skipped.set(kind, (skipped.get(kind) ?? 0) + 1);
  let bulges = 0;

  while (i < pairs.length) {
    const p = pairs[i];
    if (p.code === 0 && p.value === "SECTION") {
      section = pairs[i + 1]?.code === 2 ? pairs[i + 1].value.toUpperCase() : "";
      i += 2;
      continue;
    }
    if (p.code === 0 && p.value === "ENDSEC") {
      section = "";
      i++;
      continue;
    }
    if (p.code === 0 && p.value === "EOF") break;

    if (section === "HEADER") {
      if (p.code === 9 && p.value === "$INSUNITS") {
        const v = pairs[i + 1]?.code === 70 ? Number.parseInt(pairs[i + 1].value, 10) : NaN;
        if (v === 1) units = "in";
        else if (v === 4) units = "mm";
        else if (v === 5) units = "cm";
        else if (v === 6) warnings.push("DXF units were metres; treated as millimetres.");
        i++;
        continue;
      }
      i++;
      continue;
    }

    if (section !== "ENTITIES") {
      i++;
      continue;
    }

    if (p.code !== 0) {
      i++;
      continue;
    }

    const type = p.value.toUpperCase();
    let j = i + 1;
    while (j < pairs.length && pairs[j].code !== 0) j++;
    const ent = pairs.slice(i + 1, j);
    i = j;

    const layer = dxfPairValue(ent, 8) || "0";
    const push = (points: Vec2[], closed: boolean, kind: string) => {
      const clean = dedupe(points);
      if (clean.length >= 2) shapes.push({ layer, points: clean, closed, kind });
    };

    if (type === "LINE") {
      const x1 = dxfPairNumber(ent, 10) ?? 0;
      const y1 = dxfPairNumber(ent, 20) ?? 0;
      const x2 = dxfPairNumber(ent, 11) ?? 0;
      const y2 = dxfPairNumber(ent, 21) ?? 0;
      push([[x1, y1], [x2, y2]], false, "LINE");
    } else if (type === "LWPOLYLINE") {
      const flags = dxfPairNumber(ent, 70) ?? 0;
      const pts: Vec2[] = [];
      for (const e of ent) {
        if (e.code === 10) pts.push([Number.parseFloat(e.value) || 0, 0]);
        else if (e.code === 20 && pts.length > 0) pts[pts.length - 1][1] = Number.parseFloat(e.value) || 0;
        else if (e.code === 42 && Math.abs(Number.parseFloat(e.value)) > 1e-9) bulges++;
      }
      push(pts, (flags & 1) !== 0, "LWPOLYLINE");
    } else if (type === "POLYLINE") {
      const flags = dxfPairNumber(ent, 70) ?? 0;
      const pts: Vec2[] = [];
      let k = i;
      while (k < pairs.length) {
        if (pairs[k].code === 0 && pairs[k].value === "SEQEND") {
          k++;
          break;
        }
        if (pairs[k].code === 0) {
          let m = k + 1;
          while (m < pairs.length && pairs[m].code !== 0) m++;
          if (pairs[k].value === "VERTEX") {
            const v = pairs.slice(k + 1, m);
            pts.push([dxfPairNumber(v, 10) ?? 0, dxfPairNumber(v, 20) ?? 0]);
          }
          k = m;
          continue;
        }
        k++;
      }
      i = k;
      push(pts, (flags & 1) !== 0, "POLYLINE");
    } else if (type === "ARC") {
      const cx = dxfPairNumber(ent, 10) ?? 0;
      const cy = dxfPairNumber(ent, 20) ?? 0;
      const r = dxfPairNumber(ent, 40) ?? 0;
      const a0 = dxfPairNumber(ent, 50) ?? 0;
      const a1 = dxfPairNumber(ent, 51) ?? 360;
      push(flattenArc(cx, cy, r, a0, a1), false, "ARC");
    } else if (type === "CIRCLE") {
      const cx = dxfPairNumber(ent, 10) ?? 0;
      const cy = dxfPairNumber(ent, 20) ?? 0;
      const r = dxfPairNumber(ent, 40) ?? 0;
      push(circlePts(cx, cy, r), true, "CIRCLE");
    } else if (type === "ELLIPSE") {
      noteSkip("ELLIPSE");
    } else if (type === "SPLINE") {
      noteSkip("SPLINE");
    } else if (type === "INSERT") {
      noteSkip("INSERT");
    } else if (type === "TEXT" || type === "MTEXT" || type === "DIMENSION" || type === "HATCH" || type === "POINT") {
      noteSkip(type);
    } else {
      noteSkip(type);
    }
  }

  if (skipped.size > 0) {
    const parts = [...skipped.entries()].map(([k, n]) => `${k} ×${n}`);
    warnings.push(`Skipped unsupported DXF entities: ${parts.join(", ")}.`);
  }
  if (bulges > 0) warnings.push(`${bulges} polyline bulge segment(s) were treated as straight lines.`);
  if (units === null) warnings.push("DXF unit header missing; assumed millimetres.");

  return { format: "dxf", units, shapes, warnings };
}

// ---------------------------------------------------------------------------
// SVG
// ---------------------------------------------------------------------------

interface Aff {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

const AFF_ID: Aff = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

function mulAff(m: Aff, n: Aff): Aff {
  return {
    a: m.a * n.a + m.c * n.b,
    b: m.b * n.a + m.d * n.b,
    c: m.a * n.c + m.c * n.d,
    d: m.b * n.c + m.d * n.d,
    e: m.a * n.e + m.c * n.f + m.e,
    f: m.b * n.e + m.d * n.f + m.f,
  };
}

function applyAff(m: Aff, x: number, y: number): Vec2 {
  return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
}

function parseTransform(value: string | undefined): Aff {
  if (!value) return AFF_ID;
  let out = AFF_ID;
  const re = /([a-zA-Z]+)\s*\(([^)]*)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(value))) {
    const args = m[2]
      .split(/[\s,]+/)
      .map((v) => Number.parseFloat(v))
      .filter((v) => Number.isFinite(v));
    let t: Aff = AFF_ID;
    if (m[1] === "translate") {
      t = { ...AFF_ID, e: args[0] ?? 0, f: args[1] ?? 0 };
    } else if (m[1] === "scale") {
      t = { ...AFF_ID, a: args[0] ?? 1, d: args[1] ?? args[0] ?? 1 };
    } else if (m[1] === "rotate") {
      const rad = ((args[0] ?? 0) * Math.PI) / 180;
      const cx = args[1] ?? 0;
      const cy = args[2] ?? 0;
      const cs = Math.cos(rad);
      const sn = Math.sin(rad);
      t = mulAff(
        { ...AFF_ID, e: cx, f: cy },
        mulAff({ ...AFF_ID, a: cs, b: sn, c: -sn, d: cs }, { ...AFF_ID, e: -cx, f: -cy }),
      );
    } else if (m[1] === "matrix" && args.length >= 6) {
      t = { a: args[0], b: args[1], c: args[2], d: args[3], e: args[4], f: args[5] };
    }
    out = mulAff(out, t);
  }
  return out;
}

function parseAttrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? "";
  return out;
}

function lengthToMm(value: string | undefined): number | null {
  if (!value) return null;
  const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*([a-z%]*)\s*$/i.exec(value);
  if (!m) return null;
  const n = Number.parseFloat(m[1]);
  if (!Number.isFinite(n)) return null;
  const unit = m[2].toLowerCase();
  const factors: Record<string, number> = {
    mm: 1,
    cm: 10,
    in: 25.4,
    pt: 25.4 / 72,
    pc: 25.4 / 6,
    px: 25.4 / 96,
    "": 25.4 / 96,
  };
  if (!(unit in factors)) return null;
  return n * factors[unit];
}

function nums(value: string | undefined): number[] {
  if (!value) return [];
  return (value.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) ?? []).map(Number);
}

function sampleCubic(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, steps = 16): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

function sampleQuad(p0: Vec2, p1: Vec2, p2: Vec2, steps = 12): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    ]);
  }
  return out;
}

function arcPoints(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  phiDeg: number,
  largeArc: boolean,
  sweep: boolean,
  x2: number,
  y2: number,
): Vec2[] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0) return [[x2, y2]];
  const phi = (phiDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const k = Math.sqrt(lambda);
    rx *= k;
    ry *= k;
  }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const coef = (largeArc !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, den === 0 ? 0 : num / den));
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;
  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const vx = (-x1p - cxp) / rx;
  const vy = (-y1p - cyp) / ry;
  const angle = (ax: number, ay: number, bx: number, by: number) =>
    Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
  const theta1 = angle(1, 0, ux, uy);
  let delta = angle(ux, uy, vx, vy);
  if (!sweep && delta > 0) delta -= Math.PI * 2;
  if (sweep && delta < 0) delta += Math.PI * 2;
  const steps = Math.max(2, Math.min(120, Math.ceil(Math.abs(delta) / (Math.PI / 20))));
  const out: Vec2[] = [];
  for (let i = 1; i <= steps; i++) {
    const a = theta1 + (delta * i) / steps;
    out.push([
      cosPhi * rx * Math.cos(a) - sinPhi * ry * Math.sin(a) + cx,
      sinPhi * rx * Math.cos(a) + cosPhi * ry * Math.sin(a) + cy,
    ]);
  }
  return out;
}

function parsePathData(d: string): { points: Vec2[]; closed: boolean }[] {
  const tokens = d.match(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) ?? [];
  let i = 0;
  let cmd = "";
  const subs: { points: Vec2[]; closed: boolean }[] = [];
  let cur: Vec2[] = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let lastCtrl: Vec2 | null = null;
  let lastCmd = "";

  const isLetter = (t: string) => /^[a-zA-Z]$/.test(t);
  const hasNum = () => i < tokens.length && !isLetter(tokens[i]);
  const num = () => Number(tokens[i++]);
  const flush = (closed: boolean) => {
    if (cur.length >= 2) subs.push({ points: cur, closed });
    cur = [];
  };
  const startSub = (x: number, y: number) => {
    flush(false);
    cur = [[x, y]];
    cx = x;
    cy = y;
    sx = x;
    sy = y;
  };

  while (i < tokens.length) {
    if (isLetter(tokens[i])) {
      cmd = tokens[i++];
      if (cmd === "Z" || cmd === "z") {
        if (cur.length >= 2) {
          flush(true);
          cur = [[sx, sy]];
        }
        cx = sx;
        cy = sy;
        lastCtrl = null;
        lastCmd = "Z";
        continue;
      }
    } else if (!cmd) {
      i++;
      continue;
    }
    if (!hasNum()) {
      cmd = "";
      continue;
    }
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? cx : 0;
    const oy = rel ? cy : 0;
    if (C === "M") {
      const x = num() + ox;
      const y = num() + oy;
      startSub(x, y);
      cmd = rel ? "l" : "L";
      lastCtrl = null;
      lastCmd = "M";
      continue;
    }
    if (C === "L") {
      const x = num() + ox;
      const y = num() + oy;
      cur.push([x, y]);
      cx = x;
      cy = y;
      lastCtrl = null;
    } else if (C === "H") {
      const x = num() + ox;
      cur.push([x, cy]);
      cx = x;
      lastCtrl = null;
    } else if (C === "V") {
      const y = num() + oy;
      cur.push([cx, y]);
      cy = y;
      lastCtrl = null;
    } else if (C === "C") {
      const x1 = num() + ox;
      const y1 = num() + oy;
      const x2 = num() + ox;
      const y2 = num() + oy;
      const x = num() + ox;
      const y = num() + oy;
      cur.push(...sampleCubic([cx, cy], [x1, y1], [x2, y2], [x, y]));
      lastCtrl = [x2, y2];
      cx = x;
      cy = y;
    } else if (C === "S") {
      const x2 = num() + ox;
      const y2 = num() + oy;
      const x = num() + ox;
      const y = num() + oy;
      const x1 = lastCmd === "C" || lastCmd === "S" ? 2 * cx - (lastCtrl?.[0] ?? cx) : cx;
      const y1 = lastCmd === "C" || lastCmd === "S" ? 2 * cy - (lastCtrl?.[1] ?? cy) : cy;
      cur.push(...sampleCubic([cx, cy], [x1, y1], [x2, y2], [x, y]));
      lastCtrl = [x2, y2];
      cx = x;
      cy = y;
    } else if (C === "Q") {
      const x1 = num() + ox;
      const y1 = num() + oy;
      const x = num() + ox;
      const y = num() + oy;
      cur.push(...sampleQuad([cx, cy], [x1, y1], [x, y]));
      lastCtrl = [x1, y1];
      cx = x;
      cy = y;
    } else if (C === "T") {
      const x = num() + ox;
      const y = num() + oy;
      const x1: number = lastCmd === "Q" || lastCmd === "T" ? 2 * cx - (lastCtrl?.[0] ?? cx) : cx;
      const y1: number = lastCmd === "Q" || lastCmd === "T" ? 2 * cy - (lastCtrl?.[1] ?? cy) : cy;
      cur.push(...sampleQuad([cx, cy], [x1, y1], [x, y]));
      lastCtrl = [x1, y1];
      cx = x;
      cy = y;
    } else if (C === "A") {
      const rx = num();
      const ry = num();
      const rot = num();
      const large = Math.abs(num()) > 0.5;
      const sweep = Math.abs(num()) > 0.5;
      const x = num() + ox;
      const y = num() + oy;
      cur.push(...arcPoints(cx, cy, rx, ry, rot, large, sweep, x, y));
      cx = x;
      cy = y;
      lastCtrl = null;
    } else {
      i++;
      continue;
    }
    lastCmd = C;
  }
  flush(false);
  return subs;
}

const SVG_SKIP_CONTAINERS = new Set([
  "defs",
  "clippath",
  "symbol",
  "mask",
  "pattern",
  "marker",
  "style",
  "script",
  "title",
  "desc",
  "metadata",
  "text",
  "filter",
  "lineargradient",
  "radialgradient",
]);
const SVG_VOID = new Set([
  "path",
  "line",
  "polyline",
  "polygon",
  "rect",
  "circle",
  "ellipse",
  "image",
  "use",
  "stop",
]);

export function parseSvg(text: string): RawFile {
  const warnings: string[] = [];
  const shapes: RawShape[] = [];
  const cleaned = text
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "")
    .replace(/<!DOCTYPE[^>]*>/gi, "");

  const rootMatch = /<svg\b([^>]*)>/i.exec(cleaned);
  const rootAttrs = rootMatch ? parseAttrs(rootMatch[1]) : {};
  const vb = nums(rootAttrs["viewbox"]);
  const hasVB = vb.length === 4 && vb[2] > 0 && vb[3] > 0;
  const widthMm = lengthToMm(rootAttrs.width);
  const heightMm = lengthToMm(rootAttrs.height);
  let scale = 1;
  if (hasVB) {
    if (widthMm !== null) scale = widthMm / vb[2];
    else if (heightMm !== null) scale = heightMm / vb[3];
    else {
      scale = 1;
      warnings.push("SVG has no physical width/height; assumed 1 user unit = 1 mm.");
    }
  } else {
    scale = 25.4 / 96;
    warnings.push("SVG has no viewBox; user units were treated as CSS pixels (96 dpi).");
  }
  const vbX = hasVB ? vb[0] : 0;
  const vbY = hasVB ? vb[1] : 0;
  const vbH = hasVB ? vb[3] : 0;

  const mapper = hasVB
    ? (p: Vec2): Vec2 => [(p[0] - vbX) * scale, vbY + vbH - p[1] === 0 ? 0 : (vbY + vbH - p[1]) * scale]
    : (p: Vec2): Vec2 => [p[0] * scale, p[1] * scale];

  const stack: { tag: string; layer: string; skip: boolean; matrix: Aff }[] = [
    { tag: "svg", layer: "", skip: false, matrix: AFF_ID },
  ];
  let skippedElements = 0;

  const tagRe = /<(\/?)([a-zA-Z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(cleaned))) {
    const closing = m[1] === "/";
    const tag = m[2].toLowerCase();
    const attrText = m[3] ?? "";
    const selfClosing = m[4] === "/" || SVG_VOID.has(tag);
    const top = stack[stack.length - 1];

    if (closing) {
      for (let k = stack.length - 1; k >= 1; k--) {
        if (stack[k].tag === tag) {
          stack.length = k;
          break;
        }
      }
      continue;
    }

    const attrs = parseAttrs(attrText);
    const localMatrix = mulAff(top.matrix, parseTransform(attrs.transform));

    if (tag === "g" || tag === "svg" || tag === "a" || tag === "switch" || tag === "layer") {
      const label =
        attrs["inkscape:label"] || attrs["data-layer"] || attrs["data-name"] || attrs["id"] || top.layer || "";
      if (!selfClosing) stack.push({ tag, layer: label, skip: top.skip, matrix: localMatrix });
      continue;
    }

    if (SVG_SKIP_CONTAINERS.has(tag)) {
      if (!selfClosing) stack.push({ tag, layer: top.layer, skip: true, matrix: localMatrix });
      continue;
    }

    if (top.skip) {
      if (!selfClosing && !SVG_VOID.has(tag)) stack.push({ tag, layer: top.layer, skip: true, matrix: localMatrix });
      continue;
    }

    const layer = attrs["data-layer"] || attrs["inkscape:label"] || attrs["id"] || top.layer || "svg";
    const push = (pts: Vec2[], closed: boolean, kind: string) => {
      const mapped = pts.map((p) => mapper(applyAff(localMatrix, p[0], p[1])));
      const clean = dedupe(mapped, 1e-9);
      if (clean.length >= 2) shapes.push({ layer, points: clean, closed, kind });
    };

    if (tag === "path") {
      for (const sub of parsePathData(attrs.d ?? "")) push(sub.points, sub.closed, "path");
    } else if (tag === "line") {
      push(
        [
          [num0(attrs.x1), num0(attrs.y1)],
          [num0(attrs.x2), num0(attrs.y2)],
        ],
        false,
        "line",
      );
    } else if (tag === "polyline" || tag === "polygon") {
      const n = nums(attrs.points);
      const pts: Vec2[] = [];
      for (let k = 0; k + 1 < n.length; k += 2) pts.push([n[k], n[k + 1]]);
      push(pts, tag === "polygon", tag);
    } else if (tag === "rect") {
      const x = num0(attrs.x);
      const y = num0(attrs.y);
      const w = num0(attrs.width);
      const h = num0(attrs.height);
      if (w > 0 && h > 0) {
        push(
          [
            [x, y],
            [x + w, y],
            [x + w, y + h],
            [x, y + h],
          ],
          true,
          "rect",
        );
      }
    } else if (tag === "circle" || tag === "ellipse") {
      const cx = num0(attrs.cx);
      const cy = num0(attrs.cy);
      const rx = tag === "circle" ? num0(attrs.r) : num0(attrs.rx);
      const ry = tag === "circle" ? num0(attrs.r) : num0(attrs.ry);
      if (rx > 0 && ry > 0) {
        const pts: Vec2[] = [];
        for (let k = 0; k < 48; k++) {
          const a = (k / 48) * Math.PI * 2;
          pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
        }
        push(pts, true, tag);
      }
    } else if (tag === "image" || tag === "use") {
      skippedElements++;
    } else {
      if (!selfClosing && !SVG_VOID.has(tag)) stack.push({ tag, layer: top.layer, skip: true, matrix: localMatrix });
      continue;
    }
    // Shapes are leaves even when written with an explicit closing tag.
  }

  if (skippedElements > 0) warnings.push(`Ignored ${skippedElements} embedded image/use element(s).`);

  if (!hasVB) {
    let maxY = -Infinity;
    for (const s of shapes) for (const p of s.points) if (p[1] > maxY) maxY = p[1];
    if (Number.isFinite(maxY)) {
      for (const s of shapes) s.points = s.points.map(([x, y]) => [x, maxY - y] as Vec2);
    }
  }

  return { format: "svg", units: "mm", shapes, warnings };
}

function num0(v: string | undefined): number {
  const n = Number.parseFloat(v ?? "");
  return Number.isFinite(n) ? n : 0;
}

// ---------------------------------------------------------------------------
// CF2 (Esko Common File Format version 2)
// ---------------------------------------------------------------------------

function cf2LayerForLinetype(t: number): string | null {
  if (t === 1) return "CUT";
  if (t === 2 || t === 4 || t === 5 || t === 6) return "CREASE";
  // 41 = zipper (perforated tear strip) in the CFF2 line-type table (Kodak Prinergy: workflowhelp.kodak.com/x/cYZaEg);
  // CreaseOS's own CF2 export writes tear lines with it.
  if (t === 3 || t === 41) return "PERF";
  if (t >= 40) return "IGNORE";
  return "CUT";
}

export function parseCf2(text: string): RawFile {
  const lines = text.split(/\r?\n/);
  const warnings: string[] = [];
  const shapes: RawShape[] = [];
  const subs = new Map<string, string[]>();
  const main: string[] = [];
  let units: ImportUnit = "mm";
  let section: "none" | "main" | "sub" | "other" = "none";
  let subName: string | null = null;
  let subLines: string[] | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("$BOF")) continue;
    if (line.startsWith("$EOF")) break;
    if (/^MAIN(\s*,|\s|$)/.test(line)) {
      section = "main";
      continue;
    }
    const subMatch = /^SUB(?:\s*,\s*|\s+)(.*)$/.exec(line);
    if (subMatch) {
      section = "sub";
      subName = subMatch[1].trim();
      subLines = [];
      continue;
    }
    if (line === "END" || line === "ENDS") {
      if (section === "sub" && subName && subLines) subs.set(subName, subLines);
      section = "none";
      subName = null;
      subLines = null;
      continue;
    }
    if (line === "ORDER" || line === "AUX" || line === "DIM") {
      section = "other";
      continue;
    }
    if (line === "UM") {
      units = "mm";
      continue;
    }
    if (line === "UI") {
      units = "in";
      continue;
    }
    if (/^(LL|UR|SCALE|V\d)/.test(line)) continue;
    if (section === "main") main.push(line);
    else if (section === "sub" && subLines) subLines.push(line);
  }

  const missingSubs = new Set<string>();
  const I = AFF_ID;

  const run = (cmds: string[], mat: Aff, depth: number) => {
    if (depth > 8) return;
    for (const line of cmds) {
      const f = line.split(",").map((s) => s.trim());
      const cmd = f[0];
      if (cmd === "L") {
        const t = Number.parseInt(f[2] ?? "1", 10);
        const layer = cf2LayerForLinetype(Number.isFinite(t) ? t : 1);
        if (!layer) continue;
        const s = applyAff(mat, num0(f[4]), num0(f[5]));
        const e = applyAff(mat, num0(f[6]), num0(f[7]));
        const pts = dedupe([s, e]);
        if (pts.length === 2 && dist(pts[0], pts[1]) > 1e-6 && layer !== "IGNORE") {
          shapes.push({ layer, points: pts, closed: false, kind: "L" });
        }
      } else if (cmd === "A") {
        const t = Number.parseInt(f[2] ?? "1", 10);
        const layer = cf2LayerForLinetype(Number.isFinite(t) ? t : 1);
        if (!layer || layer === "IGNORE") continue;
        const s: Vec2 = [num0(f[4]), num0(f[5])];
        const e: Vec2 = [num0(f[6]), num0(f[7])];
        const c: Vec2 = [num0(f[8]), num0(f[9])];
        const dir = Number.parseFloat(f[10] ?? "1") < 0 ? -1 : 1;
        const r = Math.hypot(s[0] - c[0], s[1] - c[1]);
        if (r < 1e-9) continue;
        const a0 = Math.atan2(s[1] - c[1], s[0] - c[0]);
        const a1 = Math.atan2(e[1] - c[1], e[0] - c[0]);
        let delta: number;
        if (dist(s, e) < 1e-6) delta = dir * Math.PI * 2;
        else if (dir > 0) delta = ((a1 - a0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        else delta = -(((a0 - a1) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2));
        if (Math.abs(delta) < 1e-6) delta = dir * Math.PI * 2;
        const steps = Math.max(4, Math.min(200, Math.ceil(Math.abs(delta) / (Math.PI / 24))));
        const pts: Vec2[] = [];
        for (let k = 0; k <= steps; k++) {
          const a = a0 + (delta * k) / steps;
          const p = applyAff(mat, c[0] + r * Math.cos(a), c[1] + r * Math.sin(a));
          pts.push(p);
        }
        const clean = dedupe(pts);
        if (clean.length >= 2) shapes.push({ layer, points: clean, closed: false, kind: "A" });
      } else if (cmd === "C") {
        const name = f[1] ?? "";
        const target = subs.get(name);
        if (!target) {
          missingSubs.add(name);
          continue;
        }
        const x = num0(f[2]);
        const y = num0(f[3]);
        const ang = (num0(f[4]) * Math.PI) / 180;
        const sx = f[5] !== undefined && f[5] !== "" ? Number.parseFloat(f[5]) : 1;
        const sy = f[6] !== undefined && f[6] !== "" ? Number.parseFloat(f[6]) : 1;
        const cs = Math.cos(ang);
        const sn = Math.sin(ang);
        const call: Aff = { a: cs * sx, b: sn * sx, c: -sn * sy, d: cs * sy, e: x, f: y };
        run(target, mulAff(mat, call), depth + 1);
      }
    }
  };

  run(main, I, 0);
  if (missingSubs.size > 0) warnings.push(`Missing CF2 subroutines: ${[...missingSubs].join(", ")}.`);
  if (shapes.length === 0) warnings.push("No drawable CF2 geometry found.");
  return { format: "cf2", units, shapes, warnings };
}

// ---------------------------------------------------------------------------
// Detection
// ---------------------------------------------------------------------------

export function detectFormat(fileName: string, text: string): ImportFormat {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (ext === "dxf") return "dxf";
  if (ext === "svg") return "svg";
  if (ext === "cf2") return "cf2";
  if (text.trimStart().startsWith("$BOF")) return "cf2";
  if (/<svg[\s>]/i.test(text)) return "svg";
  if (/^\s*0\s*\r?\nSECTION/m.test(text)) return "dxf";
  return "dxf";
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

function checkDoubledLines(shapes: ImportedShape[]): { count: number; skipped: boolean } {
  const segs: [Vec2, Vec2][] = [];
  for (const s of shapes) {
    if (s.role !== "cut" || s.points.length < 2) continue;
    const n = s.points.length;
    for (let i = 0; i < (s.closed ? n : n - 1); i++) {
      const a = s.points[i];
      const b = s.points[(i + 1) % n];
      if (dist(a, b) > 0.2) segs.push([a, b]);
    }
  }
  if (segs.length > 1500) return { count: 0, skipped: true };
  let count = 0;
  for (let i = 0; i < segs.length; i++) {
    const [a, b] = segs[i];
    const minx = Math.min(a[0], b[0]) - 0.2;
    const maxx = Math.max(a[0], b[0]) + 0.2;
    const miny = Math.min(a[1], b[1]) - 0.2;
    const maxy = Math.max(a[1], b[1]) + 0.2;
    const len = dist(a, b);
    const ux = (b[0] - a[0]) / len;
    const uy = (b[1] - a[1]) / len;
    for (let j = i + 1; j < segs.length; j++) {
      const [c, d] = segs[j];
      if (Math.max(c[0], d[0]) < minx || Math.min(c[0], d[0]) > maxx) continue;
      if (Math.max(c[1], d[1]) < miny || Math.min(c[1], d[1]) > maxy) continue;
      const len2 = dist(c, d);
      if (len2 < 0.2) continue;
      const vx = (d[0] - c[0]) / len2;
      const vy = (d[1] - c[1]) / len2;
      if (Math.abs(ux * vy - uy * vx) > 0.01) continue;
      // Perpendicular distance of c and d from line ab, and of a from cd.
      const offC = Math.abs((c[0] - a[0]) * -uy + (c[1] - a[1]) * ux);
      const offD = Math.abs((d[0] - a[0]) * -uy + (d[1] - a[1]) * ux);
      const offA = Math.abs((a[0] - c[0]) * -vy + (a[1] - c[1]) * vx);
      if (offC > 0.1 || offD > 0.1 || offA > 0.1) continue;
      const t0 = (c[0] - a[0]) * ux + (c[1] - a[1]) * uy;
      const t1 = (d[0] - a[0]) * ux + (d[1] - a[1]) * uy;
      const overlap = Math.min(len, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1));
      if (overlap > 0.3) count++;
    }
  }
  return { count, skipped: false };
}

// ---------------------------------------------------------------------------
// Fold planner
// ---------------------------------------------------------------------------

interface AdjEdge {
  a: number;
  b: number;
  from: Vec2;
  to: Vec2;
  role: "crease" | "perf" | "glue";
}

function insidePoly(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToPolyBoundary(p: Vec2, poly: Vec2[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const d = distPointSegment(p, poly[i], poly[(i + 1) % poly.length]);
    if (d < best) best = d;
  }
  return best;
}

function segIntersectParam(a: Vec2, b: Vec2, p: Vec2, q: Vec2): number | null {
  const rx = b[0] - a[0];
  const ry = b[1] - a[1];
  const sx = q[0] - p[0];
  const sy = q[1] - p[1];
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const qpx = p[0] - a[0];
  const qpy = p[1] - a[1];
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * ry - qpy * rx) / denom;
  const tol = 1e-7;
  if (t < -tol || t > 1 + tol || u < -tol || u > 1 + tol) return null;
  return Math.min(1, Math.max(0, t));
}

// A fold line only splits a cell when the drawn crease runs across it: both
// clipped ends must touch the cell boundary and the middle must be inside.
function segmentCrossesCell(cell: Vec2[], a: Vec2, b: Vec2, eps: number): boolean {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const ts: number[] = [0, 1];
  for (let i = 0; i < cell.length; i++) {
    const t = segIntersectParam(a, b, cell[i], cell[(i + 1) % cell.length]);
    if (t !== null) ts.push(t);
  }
  ts.sort((x, y) => x - y);
  for (let i = 0; i + 1 < ts.length; i++) {
    const t0 = ts[i];
    const t1 = ts[i + 1];
    if (t1 - t0 < 1e-7) continue;
    const tm = (t0 + t1) / 2;
    const m: Vec2 = [a[0] + dx * tm, a[1] + dy * tm];
    if (!insidePoly(m, cell)) continue;
    if (distToPolyBoundary(m, cell) < eps) continue;
    const p0: Vec2 = [a[0] + dx * t0, a[1] + dy * t0];
    const p1: Vec2 = [a[0] + dx * t1, a[1] + dy * t1];
    if (distToPolyBoundary(p0, cell) <= 0.05 && distToPolyBoundary(p1, cell) <= 0.05) return true;
  }
  return false;
}

export function buildFoldPlan(
  rings: Vec2[][],
  foldLines: { a: Vec2; b: Vec2; role: "crease" | "perf" | "glue" }[],
  foldAngle = 90,
): FoldPlan | null {
  if (rings.length === 0) return null;
  const outer = ensureCCW([...rings].sort((x, y) => Math.abs(signedArea(y)) - Math.abs(signedArea(x)))[0]);
  let cells: Vec2[][] = [outer];
  const eps = 0.01;

  for (const fl of foldLines) {
    if (dist(fl.a, fl.b) < 0.5) continue;
    const dx = fl.b[0] - fl.a[0];
    const dy = fl.b[1] - fl.a[1];
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const big = 1e6;
    const a2: Vec2 = [fl.a[0] - ux * big, fl.a[1] - uy * big];
    const b2: Vec2 = [fl.b[0] + ux * big, fl.b[1] + uy * big];
    const posRect: Vec2[] = [
      a2,
      b2,
      [b2[0] + nx * big, b2[1] + ny * big],
      [a2[0] + nx * big, a2[1] + ny * big],
    ];
    const negRect: Vec2[] = [
      a2,
      [a2[0] - nx * big, a2[1] - ny * big],
      [b2[0] - nx * big, b2[1] - ny * big],
      b2,
    ];
    const next: Vec2[][] = [];
    for (const cell of cells) {
      if (!segmentCrossesCell(cell, fl.a, fl.b, eps)) {
        next.push(cell);
        continue;
      }
      let pos: Vec2[][] = [];
      let neg: Vec2[][] = [];
      try {
        pos = pcPolys(pc.intersection([toRing(cell)], [toRing(posRect)]) as unknown as [number, number][][][])
          .map((p) => p[0])
          .filter((r) => r && r.length >= 3);
        neg = pcPolys(pc.intersection([toRing(cell)], [toRing(negRect)]) as unknown as [number, number][][][])
          .map((p) => p[0])
          .filter((r) => r && r.length >= 3);
      } catch {
        next.push(cell);
        continue;
      }
      const posBig = pos.length > 0 ? ensureCCW(pos.sort((p, q) => Math.abs(signedArea(q)) - Math.abs(signedArea(p)))[0]) : null;
      const negBig = neg.length > 0 ? ensureCCW(neg.sort((p, q) => Math.abs(signedArea(q)) - Math.abs(signedArea(p)))[0]) : null;
      const posArea = posBig ? Math.abs(signedArea(posBig)) : 0;
      const negArea = negBig ? Math.abs(signedArea(negBig)) : 0;
      if (posBig && negBig && posArea > eps && negArea > eps) {
        next.push(posBig, negBig);
      } else {
        next.push(cell);
      }
    }
    cells = next;
  }

  const cellIndexAt = (p: Vec2): number => {
    for (let i = 0; i < cells.length; i++) if (pointInPoly(p, cells[i])) return i;
    return -1;
  };

  const edges: AdjEdge[] = [];
  const seen = new Set<string>();
  let insideLines = 0;
  const unmatched: [Vec2, Vec2][] = [];

  for (const fl of foldLines) {
    if (dist(fl.a, fl.b) < 0.5) continue;
    const dx = fl.b[0] - fl.a[0];
    const dy = fl.b[1] - fl.a[1];
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const intervals: { cell: number; t0: number; t1: number }[] = [];
    cells.forEach((cell, ci) => {
      for (let i = 0; i < cell.length; i++) {
        const p = cell[i];
        const q = cell[(i + 1) % cell.length];
        const op = Math.abs((p[0] - fl.a[0]) * nx + (p[1] - fl.a[1]) * ny);
        const oq = Math.abs((q[0] - fl.a[0]) * nx + (q[1] - fl.a[1]) * ny);
        if (op > 0.08 || oq > 0.08) continue;
        const tp = (p[0] - fl.a[0]) * ux + (p[1] - fl.a[1]) * uy;
        const tq = (q[0] - fl.a[0]) * ux + (q[1] - fl.a[1]) * uy;
        const lo = Math.max(0, Math.min(tp, tq));
        const hi = Math.min(len, Math.max(tp, tq));
        if (hi - lo > 0.1) intervals.push({ cell: ci, t0: lo, t1: hi });
      }
    });
    let found = 0;
    for (let i = 0; i < intervals.length; i++) {
      for (let j = i + 1; j < intervals.length; j++) {
        const A = intervals[i];
        const B = intervals[j];
        if (A.cell === B.cell) continue;
        const lo = Math.max(A.t0, B.t0);
        const hi = Math.min(A.t1, B.t1);
        if (hi - lo < 0.2) continue;
        const tm = (lo + hi) / 2;
        const mx = fl.a[0] + ux * tm;
        const my = fl.a[1] + uy * tm;
        const probe = 0.05;
        const ia = cellIndexAt([mx + nx * probe, my + ny * probe]);
        const ib = cellIndexAt([mx - nx * probe, my - ny * probe]);
        if (!((ia === A.cell && ib === B.cell) || (ia === B.cell && ib === A.cell))) continue;
        found++;
        const key = ia < ib ? `${ia}-${ib}` : `${ib}-${ia}`;
        if (seen.has(key)) continue;
        seen.add(key);
        edges.push({
          a: ia,
          b: ib,
          from: [fl.a[0] + ux * lo, fl.a[1] + uy * lo],
          to: [fl.a[0] + ux * hi, fl.a[1] + uy * hi],
          role: fl.role,
        });
      }
    }
    if (found === 0) {
      const mid: Vec2 = [(fl.a[0] + fl.b[0]) / 2, (fl.a[1] + fl.b[1]) / 2];
      const ia = cellIndexAt([mid[0] + nx * 0.05, mid[1] + ny * 0.05]);
      const ib = cellIndexAt([mid[0] - nx * 0.05, mid[1] - ny * 0.05]);
      if (ia < 0 || ib < 0) unmatched.push([fl.a, fl.b]);
      else insideLines++;
    }
  }

  const rootIdx = cells
    .map((c, i) => [i, Math.abs(signedArea(c))] as const)
    .sort((p, q) => q[1] - p[1])[0][0];

  const panels: Panel[] = cells.map((poly, i) => ({
    id: `p${i + 1}`,
    name: `Panel ${i + 1}`,
    parent: null,
    hinge: null,
    polygon: ensureCCW(poly),
    foldDeg: 0,
    role: "wall",
    lift: 0,
  }));

  // BFS from the largest cell.
  const visited = new Set<number>([rootIdx]);
  const queue: number[] = [rootIdx];
  let folds = 0;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const e of edges) {
      const other = e.a === cur ? e.b : e.b === cur ? e.a : -1;
      if (other < 0 || visited.has(other)) continue;
      panels[other].parent = panels[cur].id;
      panels[other].hinge = [e.from, e.to];
      panels[other].foldDeg = foldAngle;
      panels[other].role = e.role === "glue" ? "glue" : e.role === "perf" ? "lid" : "wall";
      visited.add(other);
      queue.push(other);
      folds++;
    }
  }
  panels[rootIdx].role = "bottom";

  return {
    panels,
    roots: [{ panelId: panels[rootIdx].id, target: null, flip: false }],
    connected: visited.size === cells.length,
    folds,
    insideLines,
    unmatched,
  };
}

// ---------------------------------------------------------------------------
// Main import
// ---------------------------------------------------------------------------

export function importDieline(fileName: string, text: string, opts: ImportOptions): ImportResult {
  const format = detectFormat(fileName, text);
  const raw = format === "svg" ? parseSvg(text) : format === "cf2" ? parseCf2(text) : parseDxf(text);
  const scale = unitScale(raw.units, opts.units);
  const issues: ImportIssue[] = [];
  for (const w of raw.warnings) issues.push({ level: "warning", code: "parser", message: w });

  const scaled: RawShape[] = raw.shapes.map((s) => ({
    ...s,
    points: s.points.map(([x, y]) => [x * scale, y * scale] as Vec2),
  }));

  const layerCounts = new Map<string, number>();
  for (const s of scaled) layerCounts.set(s.layer, (layerCounts.get(s.layer) ?? 0) + 1);
  const layers: LayerSummary[] = [...layerCounts.entries()]
    .map(([layer, count]) => ({ layer, role: opts.layerRoles?.[layer] ?? guessRole(layer), count }))
    .sort((a, b) => b.count - a.count);

  const roleOf = (layer: string): ImportRole => opts.layerRoles?.[layer] ?? guessRole(layer);
  const shapes: ImportedShape[] = scaled.map((s) => ({
    layer: s.layer,
    role: roleOf(s.layer),
    points: s.points,
    closed: s.closed,
    kind: s.kind,
  }));

  const cutShapes = shapes.filter((s) => s.role === "cut");
  const foldShapes = shapes.filter((s) => s.role === "crease" || s.role === "perf" || s.role === "glue");

  const outline: Vec2[][] = [];
  const openCutInput: Vec2[][] = [];
  for (const s of cutShapes) {
    if (s.closed) outline.push(ensureCCW(s.points));
    else openCutInput.push(s.points);
  }
  const chains = chainOpenPolylines(openCutInput, 0.05);
  const openCut: Vec2[][] = [];
  for (const c of chains) {
    if (c.closed) outline.push(ensureCCW(c.points));
    else openCut.push(c.points);
  }

  const creases: [Vec2, Vec2][] = [];
  const foldSegments: { a: Vec2; b: Vec2; role: "crease" | "perf" | "glue" }[] = [];
  for (const s of foldShapes) {
    const n = s.points.length;
    for (let i = 0; i < (s.closed ? n : n - 1); i++) {
      const a = s.points[i];
      const b = s.points[(i + 1) % n];
      if (dist(a, b) < 1e-6) continue;
      foldSegments.push({ a, b, role: s.role as "crease" | "perf" | "glue" });
      if (s.role === "crease") creases.push([a, b]);
    }
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of shapes) {
    if (s.role === "ignore") continue;
    for (const [x, y] of s.points) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 0;
    maxY = 0;
  }

  const knifeMm = cutShapes.reduce((sum, s) => sum + polylineLength(s.points, s.closed), 0);
  const creaseMm = shapes
    .filter((s) => s.role === "crease" || s.role === "glue")
    .reduce((sum, s) => sum + polylineLength(s.points, s.closed), 0);
  const perfMm = shapes.filter((s) => s.role === "perf").reduce((sum, s) => sum + polylineLength(s.points, s.closed), 0);
  const blankAreaMm2 = unionArea(outline);

  // --- Checks -------------------------------------------------------------
  if (cutShapes.length === 0) {
    issues.push({ level: "error", code: "no-cut", message: "No cut lines found. Map a layer to Cut to see the blank." });
  }
  if (foldShapes.length === 0 && cutShapes.length > 0) {
    issues.push({ level: "info", code: "no-crease", message: "No crease or fold lines found; the preview stays flat." });
  }
  // An open cut that lies inside the closed outline is a slit (the slots between case flaps, a tear-off cut), which
  // is normal; only open chains that stray outside it mean the outline itself has a gap.
  const insideBlank = (pt: Vec2) =>
    outline.some((ring) => ringContains(ring, pt) || ringDistance(ring, pt) < 0.05);
  const slits = outline.length > 0 ? openCut.filter((c) => c.every(insideBlank)) : [];
  const dangling = openCut.filter((c) => !slits.includes(c));
  if (slits.length > 0) {
    issues.push({
      level: "info",
      code: "slits",
      message: `${slits.length} cut line${slits.length === 1 ? "" : "s"} inside the blank (slits between flaps).`,
    });
  }
  if (dangling.length > 0) {
    const ends: Vec2[] = [];
    for (const c of dangling) {
      ends.push(c[0], c[c.length - 1]);
    }
    let gapPairs = 0;
    for (let i = 0; i < ends.length; i++) {
      for (let j = i + 1; j < ends.length; j++) {
        const d = dist(ends[i], ends[j]);
        if (d > 0.05 && d <= 3) gapPairs++;
      }
    }
    issues.push({
      level: "error",
      code: "open-outline",
      message: `${dangling.length} open cut chain${dangling.length === 1 ? "" : "s"} could not be closed${
        gapPairs > 0 ? ` (${gapPairs} endpoint${gapPairs === 1 ? "" : "s"} within 3 mm — likely a gap)` : ""
      }.`,
    });
  }
  if (format !== "svg") {
    const doubled = checkDoubledLines(shapes);
    if (doubled.skipped) {
      issues.push({ level: "info", code: "doubled-lines", message: "Doubled-line check skipped: too many segments." });
    } else if (doubled.count > 0) {
      issues.push({
        level: "warning",
        code: "doubled-lines",
        message: `${doubled.count} doubled cut line${doubled.count === 1 ? "" : "s"} detected (cut lines drawn on top of each other).`,
      });
    }
  }
  const ignoredCount = shapes.filter((s) => s.role === "ignore").length;
  if (ignoredCount > 0) {
    issues.push({ level: "info", code: "ignored", message: `${ignoredCount} shape(s) on ignored layers.` });
  }

  const foldPlan = outline.length > 0 ? buildFoldPlan(outline, foldSegments, 90) : null;
  if (foldPlan) {
    if (!foldPlan.connected) {
      issues.push({
        level: "warning",
        code: "disconnected",
        message: "Not every panel is connected by crease lines, so the fold preview only includes the connected panels.",
      });
    }
    if (foldPlan.folds === 0 && foldSegments.length > 0) {
      issues.push({ level: "info", code: "flat", message: "Crease lines do not split the outline into panels; nothing to fold." });
    }
  }

  const stats: ImportStats = {
    widthMm: maxX - minX,
    heightMm: maxY - minY,
    blankAreaMm2,
    knifeMm,
    creaseMm,
    perfMm,
    panels: foldPlan ? foldPlan.panels.length : outline.length > 0 ? 1 : 0,
    folds: foldPlan ? foldPlan.folds : 0,
    closedRings: outline.length,
    openChains: openCut.length,
    shapes: shapes.length,
  };

  return {
    format,
    fileName,
    raw,
    shapes,
    layers,
    scale,
    outline,
    openCut,
    creases,
    foldSegments,
    bbox: { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
    issues,
    stats,
    foldPlan,
  };
}

export function importedToDieline(
  result: ImportResult,
  opts: { name?: string; boardId?: string } = {},
): Dieline {
  const { bbox } = result;
  let panels: Panel[];
  let roots: FoldRoot[];
  if (result.foldPlan && result.foldPlan.panels.length > 0) {
    panels = result.foldPlan.panels;
    roots = result.foldPlan.roots;
  } else {
    const flat = result.outline[0] ?? [];
    panels = [
      {
        id: "flat",
        name: "Blank",
        parent: null,
        hinge: null,
        polygon: flat,
        foldDeg: 0,
        role: "bottom",
        lift: 0,
      },
    ];
    roots = [{ panelId: "flat", target: null, flip: false }];
  }
  const board = getBoard(opts.boardId ?? "e-flute-white");
  const base: Dieline = {
    styleId: "imported",
    styleName: opts.name ?? result.fileName.replace(/\.[^.]+$/, ""),
    code: `Imported ${result.format.toUpperCase()}`,
    category: "custom",
    dims: { L: Math.round(bbox.width * 10) / 10, W: Math.round(bbox.height * 10) / 10, H: 0 },
    board,
    panels,
    roots,
    outline: result.outline,
    cuts: result.openCut.flatMap((line) => line.slice(1).map((b, i) => [line[i], b] as [Vec2, Vec2])),
    creases: result.creases,
    marks: result.foldSegments
      .filter((s) => s.role === "perf")
      .map((s) => ({ kind: "perforation" as const, points: [s.a, s.b] })),
    bbox,
    stats: {
      blankAreaMm2: result.stats.blankAreaMm2,
      boardAreaM2: result.stats.blankAreaMm2 / 1_000_000,
      knifeMm: result.stats.knifeMm,
      creaseMm: result.stats.creaseMm + result.stats.perfMm,
    },
  };
  try {
    const mats = foldMatrices(base, 1);
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of panels) {
      const m = mats.get(p.id)!;
      for (const [x, y] of p.polygon) {
        const [, , wz] = transformPoint(m, x, y, p.lift);
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
      }
    }
    if (Number.isFinite(minZ) && Number.isFinite(maxZ) && maxZ - minZ > 0.01) {
      base.dims.H = Math.round((maxZ - minZ) * 10) / 10;
    }
  } catch {
    // Folded height is cosmetic; keep 0 when matrices cannot be resolved.
  }
  return base;
}

// Re-export centroid so the case tool can position labels without another import.
export { centroid };
