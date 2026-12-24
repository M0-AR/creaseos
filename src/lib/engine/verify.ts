import * as polygonClipping from "polygon-clipping";
import type { Polygon, Ring } from "polygon-clipping";
import type { Dieline, Vec2 } from "./types";

const pc =
  "default" in polygonClipping
    ? (polygonClipping as unknown as { default: typeof polygonClipping }).default
    : polygonClipping;

export interface GeometryIssue {
  panel: string;
  problem: string;
}

const TOL = 0.05; // mm: how far a crease end may sit from a panel edge

function area(ring: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    s += x0 * y1 - x1 * y0;
  }
  return s / 2;
}

function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function distToBoundary(p: Vec2, ring: Vec2[]): number {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) d = Math.min(d, distToSegment(p, ring[i], ring[(i + 1) % ring.length]));
  return d;
}

function inside(p: Vec2, ring: Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const o = (p: Vec2, q: Vec2, r: Vec2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a);
  const d2 = o(c, d, b);
  const d3 = o(a, b, c);
  const d4 = o(a, b, d);
  return d1 * d2 < -1e-9 && d3 * d4 < -1e-9;
}

function selfIntersects(ring: Vec2[]): boolean {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsCross(ring[i], ring[(i + 1) % n], ring[j], ring[(j + 1) % n])) return true;
    }
  }
  return false;
}

/**
 * Structural checks on a generated blank. An empty list means: the panel tree is valid, every polygon is a
 * simple shape with area, every crease lies on an edge of both panels it joins, panels do not overlap on the
 * flat sheet (multi-piece structures may set `pieces` so separate parts are not compared), and every cut-out
 * sits inside its panel.
 */
export function verifyDieline(d: Dieline, opts: { allowOverlap?: (a: string, b: string) => boolean } = {}): GeometryIssue[] {
  const issues: GeometryIssue[] = [];
  const byId = new Map(d.panels.map((p) => [p.id, p]));
  if (byId.size !== d.panels.length) issues.push({ panel: "*", problem: "duplicate panel ids" });
  const roots = d.panels.filter((p) => !p.parent);
  if (roots.length === 0) issues.push({ panel: "*", problem: "no root panel" });

  for (const p of d.panels) {
    const bad = (problem: string) => issues.push({ panel: p.id, problem });
    if (p.polygon.length < 3) bad("polygon has fewer than 3 points");
    if (p.polygon.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) bad("polygon has a non-finite point");
    if (Math.abs(area(p.polygon)) < 0.5) bad("polygon has no area");
    if (selfIntersects(p.polygon)) bad("polygon crosses itself");
    // the tree must reach a root without loops
    const seen = new Set<string>();
    let q: string | null = p.id;
    while (q) {
      if (seen.has(q)) {
        bad("parent chain loops");
        break;
      }
      seen.add(q);
      const node = byId.get(q);
      if (!node) {
        bad(`unknown parent ${q}`);
        break;
      }
      q = node.parent;
    }
    if (p.parent) {
      if (!p.hinge) bad("has a parent but no crease");
      else {
        const [a, b] = p.hinge;
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) bad("crease is shorter than 0.5 mm");
        const parent = byId.get(p.parent);
        for (const pt of [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Vec2]) {
          if (distToBoundary(pt, p.polygon) > TOL) bad("crease is not on the panel's edge");
          if (parent && distToBoundary(pt, parent.polygon) > TOL) bad(`crease is not on the edge of ${parent.id}`);
        }
      }
    }
    for (const hole of p.holes ?? []) {
      if (hole.length < 3 || Math.abs(area(hole)) < 0.5) bad("cut-out has no area");
      else if (!hole.every((v) => inside(v, p.polygon) && distToBoundary(v, p.polygon) > 0.2)) bad("cut-out is not inside the panel");
    }
    for (const m of p.marks ?? []) {
      if (m.points.length < 2 || m.points.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) bad(`${m.kind} line is invalid`);
    }
  }

  // panels must not overlap on the flat sheet (shared edges are fine)
  const polys = d.panels.map((p) => [[...p.polygon, p.polygon[0]] as Ring] as Polygon);
  const boxes = d.panels.map((p) => {
    const xs = p.polygon.map((v) => v[0]);
    const ys = p.polygon.map((v) => v[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  });
  for (let i = 0; i < d.panels.length; i++) {
    for (let j = i + 1; j < d.panels.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]) continue;
      if (opts.allowOverlap?.(d.panels[i].id, d.panels[j].id)) continue;
      const overlap = pc.intersection(polys[i], polys[j]);
      const ov = overlap.reduce((s, poly) => s + poly.reduce((t, ring, k) => t + (k === 0 ? 1 : -1) * Math.abs(area(ring.slice(0, -1) as Vec2[])), 0), 0);
      if (ov > 1) issues.push({ panel: d.panels[i].id, problem: `overlaps ${d.panels[j].id} by ${ov.toFixed(1)} mm² on the flat sheet` });
    }
  }
  return issues;
}
