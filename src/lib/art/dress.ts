/**
 * Dresses any dieline with sample-brand artwork: ordinary Studio layers (rect, text, image, barcode, QR) placed per
 * panel, so the result opens in the Studio, folds in 3D and prints like any other design.
 *
 * Each panel's role on the folded pack is worked out from the fold itself: the main face gets the logo, name,
 * tagline and an illustration, the face opposite gets the copy and a barcode, other walls a pattern with the name,
 * tops a pattern with the logo, and glue, dust and tuck flaps a plain colour or nothing. Text reads upright on the
 * folded pack, fits its panel and keeps a 3 mm safe margin.
 */
import { centroid, foldMatrices, foldedBounds, transformPoint } from "../engine/fold";
import type { CategoryId, Dieline, Panel, Vec2 } from "../engine/types";
import { buildBarcodeDrawing, defaultBarcodeOptions, gtinCheckDigit } from "../tools/barcode";
import {
  estimateText,
  isLightColor,
  targetBoxes,
  type ArtworkLayer,
  type BarcodeLayer,
  type ImageLayer,
  type PageBox,
  type QrLayer,
  type RectLayer,
  type TextAlign,
  type TextLayer,
} from "../tools/layers";
import { defaultQrStyle, encodeQr, qrMinWidthMm } from "../tools/qr";
import { BRANDS, type Brand } from "./brands";
import {
  hashString,
  illustrationSvg,
  inkOn,
  logoSvg,
  motifImage,
  patternSvg,
  shapeFillSvg,
  type PatternColors,
  type PatternId,
} from "./motifs";

export { BRANDS };

/** Safe margin from every panel edge for text and codes, in mm. */
export const SAFE_MARGIN_MM = 3;

export interface DressOptions {
  /** Changes the seeded parts of the artwork (confetti, terrazzo, leaves). Default: the brand and structure ids. */
  seed?: string;
}

export type FaceRole = "main" | "info" | "side" | "top" | "bottom" | "secondary" | "flap" | "hidden";

/** How a panel is used by the dressing, with the quarter turns that make its artwork read upright. */
export interface FaceInfo {
  panelId: string;
  role: FaceRole;
  /** Quarter turns clockwise (0–3) applied to upright artwork on this panel. */
  quarter: number;
  orient: "vertical" | "top" | "bottom";
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Pt = [number, number];

interface Face {
  panel: Panel;
  box: PageBox;
  /** Outline in box-local page mm (y down). */
  poly: Pt[];
  holes: Pt[][];
  area: number;
  isRect: boolean;
  orient: "vertical" | "top" | "bottom";
  quarter: number;
  normal: [number, number, number];
  role: FaceRole;
}

interface Frame {
  panelId: string;
  k: number;
  /** Upright width and height. */
  U: number;
  V: number;
  /** Panel box width and height. */
  W: number;
  H: number;
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

const r2 = (v: number) => Math.round(v * 100) / 100;

function polyArea(poly: Pt[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    a += x0 * y1 - x1 * y0;
  }
  return Math.abs(a) / 2;
}

function insidePoly(x: number, y: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function segDist(px: number, py: number, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len2)) : 0;
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}

function edgeDist(x: number, y: number, rings: Pt[][]): number {
  let best = Infinity;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const d = segDist(x, y, ring[i], ring[(i + 1) % ring.length]);
      if (d < best) best = d;
    }
  }
  return best;
}

/** True when every corner of the rect lies inside the outline and outside the holes. */
export function rectInsideOutline(r: Rect, poly: Pt[], holes: Pt[][] = [], tol = 0.05): boolean {
  const xs = [r.x + tol, r.x + r.w - tol];
  const ys = [r.y + tol, r.y + r.h - tol];
  for (const x of xs) {
    for (const y of ys) {
      if (!insidePoly(x, y, poly)) return false;
      if (holes.some((h) => insidePoly(x, y, h))) return false;
    }
  }
  return true;
}

/** Largest axis-aligned rectangle inside the outline (and clear of holes) that keeps `margin` from every edge. */
function safeRect(face: Face, margin: number): Rect {
  const { box } = face;
  if (face.isRect && face.holes.length === 0) {
    return { x: margin, y: margin, w: Math.max(0, box.w - 2 * margin), h: Math.max(0, box.h - 2 * margin) };
  }
  const maxDim = Math.max(box.w, box.h);
  if (maxDim <= 0) return { x: 0, y: 0, w: 0, h: 0 };
  const N = 64;
  const cell = maxDim / N;
  const nx = Math.max(1, Math.ceil(box.w / cell));
  const ny = Math.max(1, Math.ceil(box.h / cell));
  const rings = [face.poly, ...face.holes];
  const need = margin + cell * 0.75;
  const heights = new Array<number>(nx).fill(0);
  let best: Rect = { x: 0, y: 0, w: 0, h: 0 };
  let bestArea = 0;
  for (let j = 0; j < ny; j++) {
    const cy = (j + 0.5) * cell;
    for (let i = 0; i < nx; i++) {
      const cx = (i + 0.5) * cell;
      const ok =
        insidePoly(cx, cy, face.poly) &&
        !face.holes.some((h) => insidePoly(cx, cy, h)) &&
        edgeDist(cx, cy, rings) >= need;
      heights[i] = ok ? heights[i] + 1 : 0;
    }
    // Largest rectangle in the histogram of this row.
    const stack: number[] = [];
    for (let i = 0; i <= nx; i++) {
      const hgt = i < nx ? heights[i] : 0;
      while (stack.length && heights[stack[stack.length - 1]] >= hgt) {
        const top = stack.pop() as number;
        const hh = heights[top];
        const left = stack.length ? stack[stack.length - 1] + 1 : 0;
        const ww = i - left;
        const area = ww * hh;
        if (hh > 0 && area > bestArea) {
          bestArea = area;
          best = { x: left * cell, y: (j - hh + 1) * cell, w: ww * cell, h: hh * cell };
        }
      }
      stack.push(i);
    }
  }
  if (bestArea === 0) return best;
  // Cell centres keep the margin; pull the rectangle in by a quarter cell so its corners do too.
  const inset = cell * 0.25;
  return { x: best.x + inset, y: best.y + inset, w: Math.max(0, best.w - 2 * inset), h: Math.max(0, best.h - 2 * inset) };
}

function makeFrame(face: Face, k: number): Frame {
  const kk = ((k % 4) + 4) % 4;
  const { w: W, h: H } = face.box;
  return { panelId: face.panel.id, k: kk, U: kk % 2 ? H : W, V: kk % 2 ? W : H, W, H };
}

/** Frame (upright) point to box-local page point. */
function toBox(fr: Frame, u: number, v: number): Pt {
  let a = u - fr.U / 2;
  let b = v - fr.V / 2;
  for (let i = 0; i < fr.k; i++) [a, b] = [-b, a];
  return [fr.W / 2 + a, fr.H / 2 + b];
}

/** Box-local page rect to frame rect. */
function boxToFrame(fr: Frame, r: Rect): Rect {
  const pts: Pt[] = [
    [r.x, r.y],
    [r.x + r.w, r.y + r.h],
  ].map(([x, y]) => {
    let a = x - fr.W / 2;
    let b = y - fr.H / 2;
    for (let i = 0; i < fr.k; i++) [a, b] = [b, -a];
    return [a + fr.U / 2, b + fr.V / 2] as Pt;
  });
  const x0 = Math.min(pts[0][0], pts[1][0]);
  const y0 = Math.min(pts[0][1], pts[1][1]);
  return { x: x0, y: y0, w: Math.abs(pts[1][0] - pts[0][0]), h: Math.abs(pts[1][1] - pts[0][1]) };
}

/** Layer geometry (box-local, unrotated size, angle) for a rect given in the frame. */
function placeRect(fr: Frame, r: Rect): { x: number; y: number; w: number; h: number; angle: number } {
  const [cx, cy] = toBox(fr, r.x + r.w / 2, r.y + r.h / 2);
  return { x: r2(cx - r.w / 2), y: r2(cy - r.h / 2), w: r2(r.w), h: r2(r.h), angle: (fr.k * 90) % 360 };
}

function inset(r: Rect, dx: number, dy = dx): Rect {
  return { x: r.x + dx, y: r.y + dy, w: Math.max(0, r.w - 2 * dx), h: Math.max(0, r.h - 2 * dy) };
}

// ---------------------------------------------------------------------------
// Faces: what each panel is on the folded pack
// ---------------------------------------------------------------------------

function snapQuarter(dx: number, dy: number): number {
  const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  return ((Math.round(deg / 90) % 4) + 4) % 4;
}

function analyze(d: Dieline): Face[] {
  const boxes = targetBoxes(d);
  const M = foldMatrices(d, 1);
  const bounds = foldedBounds(d, 1);
  const centre: [number, number, number] = [0, 1, 2].map((i) => (bounds.min[i] + bounds.max[i]) / 2) as [
    number,
    number,
    number,
  ];
  const flatPack = bounds.max[2] - bounds.min[2] < 2;
  const { bbox } = d;

  const toLocal = (box: PageBox, ring: Vec2[]): Pt[] =>
    ring.map(([x, y]) => [x - bbox.minX - box.x, bbox.maxY - y - box.y] as Pt);

  type Raw = { panel: Panel; m: number[]; up: number; wc: [number, number, number] };
  const raw: Raw[] = d.panels.map((p) => {
    const m = M.get(p.id) ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const [cx, cy] = p.polygon.length ? centroid(p.polygon) : [0, 0];
    return { panel: p, m, up: Math.hypot(m[2], m[6]), wc: transformPoint(m, cx, cy, 0) };
  });

  const vertical = (r: Raw) => r.up > 0.35;
  const area = (p: Panel) => (p.polygon.length > 2 ? polyArea(p.polygon as Pt[]) : 0);
  // Reference wall for reading horizontal faces: the front, else the largest wall.
  const walls = raw.filter((r) => vertical(r) && (r.panel.role === "wall" || /front/i.test(r.panel.name)));
  const named = walls.filter((r) => /\bfront\b/i.test(r.panel.name));
  const pickLargest = (list: Raw[]) => list.reduce<Raw | null>((b, r) => (!b || area(r.panel) > area(b.panel) ? r : b), null);
  const ref = pickLargest(named) ?? pickLargest(walls);

  const faces: Face[] = raw.map((r) => {
    const p = r.panel;
    const box = boxes.panels.get(p.id) ?? { x: 0, y: 0, w: 0, h: 0 };
    const poly = toLocal(box, p.polygon);
    // Windows and other cut-outs, plus closed tear or perforation lines (tear-off openings), stay clear of artwork.
    const openings = (p.marks ?? [])
      .filter((mk) => mk.kind !== "reverse-crease" && mk.points.length >= 4)
      .filter((mk) => {
        const a0 = mk.points[0];
        const a1 = mk.points[mk.points.length - 1];
        return Math.hypot(a0[0] - a1[0], a0[1] - a1[1]) < 0.5;
      })
      .map((mk) => mk.points);
    const holes = [...(p.holes ?? []), ...openings].map((h) => toLocal(box, h));
    const a = poly.length > 2 ? polyArea(poly) : 0;
    const isRect = box.w * box.h > 0 && Math.abs(a - box.w * box.h) < box.w * box.h * 0.005;
    const m = r.m;
    let orient: Face["orient"];
    let quarter: number;
    if (vertical(r)) {
      orient = "vertical";
      quarter = snapQuarter(m[2], m[6]);
    } else {
      orient = flatPack || r.wc[2] >= centre[2] - 0.5 ? "top" : "bottom";
      let v: [number, number, number] = [0, 1, 0];
      if (ref && ref !== r) {
        const vx = centre[0] - ref.wc[0];
        const vy = centre[1] - ref.wc[1];
        if (Math.hypot(vx, vy) > 0.5) v = [vx, vy, 0];
      }
      const dx = m[0] * v[0] + m[1] * v[1] + m[2] * v[2];
      const dy = m[4] * v[0] + m[5] * v[1] + m[6] * v[2];
      quarter = Math.hypot(dx, dy) > 1e-6 ? snapQuarter(dx, dy) : 0;
    }
    const nl = Math.hypot(m[8], m[9], m[10]) || 1;
    return {
      panel: p,
      box,
      poly,
      holes,
      area: a,
      isRect,
      orient,
      quarter,
      normal: [m[8] / nl, m[9] / nl, m[10] / nl],
      role: "hidden",
    };
  });

  assignRoles(d, faces);
  return faces;
}

const SKIP_ROLES = new Set(["glue", "dust", "tuck"]);

function assignRoles(d: Dieline, faces: Face[]): void {
  const usable = faces.filter((f) => !SKIP_ROLES.has(f.panel.role) && f.area > 0);
  const score = (f: Face) => {
    let w = f.orient === "bottom" ? 0.35 : f.orient === "top" ? 1.05 : Math.abs(f.normal[2]) > 0.3 ? 0.9 : 1;
    const named = /\b(front|cover)\b/i.test(f.panel.name);
    if (named && f.orient !== "bottom") w *= 1.4;
    if (f.panel.role === "flap" && !named) w *= 0.8;
    if (f.panel.role === "bottom" && f.orient !== "bottom") w *= 0.7;
    // A face mostly taken by a window or opening is scored by the room left around it.
    let room = f.area;
    if (f.holes.length) {
      const s = safeRect(f, SAFE_MARGIN_MM);
      room = Math.min(f.area, s.w * s.h * 1.15);
    }
    return room * w;
  };
  const main = usable.reduce<Face | null>((b, f) => (!b || score(f) > score(b) ? f : b), null);
  for (const f of faces) {
    if (f.panel.role === "glue") f.role = "hidden";
    else if (f.panel.role === "dust" || f.panel.role === "tuck") f.role = "flap";
  }
  if (!main) return;
  main.role = "main";
  if (d.category === "container") {
    for (const f of usable) {
      if (f === main) continue;
      // a back label carries the copy and barcode, like the back of a carton
      if (/\bback\b/i.test(f.panel.name) && f.area > main.area * 0.2) f.role = "info";
      else f.role = f.area > main.area * 0.2 ? "secondary" : "flap";
    }
    return;
  }

  const dot = (a: Face, b: Face) => a.normal[0] * b.normal[0] + a.normal[1] * b.normal[1] + a.normal[2] * b.normal[2];
  const rest = usable.filter((f) => f !== main);
  const opposite = rest.filter((f) => dot(f, main) < -0.7).sort((a, b) => b.area - a.area);
  const fallback = rest.filter((f) => f.orient === "vertical").sort((a, b) => b.area - a.area);
  const info = [...opposite, ...fallback].find((f) => {
    const s = safeRect(f, SAFE_MARGIN_MM);
    return Math.max(s.w, s.h) >= 30 && Math.min(s.w, s.h) >= 18;
  });
  if (info) info.role = "info";

  for (const f of rest) {
    if (f === info) continue;
    const big = f.area >= main.area * 0.18;
    if (f.panel.role === "flap") f.role = big ? "secondary" : "flap";
    else if (f.orient === "vertical") f.role = "side";
    else if (f.orient === "top") f.role = "top";
    else f.role = "bottom";
  }
}

/** Roles and reading direction of every panel, as `dressDieline` uses them. */
export function analyzeFaces(d: Dieline): FaceInfo[] {
  return analyze(d).map((f) => ({ panelId: f.panel.id, role: f.role, quarter: f.quarter, orient: f.orient }));
}

// ---------------------------------------------------------------------------
// Layer building
// ---------------------------------------------------------------------------

interface Ctx {
  brand: Brand;
  d: Dieline;
  seed: string;
  tile: number;
  n: number;
  bg: ArtworkLayer[];
  fg: ArtworkLayer[];
  gtin: string;
}

function nextId(ctx: Ctx, kind: string): string {
  ctx.n += 1;
  return `${ctx.brand.id}-${kind}-${ctx.n}`;
}

const BASE = {
  opacity: 1,
  visible: true,
  locked: false,
  group: null,
};

function addRect(ctx: Ctx, list: "bg" | "fg", fr: Frame, r: Rect, fill: string, name: string, radius = 0): void {
  if (r.w <= 0.2 || r.h <= 0.2) return;
  const layer: RectLayer = {
    ...BASE,
    id: nextId(ctx, "rect"),
    name,
    kind: "rect",
    panelId: fr.panelId,
    ...placeRect(fr, r),
    fill,
    stroke: null,
    strokeWidth: 0.5,
    radius: r2(Math.min(radius, r.w / 2, r.h / 2)),
  };
  ctx[list].push(layer);
}

function addImage(
  ctx: Ctx,
  list: "bg" | "fg",
  fr: Frame,
  r: Rect,
  svg: string,
  name: string,
  fit: ImageLayer["fit"] = "contain",
): void {
  if (r.w <= 0.5 || r.h <= 0.5) return;
  const img = motifImage(svg, r.w, r.h);
  const layer: ImageLayer = {
    ...BASE,
    id: nextId(ctx, "image"),
    name,
    kind: "image",
    panelId: fr.panelId,
    ...placeRect(fr, r),
    src: img.src,
    naturalW: img.naturalW,
    naturalH: img.naturalH,
    fit,
    bleed: "auto",
    solid: "#ffffff",
  };
  ctx[list].push(layer);
}

interface TextSpec {
  name: string;
  text: string;
  font: string;
  weight: number;
  color: string;
  uppercase?: boolean;
  tracking?: number;
  leading?: number;
  align?: TextAlign;
  maxPt?: number;
  minPt?: number;
  /** Most lines the text may wrap to before it is made smaller. */
  maxLines?: number;
}

/** Largest font size (pt) at which the text fits w x h by the Studio's own estimate, with a little slack. */
export function fitTextPt(
  text: string,
  w: number,
  h: number,
  weight: number,
  tracking: number,
  leading: number,
  maxPt: number,
  minPt: number,
  maxLines = 99,
): { pt: number; height: number } | null {
  if (w <= 1 || h <= 1 || !text.trim()) return null;
  const capByHeight = (h * 72) / 25.4 / Math.max(0.5, leading);
  let pt = Math.min(maxPt, capByHeight);
  while (pt >= minPt) {
    const est = estimateText(text, pt, weight, tracking, leading, w * 0.9);
    if (!est.overflow && est.heightMm <= h && est.lines.length <= maxLines) {
      // The wrap at the full width can only use fewer lines, so this height is an upper bound.
      return { pt: Math.round(pt * 10) / 10, height: est.heightMm };
    }
    pt *= 0.92;
  }
  return null;
}

/** Places text centred vertically in the slot. Returns the height used (0 when it does not fit). */
function addText(ctx: Ctx, fr: Frame, slot: Rect, spec: TextSpec): number {
  const upper = spec.uppercase ?? false;
  const text = upper ? spec.text.toUpperCase() : spec.text;
  const tracking = spec.tracking ?? 0;
  const leading = spec.leading ?? 1.15;
  const fit = fitTextPt(text, slot.w, slot.h, spec.weight, tracking, leading, spec.maxPt ?? 96, spec.minPt ?? 4.5, spec.maxLines);
  if (!fit) return 0;
  const h = Math.min(slot.h, fit.height + 0.2);
  const r: Rect = { x: slot.x, y: slot.y + (slot.h - h) / 2, w: slot.w, h };
  const layer: TextLayer = {
    ...BASE,
    id: nextId(ctx, "text"),
    name: spec.name,
    kind: "text",
    panelId: fr.panelId,
    ...placeRect(fr, r),
    text: spec.text,
    fontFamily: spec.font,
    fontSize: fit.pt,
    fontWeight: spec.weight,
    color: spec.color,
    trackingEm: tracking,
    leading,
    uppercase: upper,
    align: spec.align ?? "center",
  };
  ctx.fg.push(layer);
  return h;
}

/** EAN-13 symbol size (mm, quiet zones included) at a magnification in percent. */
function eanOptions(gtin: string, step: BarStep) {
  const base = defaultBarcodeOptions("ean13");
  return { ...base, value: gtin, magnification: step.mag, barHeight: Math.round(base.barHeight * step.height * 100) / 100 };
}

/** Sizes tried for the barcode, largest first: magnification in percent and bar height as a share of the standard. */
interface BarStep {
  mag: number;
  height: number;
}
const BAR_STEPS: BarStep[] = [
  { mag: 100, height: 1 },
  { mag: 90, height: 0.9 },
  { mag: 80, height: 0.8 },
  { mag: 80, height: 0.55 },
];

function eanSize(gtin: string, step: BarStep): { w: number; h: number } | null {
  const built = buildBarcodeDrawing(eanOptions(gtin, step));
  if (!built.ok) return null;
  return { w: built.drawing.widthMm, h: built.drawing.heightMm };
}

function addBarcode(ctx: Ctx, fr: Frame, slot: Rect, alignRight: boolean): Rect | null {
  for (const step of BAR_STEPS) {
    const size = eanSize(ctx.gtin, step);
    if (!size) return null;
    if (size.w <= slot.w && size.h <= slot.h) {
      const r: Rect = {
        x: alignRight ? slot.x + slot.w - size.w : slot.x,
        y: slot.y + slot.h - size.h,
        w: size.w,
        h: size.h,
      };
      const options = eanOptions(ctx.gtin, step);
      const layer: BarcodeLayer = {
        ...BASE,
        id: nextId(ctx, "barcode"),
        name: "Barcode",
        kind: "barcode",
        panelId: fr.panelId,
        ...placeRect(fr, r),
        data: ctx.gtin,
        options,
      };
      ctx.fg.push(layer);
      return r;
    }
  }
  return null;
}

function addQr(ctx: Ctx, fr: Frame, slot: Rect, alignRight: boolean, color: string, bg: string): Rect | null {
  const matrix = encodeQr(ctx.brand.url, "M");
  const min = qrMinWidthMm(matrix);
  const size = Math.min(slot.w, slot.h, 22);
  if (size < min) return null;
  const r: Rect = { x: alignRight ? slot.x + slot.w - size : slot.x, y: slot.y + slot.h - size, w: size, h: size };
  const layer: QrLayer = {
    ...BASE,
    id: nextId(ctx, "qr"),
    name: "QR code",
    kind: "qr",
    panelId: fr.panelId,
    ...placeRect(fr, r),
    text: ctx.brand.url,
    ecc: "M",
    style: { ...defaultQrStyle(), fg: color, bg },
  };
  ctx.fg.push(layer);
  return r;
}

// ---------------------------------------------------------------------------
// Brand helpers
// ---------------------------------------------------------------------------

function patternColors(brand: Brand, id: PatternId): PatternColors {
  const p = brand.palette;
  const strong = isLightColor(p.base) ? p.accent : p.base;
  switch (id) {
    case "checks":
      return { bg: p.paper, fg: [strong, strong] };
    case "stars":
      return { bg: p.base, fg: [p.accent2, p.accent] };
    case "terrazzo":
    case "confetti":
      return { bg: p.base, fg: [p.accent, p.accent2, p.accent3, p.paper] };
    case "leaves":
      return { bg: p.base, fg: [p.accent, p.accent3, p.accent2] };
    default:
      return { bg: p.base, fg: [p.accent, p.accent2, p.accent3] };
  }
}

function nameColor(brand: Brand, bg: string): string {
  const p = brand.palette;
  return isLightColor(p.ink) !== isLightColor(bg) ? p.ink : inkOn(bg, p);
}

function nameSpec(brand: Brand, color: string, maxPt = 96): TextSpec {
  return {
    name: "Brand name",
    text: brand.name,
    font: brand.font,
    weight: brand.nameWeight,
    color,
    uppercase: brand.nameUppercase,
    tracking: brand.nameTracking,
    leading: brand.dir === "rtl" ? 1.5 : 1.02,
    maxPt,
    minPt: 5,
    maxLines: 2,
  };
}

/** The brand's darkest strong colour, for marks on paper-coloured labels. */
function strongColor(brand: Brand): string {
  const p = brand.palette;
  return isLightColor(p.base) ? (isLightColor(p.ink) ? p.accent : p.ink) : p.base;
}

function logoImage(brand: Brand, fill: string, ink: string): string {
  return logoSvg(brand.logo, brand.palette, brand.font, fill, ink, brand.id);
}

// ---------------------------------------------------------------------------
// Backgrounds
// ---------------------------------------------------------------------------

function background(ctx: Ctx, face: Face, kind: { solid: string } | { pattern: PatternId }): void {
  const fr = makeFrame(face, 0);
  const full: Rect = { x: 0, y: 0, w: face.box.w, h: face.box.h };
  if ("solid" in kind && face.isRect) {
    addRect(ctx, "bg", fr, full, kind.solid, "Background");
    return;
  }
  const outline = face.isRect ? undefined : [face.poly];
  const svg =
    "solid" in kind
      ? shapeFillSvg([face.poly], face.box.w, face.box.h, kind.solid)
      : patternSvg(kind.pattern, face.box.w, face.box.h, patternColors(ctx.brand, kind.pattern), {
          seed: ctx.seed,
          tile: ctx.tile,
          offsetX: face.box.x,
          offsetY: face.box.y,
          outline,
        });
  addImage(ctx, "bg", fr, full, svg, "solid" in kind ? "Background" : "Pattern", "stretch");
}

// ---------------------------------------------------------------------------
// Compositions (all in upright frame coordinates)
// ---------------------------------------------------------------------------

type StackItem =
  | { kind: "gap"; weight: number }
  | { kind: "text"; weight: number; spec: TextSpec }
  | { kind: "image"; weight: number; svg: string; name: string };

function stack(ctx: Ctx, fr: Frame, area: Rect, items: StackItem[]): void {
  const total = items.reduce((s, it) => s + it.weight, 0);
  if (total <= 0 || area.h <= 0) return;
  let y = area.y;
  for (const it of items) {
    const h = (area.h * it.weight) / total;
    const slot: Rect = { x: area.x, y, w: area.w, h };
    if (it.kind === "text") addText(ctx, fr, slot, it.spec);
    else if (it.kind === "image") {
      const s = Math.min(slot.w, slot.h);
      if (s >= 4) addImage(ctx, "fg", fr, { x: slot.x + (slot.w - s) / 2, y: slot.y + (slot.h - s) / 2, w: s, h: s }, it.svg, it.name);
    }
    y += h;
  }
}

function mainFace(ctx: Ctx, face: Face, fr: Frame, S: Rect, full: Rect): void {
  const { brand } = ctx;
  const p = brand.palette;
  const rtl = brand.dir === "rtl";
  const aspect = S.w / Math.max(0.01, S.h);
  const illu = illustrationSvg(brand.illustrations[0], p, ctx.seed);
  const edge = face.isRect && face.holes.length === 0;

  // Very small or very long faces: name, with the logo when there is room.
  if (Math.min(S.w, S.h) < 9 || aspect > 2.6) {
    background(ctx, face, { solid: p.base });
    const ink = nameColor(brand, p.base);
    if (S.w < 4 || S.h < 3) return;
    const logoSize = Math.min(S.h, S.w * 0.25);
    let textArea = S;
    if (logoSize >= 8) {
      const lx = rtl ? S.x + S.w - logoSize : S.x;
      addImage(ctx, "fg", fr, { x: lx, y: S.y + (S.h - logoSize) / 2, w: logoSize, h: logoSize }, logoImage(brand, p.paper, p.base), "Logo");
      textArea = { x: rtl ? S.x : S.x + logoSize + 3, y: S.y, w: S.w - logoSize - 3, h: S.h };
    }
    const items: StackItem[] =
      textArea.h >= 16
        ? [
            { kind: "text", weight: 6, spec: nameSpec(brand, ink) },
            { kind: "gap", weight: 0.6 },
            { kind: "text", weight: 2.4, spec: { name: "Tagline", maxLines: 2, text: brand.tagline, font: brand.bodyFont, weight: 500, color: ink, leading: brand.dir === "rtl" ? 1.5 : 1.15 } },
          ]
        : [{ kind: "text", weight: 1, spec: nameSpec(brand, ink) }];
    stack(ctx, fr, textArea, items);
    return;
  }

  const landscape = aspect > 1.2;

  if (brand.layout === "badge") {
    background(ctx, face, { pattern: brand.patterns[0] });
    const cardFill = p.base;
    const ink = nameColor(brand, cardFill);
    const round = aspect > 0.8 && aspect < 1.25;
    let card: Rect;
    if (round) {
      const dia = Math.min(S.w, S.h) * 0.92;
      card = { x: S.x + (S.w - dia) / 2, y: S.y + (S.h - dia) / 2, w: dia, h: dia };
    } else if (landscape) {
      const h = S.h * 0.86;
      const w = Math.min(S.w * 0.9, h * 1.9);
      card = { x: S.x + (S.w - w) / 2, y: S.y + (S.h - h) / 2, w, h };
    } else {
      const w = S.w * 0.88;
      const h = Math.min(S.h * 0.86, w * 1.6);
      card = { x: S.x + (S.w - w) / 2, y: S.y + (S.h - h) / 2, w, h };
    }
    addRect(ctx, "fg", fr, card, cardFill, "Badge", round ? card.w / 2 : Math.min(card.w, card.h) * 0.08);
    // A thin keyline inside the badge.
    const key = inset(card, Math.min(card.w, card.h) * 0.035);
    addRect(ctx, "fg", fr, key, p.accent2, "Badge", round ? key.w / 2 : Math.min(key.w, key.h) * 0.07);
    const keyIn = inset(key, Math.max(0.6, Math.min(key.w, key.h) * 0.012));
    addRect(ctx, "fg", fr, keyIn, cardFill, "Badge", round ? keyIn.w / 2 : Math.min(keyIn.w, keyIn.h) * 0.07);
    const inner = round ? inset(card, card.w * 0.2, card.h * 0.1) : inset(card, card.w * 0.09, card.h * 0.08);
    if (landscape && !round) {
      const colW = Math.min(inner.h, inner.w * 0.4);
      const ix = rtl ? inner.x + inner.w - colW : inner.x;
      addImage(ctx, "fg", fr, { x: ix, y: inner.y + (inner.h - colW) / 2, w: colW, h: colW }, illu, "Illustration");
      const text: Rect = { x: rtl ? inner.x : inner.x + colW + inner.w * 0.05, y: inner.y, w: inner.w - colW - inner.w * 0.05, h: inner.h };
      stack(ctx, fr, text, [
        { kind: "image", weight: 2.6, svg: logoImage(brand, p.accent2, cardFill), name: "Logo" },
        { kind: "gap", weight: 0.4 },
        { kind: "text", weight: 3.2, spec: nameSpec(brand, ink) },
        { kind: "text", weight: 1.3, spec: { name: "Tagline", maxLines: 2, text: brand.tagline, font: brand.bodyFont, weight: 500, color: ink, leading: brand.dir === "rtl" ? 1.5 : 1.15 } },
        { kind: "gap", weight: 0.4 },
        { kind: "text", weight: 0.9, spec: { name: "Product line", maxLines: 1, text: brand.product, font: brand.bodyFont, weight: 700, color: p.accent2, uppercase: true, tracking: 0.08 } },
      ]);
      return;
    }
    stack(ctx, fr, inner, [
      { kind: "text", weight: 0.8, spec: { name: "Eyebrow", maxLines: 1, text: brand.eyebrow, font: brand.bodyFont, weight: 700, color: p.accent2, uppercase: true, tracking: 0.16 } },
      { kind: "gap", weight: 0.2 },
      { kind: "image", weight: round ? 4.2 : 3.8, svg: illu, name: "Illustration" },
      { kind: "gap", weight: 0.3 },
      { kind: "text", weight: 2.2, spec: nameSpec(brand, ink) },
      { kind: "text", weight: 1, spec: { name: "Tagline", maxLines: 2, text: brand.tagline, font: brand.bodyFont, weight: 500, color: ink, leading: brand.dir === "rtl" ? 1.5 : 1.15 } },
      ...(round
        ? []
        : ([
            { kind: "gap", weight: 0.3 },
            { kind: "text", weight: 0.7, spec: { name: "Product line", maxLines: 1, text: brand.product, font: brand.bodyFont, weight: 700, color: p.accent2, uppercase: true, tracking: 0.08 } },
          ] as StackItem[])),
    ]);
    return;
  }

  if (brand.layout === "split") {
    background(ctx, face, { solid: p.base });
    const ink = nameColor(brand, p.base);
    // Colour block with the illustration on a soft sunburst.
    const blockFrac = landscape ? 0.46 : 0.5;
    const block: Rect = landscape
      ? rtl
        ? { x: full.x + full.w * (1 - blockFrac), y: full.y, w: full.w * blockFrac, h: full.h }
        : { x: full.x, y: full.y, w: full.w * blockFrac, h: full.h }
      : { x: full.x, y: full.y, w: full.w, h: full.h * blockFrac };
    const blockIn = edge ? block : intersect(block, S);
    addRect(ctx, "fg", fr, blockIn, p.accent2, "Band");
    const blockSafe = intersect(blockIn, S);
    const s = Math.min(blockSafe.w, blockSafe.h) * 0.86;
    if (s >= 6) {
      addImage(
        ctx,
        "fg",
        fr,
        { x: blockSafe.x + (blockSafe.w - s) / 2, y: blockSafe.y + (blockSafe.h - s) / 2, w: s, h: s },
        illustrationSvg(brand.illustrations[0], { ...p, accent2: p.paper }, ctx.seed),
        "Illustration",
      );
    }
    let rest: Rect;
    if (landscape) {
      const bx0 = blockIn.x;
      const bx1 = blockIn.x + blockIn.w;
      rest = rtl
        ? { x: S.x, y: S.y, w: bx0 - 3 - S.x, h: S.h }
        : { x: bx1 + 3, y: S.y, w: S.x + S.w - bx1 - 3, h: S.h };
    } else {
      const by1 = blockIn.y + blockIn.h;
      rest = { x: S.x, y: by1 + 2, w: S.w, h: S.y + S.h - by1 - 2 };
    }
    if (rest.w > 4 && rest.h > 4) {
      stack(ctx, fr, rest, [
        { kind: "image", weight: 2.2, svg: logoImage(brand, ink, p.base), name: "Logo" },
        { kind: "gap", weight: 0.3 },
        { kind: "text", weight: 2.6, spec: nameSpec(brand, ink) },
        { kind: "text", weight: 1.1, spec: { name: "Tagline", maxLines: 2, text: brand.tagline, font: brand.bodyFont, weight: 500, color: ink, leading: brand.dir === "rtl" ? 1.5 : 1.15 } },
        { kind: "gap", weight: 0.4 },
        { kind: "text", weight: 0.9, spec: { name: "Product line", maxLines: 1, text: brand.product, font: brand.bodyFont, weight: 700, color: p.accent, uppercase: true, tracking: 0.06 } },
        { kind: "text", weight: 0.8, spec: { name: "Net quantity", maxLines: 1, text: brand.net, font: brand.bodyFont, weight: 700, color: ink } },
      ]);
    }
    return;
  }

  // Poster: solid colour, stacked type and illustration, product band at the foot.
  background(ctx, face, { solid: p.base });
  const ink = nameColor(brand, p.base);
  const bandH = Math.min(S.h * 0.17, 40);
  const bandTop = S.y + S.h - bandH;
  const band: Rect = edge ? { x: full.x, y: bandTop, w: full.w, h: full.y + full.h - bandTop } : { x: S.x, y: bandTop, w: S.w, h: bandH };
  addRect(ctx, "fg", fr, band, p.accent, "Band");
  const bandInk = inkOn(p.accent, p);
  const bandText = inset({ x: S.x, y: bandTop, w: S.w, h: S.y + S.h - bandTop }, 2, bandH * 0.12);
  stack(ctx, fr, bandText, [
    { kind: "text", weight: 1.2, spec: { name: "Product line", maxLines: 1, text: brand.product, font: brand.bodyFont, weight: 700, color: bandInk, uppercase: true, tracking: 0.06 } },
    { kind: "text", weight: 1, spec: { name: "Net quantity", maxLines: 1, text: brand.net, font: brand.bodyFont, weight: 500, color: bandInk } },
  ]);
  const top: Rect = { x: S.x, y: S.y, w: S.w, h: bandTop - S.y - 2 };
  if (landscape) {
    const colW = Math.min(top.h, top.w * 0.42);
    const ix = rtl ? top.x + top.w - colW : top.x;
    addImage(ctx, "fg", fr, { x: ix, y: top.y + (top.h - colW) / 2, w: colW, h: colW }, illu, "Illustration");
    const text: Rect = { x: rtl ? top.x : top.x + colW + 4, y: top.y, w: top.w - colW - 4, h: top.h };
    stack(ctx, fr, text, [
      { kind: "text", weight: 0.8, spec: { name: "Eyebrow", maxLines: 1, text: brand.eyebrow, font: brand.bodyFont, weight: 700, color: p.accent2, uppercase: true, tracking: 0.16 } },
      { kind: "gap", weight: 0.3 },
      { kind: "text", weight: 3, spec: nameSpec(brand, ink) },
      { kind: "text", weight: 1.2, spec: { name: "Tagline", maxLines: 2, text: brand.tagline, font: brand.bodyFont, weight: 500, color: ink, leading: brand.dir === "rtl" ? 1.5 : 1.15 } },
    ]);
    return;
  }
  stack(ctx, fr, top, [
    { kind: "image", weight: 1.3, svg: logoImage(brand, p.accent2, p.base), name: "Logo" },
    { kind: "text", weight: 0.6, spec: { name: "Eyebrow", maxLines: 1, text: brand.eyebrow, font: brand.bodyFont, weight: 700, color: p.accent2, uppercase: true, tracking: 0.16 } },
    { kind: "text", weight: 2.1, spec: nameSpec(brand, ink) },
    { kind: "text", weight: 0.9, spec: { name: "Tagline", maxLines: 2, text: brand.tagline, font: brand.bodyFont, weight: 500, color: ink, leading: brand.dir === "rtl" ? 1.5 : 1.15 } },
    { kind: "gap", weight: 0.3 },
    { kind: "image", weight: 4.4, svg: illu, name: "Illustration" },
  ]);
}

function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  return { x, y, w: Math.max(0, x2 - x), h: Math.max(0, y2 - y) };
}

/** Places texts top to bottom at their own sizes; returns the y below the last one. */
function flow(ctx: Ctx, fr: Frame, area: Rect, items: { spec: TextSpec; gap: number }[]): number {
  let y = area.y;
  for (const it of items) {
    const room = area.y + area.h - y;
    if (room < 2) break;
    const used = addTextTop(ctx, fr, { x: area.x, y, w: area.w, h: room }, it.spec);
    if (used > 0) y += used + it.gap;
  }
  return y;
}

/** Like addText, but sets the text at the top of the slot. */
function addTextTop(ctx: Ctx, fr: Frame, slot: Rect, spec: TextSpec): number {
  const before = ctx.fg.length;
  const used = addText(ctx, fr, slot, spec);
  if (used > 0 && ctx.fg.length > before) {
    const layer = ctx.fg[ctx.fg.length - 1];
    ctx.fg[ctx.fg.length - 1] = { ...layer, ...placeRect(fr, { x: slot.x, y: slot.y, w: slot.w, h: used }) };
  }
  return used;
}

function infoFace(ctx: Ctx, face: Face, fr: Frame, S: Rect, full: Rect, pattern: PatternId): void {
  const p = ctx.brand.palette;
  const edge = face.isRect && face.holes.length === 0;
  if (S.w > 180 && S.h > 140) {
    // A large face: the pattern, with the copy on a card so it stays a comfortable size.
    background(ctx, face, { pattern });
    const w = Math.min(S.w * 0.8, 170);
    const h = Math.min(S.h * 0.72, 125);
    const card: Rect = { x: S.x + (S.w - w) / 2, y: S.y + (S.h - h) / 2, w, h };
    addRect(ctx, "fg", fr, card, p.paper, "Label", 4);
    infoContent(ctx, fr, inset(card, 6), null);
    return;
  }
  background(ctx, face, { solid: p.paper });
  infoContent(ctx, fr, S, edge ? full : null);
}

/** Band with the name, product line, description, small print, barcode and QR code. */
function infoContent(ctx: Ctx, fr: Frame, S: Rect, bandFull: Rect | null): void {
  const { brand } = ctx;
  const p = brand.palette;
  const rtl = brand.dir === "rtl";
  const paper = p.paper;
  const ink = isLightColor(p.ink) ? inkOn(paper, p) : p.ink;
  // Header band in the brand colour.
  const headH = Math.min(Math.max(S.h * 0.14, 8), 26);
  const head: Rect = bandFull ? { x: bandFull.x, y: bandFull.y, w: bandFull.w, h: S.y + headH - bandFull.y } : { x: S.x, y: S.y, w: S.w, h: headH };
  addRect(ctx, "fg", fr, head, p.base, "Band");
  addText(ctx, fr, inset({ x: S.x, y: S.y, w: S.w, h: headH }, 1, headH * 0.16), nameSpec(brand, nameColor(brand, p.base), 28));

  const body: Rect = { x: S.x, y: S.y + headH + 3, w: S.w, h: S.h - headH - 3 };
  if (body.h < 8) return;
  // The barcode comes first; the copy takes the room that is left.
  let rowH = 0;
  for (const step of BAR_STEPS) {
    const size = eanSize(ctx.gtin, step);
    if (size && size.w <= body.w && size.h <= body.h * 0.55) {
      rowH = size.h;
      break;
    }
  }
  // Copy in a readable column; bigger panels get bigger type, up to a comfortable size.
  const colW = Math.min(body.w, 150);
  const textH = body.h - (rowH ? rowH + 3 : 0);
  const col: Rect = { x: rtl ? body.x + body.w - colW : body.x, y: body.y, w: colW, h: textH };
  const pt = Math.max(6, Math.min(12, Math.min(colW, textH * 1.6) / 11));
  const align: TextAlign = rtl ? "right" : "left";
  if (col.h > 5) {
    flow(ctx, fr, col, [
      { spec: { name: "Product line", maxLines: 2, text: brand.product, font: brand.bodyFont, weight: 700, color: p.accent, uppercase: true, tracking: 0.05, align, maxPt: pt * 0.95, minPt: 4.5 }, gap: pt * 0.25 },
      { spec: { name: "Description", text: brand.description, font: brand.bodyFont, weight: 400, color: ink, align, leading: 1.3, maxPt: pt, minPt: 4.5 }, gap: pt * 0.3 },
      { spec: { name: "Small print", text: brand.smallPrint, font: brand.bodyFont, weight: 400, color: ink, align, leading: 1.25, maxPt: Math.max(5, pt * 0.62), minPt: 4 }, gap: 0 },
    ]);
  }
  if (!rowH) return;
  const row: Rect = { x: body.x, y: body.y + body.h - rowH, w: body.w, h: rowH };
  const bar = addBarcode(ctx, fr, row, !rtl);
  if (bar) {
    const qrSlot: Rect = rtl
      ? { x: bar.x + bar.w + 3, y: row.y, w: row.x + row.w - (bar.x + bar.w + 3), h: row.h }
      : { x: row.x, y: row.y, w: bar.x - row.x - 3, h: row.h };
    addQr(ctx, fr, qrSlot, rtl, strongColor(brand), paper);
  }
}

function sideFace(ctx: Ctx, face: Face, fr: Frame, S: Rect, pattern: PatternId): void {
  const { brand } = ctx;
  const p = brand.palette;
  background(ctx, face, { pattern });
  if (Math.min(S.w, S.h) < 8) return;
  const tall = S.h > S.w * 1.6;
  if (tall) {
    // A label running up the side, with the name reading bottom to top.
    const pillW = Math.min(S.w * 0.62, 40);
    const pillH = S.h * 0.86;
    const pill: Rect = { x: S.x + (S.w - pillW) / 2, y: S.y + (S.h - pillH) / 2, w: pillW, h: pillH };
    addRect(ctx, "fg", fr, pill, p.paper, "Label", pillW / 2);
    const ink = inkOn(p.paper, p);
    const logo = Math.min(pillW * 0.78, pillH * 0.22);
    addImage(ctx, "fg", fr, { x: pill.x + (pillW - logo) / 2, y: pill.y + pillW * 0.18, w: logo, h: logo }, logoImage(brand, strongColor(brand), p.paper), "Logo");
    // Rotated frame: upright width is the pill's height.
    const vf: Frame = makeFrame({ ...faceStub(fr) }, fr.k + 3);
    const textRectBox = frameRectToBox(fr, {
      x: pill.x + pillW * 0.14,
      y: pill.y + pillW * 0.18 + logo + 3,
      w: pillW * 0.72,
      h: pillH - (pillW * 0.18 + logo + 3) - pillW * 0.3,
    });
    const tr = boxToFrame(vf, textRectBox);
    addText(ctx, vf, tr, { ...nameSpec(brand, ink, 40), name: "Brand name" });
    return;
  }
  const w = S.w * 0.8;
  const h = Math.min(S.h * 0.7, w * 0.5);
  const card: Rect = { x: S.x + (S.w - w) / 2, y: S.y + (S.h - h) / 2, w, h };
  addRect(ctx, "fg", fr, card, p.paper, "Label", h / 2);
  const ink = inkOn(p.paper, p);
  const inner = inset(card, h * 0.35, h * 0.14);
  const logo = Math.min(inner.h, inner.w * 0.3);
  const rtl = brand.dir === "rtl";
  if (logo >= 6) {
    addImage(ctx, "fg", fr, { x: rtl ? inner.x + inner.w - logo : inner.x, y: inner.y + (inner.h - logo) / 2, w: logo, h: logo }, logoImage(brand, strongColor(brand), p.paper), "Logo");
  }
  const tx = logo >= 6 ? { x: rtl ? inner.x : inner.x + logo + 2, y: inner.y, w: inner.w - logo - 2, h: inner.h } : inner;
  addText(ctx, fr, tx, { ...nameSpec(brand, ink, 40), name: "Brand name" });
}

/** A frame stand-in carrying only the panel box (for rotated sub-frames). */
function faceStub(fr: Frame): Face {
  return {
    panel: { id: fr.panelId } as Panel,
    box: { x: 0, y: 0, w: fr.W, h: fr.H },
    poly: [],
    holes: [],
    area: 0,
    isRect: true,
    orient: "vertical",
    quarter: 0,
    normal: [0, 0, 1],
    role: "side",
  };
}

function frameRectToBox(fr: Frame, r: Rect): Rect {
  const a = toBox(fr, r.x, r.y);
  const b = toBox(fr, r.x + r.w, r.y + r.h);
  return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
}

function topFace(ctx: Ctx, face: Face, fr: Frame, S: Rect, pattern: PatternId, withName: boolean): void {
  const { brand } = ctx;
  const p = brand.palette;
  background(ctx, face, { pattern });
  if (Math.min(S.w, S.h) < 8) return;
  if (withName && S.h >= 18) {
    const w = S.w * 0.86;
    const h = Math.min(S.h * 0.8, Math.max(18, w * 0.42));
    const card: Rect = { x: S.x + (S.w - w) / 2, y: S.y + (S.h - h) / 2, w, h };
    addRect(ctx, "fg", fr, card, p.paper, "Label", Math.min(w, h) * 0.18);
    const ink = inkOn(p.paper, p);
    stack(ctx, fr, inset(card, w * 0.08, h * 0.1), [
      { kind: "image", weight: 2.2, svg: logoImage(brand, strongColor(brand), p.paper), name: "Logo" },
      { kind: "gap", weight: 0.2 },
      { kind: "text", weight: 1.6, spec: { ...nameSpec(brand, ink, 36) } },
      { kind: "text", weight: 0.8, spec: { name: "Tagline", maxLines: 2, text: brand.tagline, font: brand.bodyFont, weight: 500, color: ink, leading: brand.dir === "rtl" ? 1.5 : 1.15 } },
    ]);
    return;
  }
  const s = Math.min(S.w, S.h) * 0.62;
  const size = Math.min(s, 70);
  if (size < 6) return;
  // Paper disc behind the mark so it reads on any pattern.
  const disc: Rect = { x: S.x + (S.w - size * 1.12) / 2, y: S.y + (S.h - size * 1.12) / 2, w: size * 1.12, h: size * 1.12 };
  addRect(ctx, "fg", fr, disc, p.paper, "Badge", disc.w / 2);
  addImage(ctx, "fg", fr, { x: S.x + (S.w - size) / 2, y: S.y + (S.h - size) / 2, w: size, h: size }, logoImage(brand, strongColor(brand), p.paper), "Logo");
}

function bottomFace(ctx: Ctx, face: Face, fr: Frame, S: Rect): void {
  const { brand } = ctx;
  const p = brand.palette;
  background(ctx, face, { solid: p.base });
  const size = Math.min(S.w, S.h) * 0.36;
  if (size < 8) return;
  addImage(
    ctx,
    "fg",
    fr,
    { x: S.x + (S.w - size) / 2, y: S.y + (S.h - size) / 2, w: size, h: size },
    logoImage(brand, inkOn(p.base, p), p.base),
    "Logo",
  );
}

/** A wrap label (cans, bottles, jars): info | main | side, edge to edge. */
function wrapLabel(ctx: Ctx, face: Face, fr: Frame, S: Rect, full: Rect): void {
  const { brand } = ctx;
  const p = brand.palette;
  const zone = Math.min(S.w / 3, S.h * 1.1);
  if (S.w < 3 * Math.min(S.h * 0.5, 30)) {
    mainFace(ctx, face, fr, S, full);
    return;
  }
  background(ctx, face, { pattern: brand.patterns[0] });
  const cx = S.x + (S.w - zone) / 2;
  const panel: Rect = { x: cx, y: full.y, w: zone, h: full.h };
  addRect(ctx, "fg", fr, panel, p.base, "Band");
  const ink = nameColor(brand, p.base);
  stack(ctx, fr, inset({ x: cx, y: S.y, w: zone, h: S.h }, zone * 0.08, 0), [
    { kind: "image", weight: 1.6, svg: logoImage(brand, p.accent2, p.base), name: "Logo" },
    { kind: "text", weight: 1.8, spec: nameSpec(brand, ink) },
    { kind: "text", weight: 0.8, spec: { name: "Tagline", maxLines: 2, text: brand.tagline, font: brand.bodyFont, weight: 500, color: ink, leading: brand.dir === "rtl" ? 1.5 : 1.15 } },
    { kind: "image", weight: 3, svg: illustrationSvg(brand.illustrations[0], p, ctx.seed), name: "Illustration" },
    { kind: "text", weight: 0.7, spec: { name: "Net quantity", maxLines: 1, text: brand.net, font: brand.bodyFont, weight: 700, color: ink } },
  ]);
  // Copy and barcode on the left zone.
  const left: Rect = { x: S.x, y: S.y, w: cx - S.x - 4, h: S.h };
  if (left.w > 30 && left.h > 24) {
    const card = inset(left, left.w * 0.04, 0);
    addRect(ctx, "fg", fr, card, p.paper, "Label", 3);
    const inner = inset(card, 3, 3);
    const codeH = Math.min(inner.h * 0.45, 28);
    stack(ctx, fr, { ...inner, h: inner.h - codeH - 2 }, [
      { kind: "text", weight: 2.4, spec: { name: "Description", text: brand.description, font: brand.bodyFont, weight: 400, color: inkOn(p.paper, p), align: "left", leading: 1.3, maxPt: 9 } },
      { kind: "text", weight: 1.2, spec: { name: "Small print", text: brand.smallPrint, font: brand.bodyFont, weight: 400, color: inkOn(p.paper, p), align: "left", leading: 1.25, maxPt: 6.5, minPt: 4 } },
    ]);
    addBarcode(ctx, fr, { x: inner.x, y: inner.y + inner.h - codeH, w: inner.w, h: codeH }, false);
  }
  // Tagline on the right zone.
  const right: Rect = { x: cx + zone + 4, y: S.y, w: S.x + S.w - (cx + zone + 4), h: S.h };
  if (right.w > 20 && right.h > 20) {
    const s = Math.min(right.w, right.h) * 0.5;
    addImage(ctx, "fg", fr, { x: right.x + (right.w - s) / 2, y: right.y + right.h * 0.12, w: s, h: s }, logoImage(brand, p.paper, p.base), "Logo");
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

function median3(a: number, b: number, c: number): number {
  return Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
}

/** A valid EAN-13 in the restricted-circulation range (prefix 20) for this brand and structure. */
export function sampleGtin(brand: Brand, structureId: string): string {
  const tail = String(hashString(`${brand.id}/${structureId}`) % 100000).padStart(5, "0");
  const body = `20${brand.gtinBase.slice(0, 5).padStart(5, "0")}${tail}`;
  return `${body}${gtinCheckDigit(body)}`;
}

/** Studio layers that dress every panel of the dieline in the brand's artwork. */
/** Net quantities for structures with a standard size, so a 330 ml can does not carry a 1 L carton's text. */
const NET_BY_STRUCTURE: Record<string, string> = {
  "can-sleeve": "330 ml",
  "bottle-wrap-label": "330 ml",
  "wine-labels": "750 ml",
  "jar-labels": "370 g",
  "squeeze-tube": "100 ml",
  "lip-balm-label": "4.5 g",
  "candle-jar-wrap": "220 g",
  "paper-cup": "8 oz",
  "gable-top-carton": "1 L",
  "perfume-atomizer-label": "50 ml",
  "dropper-bottle-label": "30 ml",
  "square-jar-label": "340 g",
  "hex-jar-label": "380 g",
  "food-tin-label": "400 g",
  "vial-label": "10 ml",
  "condiment-bottle-labels": "500 ml",
  "handled-jug-label": "3.78 L",
};

export function dressDieline(dieline: Dieline, brandIn: Brand, opts: DressOptions = {}): ArtworkLayer[] {
  const brand = { ...brandIn, net: NET_BY_STRUCTURE[dieline.styleId] ?? brandIn.net };
  const faces = analyze(dieline);
  const { L, W, H } = dieline.dims;
  const med = median3(L, W, H > 1 ? H : Math.min(L, W));
  const ctx: Ctx = {
    brand,
    d: dieline,
    seed: opts.seed ?? `${brand.id}/${dieline.styleId}`,
    tile: Math.min(90, Math.max(10, med * 0.22)),
    n: 0,
    bg: [],
    fg: [],
    gtin: sampleGtin(brand, dieline.styleId),
  };
  const p = brand.palette;
  const sidePattern = brand.patterns[0];
  const topPattern = brand.patterns[1] ?? brand.patterns[0];

  for (const face of faces) {
    if (face.box.w <= 0 || face.box.h <= 0) continue;
    const fr = makeFrame(face, face.quarter);
    const S = boxToFrame(fr, safeRect(face, SAFE_MARGIN_MM));
    const full = boxToFrame(fr, { x: 0, y: 0, w: face.box.w, h: face.box.h });
    switch (face.role) {
      case "hidden":
        break;
      case "flap":
        background(ctx, face, { solid: face.panel.role === "tuck" ? p.accent : p.base });
        break;
      case "main":
        if (dieline.category === "container") wrapLabel(ctx, face, fr, S, full);
        else mainFace(ctx, face, fr, S, full);
        break;
      case "info":
        infoFace(ctx, face, fr, S, full, topPattern);
        break;
      case "side":
        sideFace(ctx, face, fr, S, sidePattern);
        break;
      case "top":
        topFace(ctx, face, fr, S, topPattern, false);
        break;
      case "secondary":
        topFace(ctx, face, fr, S, topPattern, true);
        break;
      case "bottom":
        bottomFace(ctx, face, fr, S);
        break;
    }
  }
  return [...ctx.bg, ...ctx.fg];
}

/** The sample brand that suits a structure best (its own pick, else one for its category), always the same one. */
export function pickBrand(structure: { id: string; category: CategoryId }): Brand {
  const own = BRANDS.find((b) => b.structures.includes(structure.id));
  if (own) return own;
  const fits = BRANDS.filter((b) => b.categories.includes(structure.category));
  const list = fits.length ? fits : BRANDS;
  return list[hashString(structure.id) % list.length];
}
