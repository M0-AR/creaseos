import type { Dieline, FoldRoot, Panel, Vec2 } from "./types";

export type Mat4 = number[];

export const IDENTITY: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = s;
    }
  }
  return out;
}

export function translation(x: number, y: number, z: number): Mat4 {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
}

export function rotationX(angle: number): Mat4 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
}

export function rotationAxis(ax: number, ay: number, az: number, angle: number): Mat4 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  return [
    t * ax * ax + c,
    t * ax * ay + s * az,
    t * ax * az - s * ay,
    0,
    t * ax * ay - s * az,
    t * ay * ay + c,
    t * ay * az + s * ax,
    0,
    t * ax * az + s * ay,
    t * ay * az - s * ax,
    t * az * az + c,
    0,
    0,
    0,
    0,
    1,
  ];
}

export function centroid(poly: Vec2[]): Vec2 {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    const f = x0 * y1 - x1 * y0;
    a += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  if (Math.abs(a) < 1e-9) {
    let sx = 0;
    let sy = 0;
    for (const [x, y] of poly) {
      sx += x;
      sy += y;
    }
    return [sx / poly.length, sy / poly.length];
  }
  a *= 0.5;
  return [cx / (6 * a), cy / (6 * a)];
}

function hingeMatrix(p: Panel, t: number): Mat4 {
  if (!p.hinge || p.foldDeg === 0) return IDENTITY;
  const [a, b] = p.hinge;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const [cx, cy] = centroid(p.polygon);
  const cross = ux * (cy - a[1]) - uy * (cx - a[0]);
  const sign = cross >= 0 ? 1 : -1;
  const angle = (sign * p.foldDeg * Math.PI * t) / 180;
  return multiply(
    translation(a[0], a[1], 0),
    multiply(rotationAxis(ux, uy, 0, angle), translation(-a[0], -a[1], 0)),
  );
}

export function rootMatrix(root: FoldRoot | undefined, p: Panel, t: number): Mat4 {
  if (!root || (!root.target && !root.flip && !root.rotate)) return IDENTITY;
  const [cx, cy] = centroid(p.polygon);
  const tx = root.target ? cx + (root.target[0] - cx) * t : cx;
  const ty = root.target ? cy + (root.target[1] - cy) * t : cy;
  const tz = root.target ? root.target[2] * t : 0;
  let rot = root.flip ? rotationX(Math.PI * t) : IDENTITY;
  if (root.rotate) {
    // degrees about the engine x, y and z axes, applied in that order after the flip, about the piece's centre
    const [rx, ry, rz] = root.rotate.map((deg) => (deg * Math.PI * t) / 180);
    rot = multiply(rotationAxis(0, 0, 1, rz), multiply(rotationAxis(0, 1, 0, ry), multiply(rotationAxis(1, 0, 0, rx), rot)));
  }
  return multiply(translation(tx, ty, tz), multiply(rot, translation(-cx, -cy, 0)));
}

export function foldMatrices(d: Dieline, t: number): Map<string, Mat4> {
  const clamped = Math.min(1, Math.max(0, t));
  const byId = new Map(d.panels.map((p) => [p.id, p]));
  const roots = new Map(d.roots.map((r) => [r.panelId, r]));
  const out = new Map<string, Mat4>();

  const compute = (p: Panel): Mat4 => {
    const cached = out.get(p.id);
    if (cached) return cached;
    let m: Mat4;
    if (!p.parent) {
      m = rootMatrix(roots.get(p.id), p, clamped);
    } else {
      const parent = byId.get(p.parent);
      if (!parent) throw new Error(`Panel ${p.id} references unknown parent ${p.parent}`);
      const pm = compute(parent);
      m = multiply(pm, hingeMatrix(p, clamped));
    }
    out.set(p.id, m);
    return m;
  };

  for (const p of d.panels) compute(p);
  return out;
}

export function transformPoint(m: Mat4, x: number, y: number, z: number): [number, number, number] {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

export interface Bounds3 {
  min: [number, number, number];
  max: [number, number, number];
}

/** Axis-aligned bounds of every panel corner at fold amount t, in engine space (z up). */
export function foldedBounds(d: Dieline, t: number): Bounds3 {
  const matrices = foldMatrices(d, t);
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const p of d.panels) {
    const m = matrices.get(p.id);
    if (!m) continue;
    for (const [x, y] of p.polygon) {
      const pt = transformPoint(m, x, y, p.lift);
      for (let i = 0; i < 3; i++) {
        if (pt[i] < min[i]) min[i] = pt[i];
        if (pt[i] > max[i]) max[i] = pt[i];
      }
    }
  }
  if (!Number.isFinite(min[0])) {
    const h = d.dims.H || 50;
    return { min: [0, 0, 0], max: [h, h, h] };
  }
  return { min, max };
}

export interface SceneFraming {
  /** Height of the camera target above the floor (three.js y). */
  targetY: number;
  /** Bounding-sphere radius of the folded pack. */
  radius: number;
  /** Camera distance from the target at zoom 1 so the whole pack fits a square view. */
  distance: number;
}

/**
 * Camera framing for a pack standing on the floor. Engine z (height) maps to three.js y,
 * so the target sits halfway up the pack and the distance fits its bounding sphere.
 */
export function sceneFraming(bounds: Bounds3, fovDeg: number, margin = 1.08): SceneFraming {
  const dx = bounds.max[0] - bounds.min[0];
  const dy = bounds.max[1] - bounds.min[1];
  const dz = bounds.max[2] - bounds.min[2];
  const radius = Math.max(20, Math.hypot(dx, dy, dz) / 2);
  const distance = (radius / Math.sin((fovDeg * Math.PI) / 360)) * margin;
  return { targetY: dz / 2, radius, distance };
}

/** Floor shadow opacity for a 0–100 % slider value. */
export function shadowOpacity(percent: number): number {
  const v = Number.isFinite(percent) ? percent : 0;
  return (Math.min(100, Math.max(0, v)) / 100) * 0.55;
}
