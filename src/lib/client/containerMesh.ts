// 3D container bodies with their labels: the body is swept from ContainerSpec.profile (a lens or faceted section that keeps
// its girth, so round bodies are lathes, tubes and pouches squeeze flat and jars can be square), and each label panel
// is a finely divided flat mesh whose vertices move from the blank (t = 0) to wrapped around the body (t = 1).
// Engine space, z up, like the panels: the components rotate the group (engine (x, y, z) → three (x, z, −y)). Not
// mirrored: the printed side ends up outside and reads the right way round. Imports are relative so vitest can load
// the pure parts.
import * as THREE from "three";
import * as polygonClipping from "polygon-clipping";
import type { Polygon, Ring } from "polygon-clipping";
import { foldMatrices, transformPoint, type Bounds3 } from "../engine/fold";
import {
  depthAt,
  facetSection,
  profileRadiusAt,
  ringArcs,
  roundAt,
  section,
  sectionAt,
  sectionPoint,
  type BodyShape,
  type ContainerClosure,
  type ContainerMaterial,
  type ContainerSpec,
  type LabelWrap,
  type Section,
} from "../engine/container";
import type { Dieline, Panel, Vec2 } from "../engine/types";

const pc =
  "default" in polygonClipping
    ? (polygonClipping as unknown as { default: typeof polygonClipping }).default
    : polygonClipping;

export type V3 = [number, number, number];

const smooth = (x: number) => {
  const v = Math.min(1, Math.max(0, x));
  return v * v * (3 - 2 * v);
};
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale3 = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm2 = (v: Vec2): Vec2 => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};

/** Label thickness above the body: grows along the wrap so an overlap lies on top of the start, never inside it. */
const EPS0 = 0.12;
const EPS_SPAN = 0.25;

// ---------------------------------------------------------------------------------------------------------------
// Placement plans (pure)
// ---------------------------------------------------------------------------------------------------------------

/** A rigid move from the blank to a standing pose: rotation q about blank point `pivot`, which lands on `target`. */
interface Rigid {
  q: THREE.Quaternion;
  pivot: Vec2;
  target: V3;
}

type Band = Extract<LabelWrap, { mode: "band" }>;
type Cone = Extract<LabelWrap, { mode: "cone" }>;

interface BandPlan {
  mode: "band";
  wrap: Band;
  r0: number;
  reach: number;
  sMin: number;
  sMax: number;
  stand: Rigid;
  fins: Map<string, { edgeX: number; at: number }>;
}
interface ConePlan {
  mode: "cone";
  wrap: Cone;
  sinA: number;
  cosA: number;
  sigma: number;
  apex3: V3;
  reach: number;
  dMin: number;
  dMax: number;
  stand: Rigid;
}
interface DiscPlan {
  mode: "disc" | "floor";
  wrap: Extract<LabelWrap, { mode: "disc" | "floor" }>;
  lift: number;
}
type Plan = BandPlan | ConePlan | DiscPlan;

export interface ContainerPlan {
  spec: ContainerSpec;
  /** Which plan places each panel. */
  byPanel: Map<string, Plan>;
  panels: Map<string, Panel>;
  dieline: Dieline;
}

function basisQuat(ex: V3, ey: V3, ez: V3): THREE.Quaternion {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez));
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

function rigidAt(r: Rigid, p: Vec2, u: number, lift = 0): V3 {
  const q = new THREE.Quaternion().slerp(r.q, u); // identity → q
  const v = new THREE.Vector3(p[0] - r.pivot[0], p[1] - r.pivot[1], 0).applyQuaternion(q);
  const base = lerp3([r.pivot[0], r.pivot[1], 0], r.target, u);
  return [base[0] + v.x, base[1] + v.y, base[2] + v.z + lift * Math.sin(Math.PI * u)];
}

const panelPoints = (panels: Map<string, Panel>, ids: string[]) => ids.flatMap((id) => panels.get(id)?.polygon ?? []);

/** Point on the body for a band label at arc length s (from the front centre) and height z, pushed out by eps. */
function bandPoint(spec: ContainerSpec, w: Band, s: number, z: number, eps: number, cache?: Map<number, Section>): { p: V3; t: V3; n: V3 } {
  const key = Math.round(z * 1000);
  let sec = cache?.get(key);
  if (!sec) {
    sec = sectionAt(spec, z);
    cache?.set(key, sec);
  }
  const k = w.girth > 0 && sec.girth > 0 ? sec.girth / w.girth : 1;
  const sp = sectionPoint(sec, s * k, eps);
  const [cx, cy] = spec.at;
  return { p: [cx + sp.p[0], cy + sp.p[1], z], t: [sp.t[0], sp.t[1], 0], n: [sp.n[0], sp.n[1], 0] };
}

function planBand(spec: ContainerSpec, w: Band, panels: Map<string, Panel>): BandPlan {
  const r0 = w.rollFrom ?? 0;
  const xs = panelPoints(panels, w.panels).map((v) => v[0] - w.frontX);
  const sMin = Math.min(...xs);
  const sMax = Math.max(...xs);
  const reach = Math.max(...xs.map((s) => Math.abs(s - r0)));
  const ys = panelPoints(panels, w.panels).map((v) => v[1]);
  const zRef = w.z0 + (Math.min(...ys) + Math.max(...ys)) / 2 - w.baseY;
  const at = bandPoint(spec, w, r0, zRef, 0);
  const pivot: Vec2 = [w.frontX + r0, w.baseY];
  const foot = bandPoint(spec, w, r0, w.z0, 0);
  const stand: Rigid = { q: basisQuat(at.t, [0, 0, 1], at.n), pivot, target: foot.p };
  const fins = new Map((w.fins ?? []).map((f) => [f.panel, { edgeX: f.edgeX, at: f.at }]));
  return { mode: "band", wrap: w, r0, reach, sMin, sMax, stand, fins };
}

function coneFrame(c: ConePlan, phi: number): { g: V3; h: V3; n: V3 } {
  const { sinA, cosA, sigma } = c;
  const g: V3 = [sinA * Math.sin(phi), -sinA * Math.cos(phi), sigma * cosA];
  const h: V3 = [-sigma * Math.cos(phi), -sigma * Math.sin(phi), 0];
  return { g, h, n: cross(g, h) };
}

function conePolar(c: ConePlan, [x, y]: Vec2): { rho: number; d: number } {
  const { apex, midDeg } = c.wrap;
  const rho = Math.hypot(x - apex[0], y - apex[1]);
  let d = Math.atan2(y - apex[1], x - apex[0]) - (midDeg * Math.PI) / 180;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return { rho, d };
}

function planCone(spec: ContainerSpec, w: Cone, panels: Map<string, Panel>): ConePlan {
  const a = (w.halfAngleDeg * Math.PI) / 180;
  const base: ConePlan = {
    mode: "cone",
    wrap: w,
    sinA: Math.sin(a),
    cosA: Math.cos(a),
    sigma: w.opensUp ? 1 : -1,
    apex3: [spec.at[0], spec.at[1], w.zApex],
    reach: 0,
    dMin: 0,
    dMax: 0,
    stand: { q: new THREE.Quaternion(), pivot: w.apex, target: [0, 0, 0] },
  };
  const polar = panelPoints(panels, w.panels).map((p) => conePolar(base, p));
  const ds = polar.map((p) => p.d);
  base.dMin = Math.min(...ds);
  base.dMax = Math.max(...ds);
  base.reach = Math.max(...ds.map(Math.abs));
  const rhoMid = (Math.min(...polar.map((p) => p.rho)) + Math.max(...polar.map((p) => p.rho))) / 2;
  const m = (w.midDeg * Math.PI) / 180;
  const em: Vec2 = [Math.cos(m), Math.sin(m)];
  const f = coneFrame(base, 0);
  // blank basis (e_m, e_perp, z) → (g, h, n): the world images of the blank x and y axes
  const ex = add3(scale3(f.g, em[0]), scale3(f.h, -em[1]));
  const ey = add3(scale3(f.g, em[1]), scale3(f.h, em[0]));
  base.stand = {
    q: basisQuat(ex, ey, f.n),
    pivot: [w.apex[0] + rhoMid * em[0], w.apex[1] + rhoMid * em[1]],
    target: add3(base.apex3, scale3(f.g, rhoMid)),
  };
  return base;
}

/** Work out once how every panel of a container dieline moves; null for ordinary (folding) structures. */
export function planContainer(d: Dieline): ContainerPlan | null {
  const spec = d.container;
  if (!spec) return null;
  const panels = new Map(d.panels.map((p) => [p.id, p]));
  const byPanel = new Map<string, Plan>();
  const zTop = Math.max(...spec.profile.map((p) => p[1]), spec.closure?.top ?? 0);
  for (const w of spec.wraps) {
    let plan: Plan;
    if (w.mode === "band") plan = planBand(spec, w, panels);
    else if (w.mode === "cone") plan = planCone(spec, w, panels);
    else plan = { mode: w.mode, wrap: w, lift: w.mode === "disc" ? zTop * 0.35 + 20 : 0 };
    for (const id of w.panels) byPanel.set(id, plan);
    if (w.mode === "band") for (const f of w.fins ?? []) byPanel.set(f.panel, plan);
  }
  return { spec, byPanel, panels, dieline: d };
}

function placeBand(spec: ContainerSpec, c: BandPlan, panelId: string, B: Vec2, t: number, cache?: Map<number, Section>): V3 {
  const w = c.wrap;
  const s = B[0] - w.frontX;
  const z = w.z0 + (B[1] - w.baseY);
  const eps = EPS0 + (EPS_SPAN * (s - c.sMin)) / Math.max(1e-6, c.sMax - c.sMin);
  const roll = (reach: number): V3 => {
    const ds = s - c.r0;
    if (Math.abs(ds) <= reach) return bandPoint(spec, w, s, z, eps, cache).p;
    const sb = c.r0 + Math.sign(ds) * reach;
    const e = bandPoint(spec, w, sb, z, eps, cache);
    return add3(e.p, scale3(e.t, s - sb));
  };
  let p: V3;
  if (t <= 0.5) {
    const u = smooth(t / 0.5);
    if (u === 0) return [B[0], B[1], 0];
    const rigid1 = rigidAt(c.stand, B, 1);
    p = add3(rigidAt(c.stand, B, u), scale3(add3(roll(0), scale3(rigid1, -1)), u));
  } else p = roll(smooth((t - 0.5) / 0.5) * c.reach);
  const fin = c.fins.get(panelId);
  if (!fin) return p;
  // seal strips swing out into a flat fin at the end
  const k = smooth((t - 0.8) / 0.2);
  if (k === 0) return p;
  const side = Math.sign(c.r0 - fin.at) || 1;
  const a = bandPoint(spec, w, fin.at, z, 0, cache);
  const own = bandPoint(spec, w, fin.at + side * 0.01, z, 0, cache).n;
  const other = bandPoint(spec, w, fin.at - side * 0.01, z, 0, cache).n;
  const out = norm2([own[0] + other[0], own[1] + other[1]]);
  const dist = Math.abs(B[0] - fin.edgeX);
  const finP: V3 = [a.p[0] + out[0] * dist + own[0] * 0.15, a.p[1] + out[1] * dist + own[1] * 0.15, z];
  return lerp3(p, finP, k);
}

function placeCone(c: ConePlan, B: Vec2, t: number): V3 {
  const { rho, d } = conePolar(c, B);
  const eps = EPS0 + (EPS_SPAN * (d - c.dMin)) / Math.max(1e-9, c.dMax - c.dMin);
  const phiOf = (delta: number) => (-c.sigma * delta) / c.sinA;
  const roll = (reach: number): V3 => {
    if (Math.abs(d) <= reach) {
      const f = coneFrame(c, phiOf(d));
      return add3(add3(c.apex3, scale3(f.g, rho)), scale3(f.n, eps));
    }
    const db = Math.sign(d) * reach;
    const f = coneFrame(c, phiOf(db));
    const dd = d - db;
    return add3(add3(add3(c.apex3, scale3(f.g, rho * Math.cos(dd))), scale3(f.h, rho * Math.sin(dd))), scale3(f.n, eps));
  };
  if (t <= 0.5) {
    const u = smooth(t / 0.5);
    if (u === 0) return [B[0], B[1], 0];
    const rigid1 = rigidAt(c.stand, B, 1);
    return add3(rigidAt(c.stand, B, u), scale3(add3(roll(0), scale3(rigid1, -1)), u));
  }
  return roll(smooth((t - 0.5) / 0.5) * c.reach);
}

function placeDisc(spec: ContainerSpec, c: DiscPlan, B: Vec2, t: number, fold?: number[]): V3 {
  const u = smooth(t);
  const local: V3 = fold ? transformPoint(fold, B[0], B[1], 0) : [B[0], B[1], 0];
  const w = c.wrap;
  const [cx, cy] = spec.at;
  if (w.mode === "disc") {
    const base = lerp3([w.center[0], w.center[1], 0], [cx, cy, w.z], u);
    return [base[0] + local[0] - w.center[0], base[1] + local[1] - w.center[1], base[2] + local[2] + c.lift * Math.sin(Math.PI * u)];
  }
  // floor: turn face down under the body, then press into the oval base
  const rigid: Rigid = { q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI), pivot: w.center, target: [cx, cy, w.z] };
  if (u === 0) return local;
  const fx = Math.max(-1, Math.min(1, (B[0] - w.center[0]) / w.half[0]));
  const fy = Math.max(-1, Math.min(1, (B[1] - w.center[1]) / w.half[1]));
  const sec = sectionAt(spec, w.z + 0.5);
  const half = sec.rho * Math.sin(sec.beta);
  const ux = fx * half * 0.98;
  const psi = Math.asin(Math.max(-1, Math.min(1, ux / Math.max(1e-6, sec.rho))));
  const vEdge = sec.rho * (Math.cos(psi) - Math.cos(sec.beta));
  const pressed: V3 = [cx + ux, cy - fy * vEdge * 0.98, w.z - 0.1];
  const r1 = rigidAt(rigid, B, 1);
  return add3(rigidAt(rigid, B, u), scale3(add3(pressed, scale3(r1, -1)), u));
}

/**
 * Where blank point B of a panel is at wrap amount t (0 flat, 1 wrapped), in engine coordinates. Panels that no wrap
 * covers stay where the fold puts them.
 */
export function placeLabelPoint(plan: ContainerPlan, panelId: string, B: Vec2, t: number, cache?: Map<number, Section>, folds?: Map<string, number[]>): V3 {
  const tt = Math.min(1, Math.max(0, t));
  const c = plan.byPanel.get(panelId);
  if (!c) {
    const m = (folds ?? foldMatrices(plan.dieline, tt)).get(panelId);
    return m ? transformPoint(m, B[0], B[1], 0) : [B[0], B[1], 0];
  }
  if (c.mode === "band") return placeBand(plan.spec, c, panelId, B, tt, cache);
  if (c.mode === "cone") return placeCone(c, B, tt);
  const needsFold = plan.panels.get(panelId)?.parent;
  const fold = needsFold ? (folds ?? foldMatrices(plan.dieline, tt)).get(panelId) : undefined;
  return placeDisc(plan.spec, c, B, tt, fold);
}

/** Bounds of the body and labels at wrap amount t, in engine space, for framing a camera (like foldedBounds). */
export function containerBounds(d: Dieline, t: number): Bounds3 {
  const plan = planContainer(d);
  if (!plan) throw new Error(`${d.styleId} has no container`);
  const { spec } = plan;
  const rounds = [spec.closure, ...(spec.fittings ?? [])].filter((c): c is ContainerClosure => !!c);
  const rMax = Math.max(...spec.profile.map((p) => p[0]), ...rounds.map((c) => c.radius));
  const zMax = Math.max(...spec.profile.map((p) => p[1]), ...rounds.map((c) => c.top));
  const min: V3 = [spec.at[0] - rMax, spec.at[1] - rMax, 0];
  const max: V3 = [spec.at[0] + rMax, spec.at[1] + rMax, zMax];
  for (const [x, y, z] of spec.handle?.path ?? []) {
    const q: V3 = [spec.at[0] + x, spec.at[1] + y, z];
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], q[i] - spec.handle!.radius);
      max[i] = Math.max(max[i], q[i] + spec.handle!.radius);
    }
  }
  const folds = foldMatrices(d, t);
  for (const p of d.panels) {
    for (const v of p.polygon) {
      const q = placeLabelPoint(plan, p.id, v, t, undefined, folds);
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], q[i]);
        max[i] = Math.max(max[i], q[i]);
      }
    }
  }
  return { min, max };
}

// ---------------------------------------------------------------------------------------------------------------
// Label panel meshes: a fine grid clipped to the panel, so the wrap bends smoothly
// ---------------------------------------------------------------------------------------------------------------

function pointInRing(p: Vec2, ring: Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function segmentHitsBox(a: Vec2, b: Vec2, x0: number, y0: number, x1: number, y1: number): boolean {
  // Liang–Barsky clip of segment a→b against the box
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const tests: [number, number][] = [
    [-dx, a[0] - x0],
    [dx, x1 - a[0]],
    [-dy, a[1] - y0],
    [dy, y1 - a[1]],
  ];
  for (const [p, q] of tests) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
      if (t0 > t1) return false;
    }
  }
  return true;
}

/** Triangles covering a panel (with its cut-outs), on a grid of about `step` mm, all wound counter-clockwise. */
export function triangulatePanel(panel: Panel, step: number): { points: Vec2[]; indices: number[] } {
  const rings = [panel.polygon, ...(panel.holes ?? [])];
  const xs = panel.polygon.map((v) => v[0]);
  const ys = panel.polygon.map((v) => v[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const nx = Math.max(1, Math.ceil((maxX - minX) / step));
  const ny = Math.max(1, Math.ceil((maxY - minY) / step));
  const sx = (maxX - minX) / nx;
  const sy = (maxY - minY) / ny;
  const points: Vec2[] = [];
  const indices: number[] = [];
  const ids = new Map<string, number>();
  const vid = (p: Vec2) => {
    const key = `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`;
    let i = ids.get(key);
    if (i === undefined) {
      i = points.length;
      points.push([p[0], p[1]]);
      ids.set(key, i);
    }
    return i;
  };
  const tri = (a: Vec2, b: Vec2, c: Vec2) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) return;
    if (area > 0) indices.push(vid(a), vid(b), vid(c));
    else indices.push(vid(a), vid(c), vid(b));
  };
  const inside = (p: Vec2) => pointInRing(p, panel.polygon) && !(panel.holes ?? []).some((h) => pointInRing(p, h));
  // snapped to a 1e-6 mm grid: polygon-clipping can fail on float slivers where an edge runs along a cell side
  const snap = (v: number) => Math.round(v * 1e6) / 1e6;
  const shape: Polygon = rings.map((r) => [...r, r[0]].map(([x, y]) => [snap(x), snap(y)]) as Ring);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const x0 = minX + i * sx;
      const x1 = i === nx - 1 ? maxX : x0 + sx;
      const y0 = minY + j * sy;
      const y1 = j === ny - 1 ? maxY : y0 + sy;
      const corners: Vec2[] = [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ];
      const crosses = rings.some((r) => r.some((a, k) => segmentHitsBox(a, r[(k + 1) % r.length], x0, y0, x1, y1)));
      if (!crosses) {
        if (corners.every(inside)) {
          tri(corners[0], corners[1], corners[2]);
          tri(corners[0], corners[2], corners[3]);
        }
        continue;
      }
      const cell: Polygon = [[...corners, corners[0]].map(([x, y]) => [snap(x), snap(y)]) as Ring];
      let pieces: Polygon[];
      try {
        pieces = pc.intersection(cell, shape) as Polygon[];
      } catch {
        // rare clipper failure: keep the cell's halves whose centres are inside
        for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
          const m: Vec2 = [(corners[a][0] + corners[b][0] + corners[c][0]) / 3, (corners[a][1] + corners[b][1] + corners[c][1]) / 3];
          if (inside(m)) tri(corners[a], corners[b], corners[c]);
        }
        continue;
      }
      for (const poly of pieces) {
        const [outer, ...holes] = poly.map((r) => r.slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y)));
        const all = [outer, ...holes].flat();
        for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outer, holes)) {
          tri([all[a].x, all[a].y], [all[b].x, all[b].y], [all[c].x, all[c].y]);
        }
      }
    }
  }
  return { points, indices };
}

function densify(ring: Vec2[], step: number): Vec2[] {
  const out: Vec2[] = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Bodies
// ---------------------------------------------------------------------------------------------------------------

const AROUND = 96; // points around a section; a multiple of 4 so the lens corners are vertices

/** Swept body surface around (cx, cy): one ring per profile sample, split into smooth runs at sharp corners. */
export function bodyGeometry(spec: BodyShape, at: Vec2, maxStep = 3): THREE.BufferGeometry {
  const prof = spec.profile;
  // samples along each segment; a run breaks where the outline turns by more than 35°
  const runs: { r: number; z: number }[][] = [[]];
  let lastDir: Vec2 | null = null;
  for (let i = 0; i + 1 < prof.length; i++) {
    const [r0, z0] = prof[i];
    const [r1, z1] = prof[i + 1];
    const len = Math.hypot(r1 - r0, z1 - z0);
    if (len < 1e-6) continue;
    const dir: Vec2 = [(r1 - r0) / len, (z1 - z0) / len];
    const run = runs[runs.length - 1];
    if (lastDir && dir[0] * lastDir[0] + dir[1] * lastDir[1] < Math.cos((35 * Math.PI) / 180)) {
      runs.push([run[run.length - 1]]);
    }
    const cur = runs[runs.length - 1];
    const n = Math.max(1, Math.ceil(len / maxStep));
    for (let k = cur.length === 0 ? 0 : 1; k <= n; k++) cur.push({ r: r0 + ((r1 - r0) * k) / n, z: z0 + ((z1 - z0) * k) / n });
    lastDir = dir;
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const run of runs) {
    if (run.length < 2) continue;
    const g = new THREE.BufferGeometry();
    const pos: number[] = [];
    const idx: number[] = [];
    let around = AROUND;
    for (const { r, z } of run) {
      // the girth follows this sample (bottoms and lids shrink to the axis), squeezed in proportion like the wall
      const r0 = profileRadiusAt(spec, z);
      const sec = spec.facets
        ? facetSection(r, spec.facets, roundAt(spec.facets, z))
        : section(r, r0 > 0 ? Math.min(r, (depthAt(spec, z, r0) * r) / r0) : r);
      const arcs = ringArcs(sec, AROUND);
      around = arcs.length - 1;
      for (const s of arcs) {
        const p = sectionPoint(sec, s).p;
        pos.push(at[0] + p[0], at[1] + p[1], z);
      }
    }
    for (let i = 0; i + 1 < run.length; i++) {
      for (let k = 0; k < around; k++) {
        const a = i * (around + 1) + k;
        const b = a + 1;
        const c = a + around + 1;
        const d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const base = positions.length / 3;
    positions.push(...pos);
    normals.push(...(g.getAttribute("normal").array as Float32Array));
    for (const v of idx) indices.push(base + v);
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

function closureProfile(c: ContainerClosure): Vec2[] {
  const { radius: r, bottom: b, top } = c;
  if (c.shape === "dome") {
    return [[0, b], ...Array.from({ length: 13 }, (_, k) => {
      const a = (k / 12) * (Math.PI / 2);
      return [r * Math.cos(a), b + (top - b) * Math.sin(a)] as Vec2;
    })];
  }
  const e = Math.min(0.8, (top - b) / 4, r / 4);
  return [[0, b], [r - e, b], [r, b + e], [r, top - e], [r - e, top], [0, top]];
}

function contentsProfile(spec: ContainerSpec): Vec2[] | null {
  const c = spec.contents;
  if (!c) return null;
  const pts: Vec2[] = [[0, c.inset]];
  for (const [r, z] of spec.profile) if (r > 0 && z > c.inset && z < c.top) pts.push([Math.max(0.5, r - c.inset), z]);
  if (pts.length === 1) pts.push([Math.max(0.5, profileRadiusAt(spec, c.inset) - c.inset), c.inset]);
  pts.push([Math.max(0.5, profileRadiusAt(spec, c.top) - c.inset), c.top], [0, c.top]);
  return pts;
}

function luminance(hex: string): number {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/** Body materials: brushed metal, tinted glass you can see the contents through, plastic, paper and foil. */
export function bodyMaterial(material: ContainerMaterial, tint: string): THREE.MeshStandardMaterial {
  const color = new THREE.Color(tint);
  switch (material) {
    case "aluminium":
      return new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.3 });
    case "foil":
      return new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.32, side: THREE.DoubleSide });
    case "glass": {
      const opacity = Math.min(0.9, Math.max(0.3, 0.95 - luminance(tint) * 0.7));
      return new THREE.MeshStandardMaterial({ color, metalness: 0.1, roughness: 0.06, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    }
    case "paper":
      return new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.85, side: THREE.DoubleSide });
    default:
      return new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.42, side: THREE.DoubleSide });
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The object
// ---------------------------------------------------------------------------------------------------------------

interface LabelPart {
  panel: Panel;
  mesh: THREE.Mesh;
  flat: Vec2[];
  line?: THREE.LineLoop;
  lineFlat?: Vec2[];
}

interface ContainerState {
  plan: ContainerPlan;
  labels: LabelPart[];
  labelMaterials: THREE.MeshStandardMaterial[];
}

export interface ContainerObjectOptions {
  t: number;
  /** Artwork for the labels, mapped in blank coordinates like StudioPreview3D (repeat 1 / bbox, offset −min). */
  texture?: THREE.Texture;
  /** Label colour when there is no texture. */
  boardColor?: string;
  /** Per-panel label colour (overrides boardColor), e.g. the role tints of the fold preview. */
  panelColor?: (p: Panel) => string;
  /** Draw each label panel's outline (the fold preview's dieline look). */
  outline?: boolean;
}

/** The label mesh size: about 70 cells along the panel's longer side, 1.5–6 mm each. */
const stepFor = (p: Panel) => {
  const xs = p.polygon.map((v) => v[0]);
  const ys = p.polygon.map((v) => v[1]);
  return Math.min(6, Math.max(1.5, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 70));
};

/**
 * The body (with its closure and contents) and every label panel of a container dieline, at wrap amount t. Engine
 * space, z up: add it to a group rotated like the panels (rotation.x = −π/2, not mirrored).
 */
export function buildContainerObject(dieline: Dieline, opts: ContainerObjectOptions): THREE.Group {
  const plan = planContainer(dieline);
  if (!plan) throw new Error(`${dieline.styleId} has no container`);
  const { spec } = plan;
  const group = new THREE.Group();
  group.name = dieline.styleName || "Container";

  const body = new THREE.Mesh(bodyGeometry(spec, spec.at), bodyMaterial(spec.material, spec.tint));
  body.name = "Body";
  body.renderOrder = 2; // see-through glass after the contents and labels
  group.add(body);
  const inside = contentsProfile(spec);
  if (inside && spec.contents) {
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.contents.tint), roughness: 0.25, metalness: 0 });
    const m = new THREE.Mesh(bodyGeometry({ profile: inside, facets: spec.facets }, spec.at), mat);
    m.name = "Contents";
    group.add(m);
  }
  const rounds = [spec.closure, ...(spec.fittings ?? [])];
  rounds.forEach((c, i) => {
    if (!c) return;
    const m = new THREE.Mesh(bodyGeometry({ profile: closureProfile(c) }, spec.at, 1.5), bodyMaterial(c.material, c.tint));
    m.name = i === 0 ? "Closure" : "Fitting";
    if (c.material === "glass") m.renderOrder = 1;
    group.add(m);
  });
  if (spec.handle) {
    const h = spec.handle;
    const curve = new THREE.CatmullRomCurve3(h.path.map(([x, y, z]) => new THREE.Vector3(spec.at[0] + x, spec.at[1] + y, z)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, h.radius, 16, false), bodyMaterial(h.material, h.tint));
    m.name = "Handle";
    group.add(m);
  }

  const labels: LabelPart[] = [];
  const labelMaterials: THREE.MeshStandardMaterial[] = [];
  const shared = opts.panelColor ? null : new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.boardColor ?? "#f4f1ea"), roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
  if (shared) labelMaterials.push(shared);
  for (const p of dieline.panels) {
    const { points, indices } = triangulatePanel(p, stepFor(p));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(points.length * 3), 3));
    // UVs are blank coordinates, as ShapeGeometry gives the folding panels
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(points.flat(), 2));
    geo.setIndex(indices);
    let mat = shared;
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(opts.panelColor!(p)), roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
      labelMaterials.push(mat);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = p.name || p.id;
    group.add(mesh);
    const part: LabelPart = { panel: p, mesh, flat: points };
    if (opts.outline) {
      const lineFlat = densify(p.polygon, stepFor(p));
      const lg = new THREE.BufferGeometry();
      lg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(lineFlat.length * 3), 3));
      part.line = new THREE.LineLoop(lg, new THREE.LineBasicMaterial({ color: 0x4c1d95, transparent: true, opacity: 0.42 }));
      part.lineFlat = lineFlat;
      group.add(part.line);
    }
    labels.push(part);
  }
  // paper and film catch less of the room reflection than metal and glass, so the print keeps its colours
  for (const m of labelMaterials) m.envMapIntensity = 0.35;
  const state: ContainerState = { plan, labels, labelMaterials };
  group.userData.container = state;
  if (opts.texture) setContainerTexture(group, opts.texture);
  updateContainerObject(group, opts.t);
  return group;
}

/** Move the labels to wrap amount t (0 flat, 1 wrapped round the body). */
export function updateContainerObject(group: THREE.Group, t: number): void {
  const state = group.userData.container as ContainerState | undefined;
  if (!state) return;
  const cache = new Map<number, Section>();
  const folds = foldMatrices(state.plan.dieline, Math.min(1, Math.max(0, t)));
  for (const part of state.labels) {
    const attr = part.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    part.flat.forEach((v, i) => {
      const [x, y, z] = placeLabelPoint(state.plan, part.panel.id, v, t, cache, folds);
      attr.setXYZ(i, x, y, z);
    });
    attr.needsUpdate = true;
    part.mesh.geometry.computeVertexNormals();
    part.mesh.geometry.computeBoundingSphere();
    if (part.line && part.lineFlat) {
      const la = part.line.geometry.getAttribute("position") as THREE.BufferAttribute;
      part.lineFlat.forEach((v, i) => {
        const [x, y, z] = placeLabelPoint(state.plan, part.panel.id, v, t, cache, folds);
        la.setXYZ(i, x, y, z + (t < 0.02 ? 0.05 : 0));
      });
      la.needsUpdate = true;
      part.line.geometry.computeBoundingSphere();
    }
  }
}

/** Put artwork on every label panel (texture mapped in blank coordinates). */
export function setContainerTexture(group: THREE.Group, texture: THREE.Texture | null): void {
  const state = group.userData.container as ContainerState | undefined;
  if (!state) return;
  for (const m of state.labelMaterials) {
    m.map = texture;
    if (texture) m.color.set(0xffffff);
    m.needsUpdate = true;
  }
}

/** The label materials of a container object (for callers that manage textures themselves). */
export function containerLabelMaterials(group: THREE.Group): THREE.MeshStandardMaterial[] {
  return (group.userData.container as ContainerState | undefined)?.labelMaterials ?? [];
}
