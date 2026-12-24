// Shapes batch (DM-SHP): polygon prism cartons, a triangular bar pack, a pillow box, perfume and wine cartons with a
// neck insert, and tissue / tear-off dispenser cartons. Rules come from the research notes of 2026-12-24
// (01 catalogues, 02 market sectors, 03 construction geometry, 05 luxury and specialty).
import { clamp, defineStructure, r05, rect } from "../dieline";
import type { Blank } from "../dieline";
import type { BuildInput, StructureDef, Vec2 } from "../types";

const DEG = Math.PI / 180;
const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const along = (a: Vec2, u: Vec2, k: number): Vec2 => [a[0] + k * u[0], a[1] + k * u[1]];
const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const cross = (a: Vec2, b: Vec2) => a[0] * b[1] - a[1] * b[0];
const norm = (a: Vec2) => Math.hypot(a[0], a[1]);
const unit = (a: Vec2): Vec2 => [a[0] / (norm(a) || 1), a[1] / (norm(a) || 1)];
const floor05 = (v: number) => Math.floor(v * 2) / 2;
const mean = (pts: Vec2[]): Vec2 => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

/** Closed ellipse as a polygon (`closed` repeats the first point, for an open-polyline mark). */
function ellipse(c: Vec2, rx: number, ry: number, segs: number, closed = false): Vec2[] {
  const pts = Array.from({ length: segs }, (_, i): Vec2 => [c[0] + rx * Math.cos((2 * Math.PI * i) / segs), c[1] + ry * Math.sin((2 * Math.PI * i) / segs)]);
  return closed ? [...pts, pts[0]] : pts;
}

// ---------------------------------------------------------------------------------------------------------------
// Prism carton: a tube of walls (one per edge of the cross-section P, counter-clockwise) with a glue flap, closed at
// each end by a tuck lid, a seal end (outer + inner flap) or a crash-lock bottom. Walls run along x, the tube along y.
// ---------------------------------------------------------------------------------------------------------------
type End =
  | { kind: "tuck"; lid: number; tuck: number } // lid on wall `lid`, tuck on the lid edge that meets wall `tuck`
  | { kind: "seal"; lid: number; inner: number } // outer flap = full lid on wall `lid`, shorter inner flap on `inner`
  | { kind: "crash"; major: number }; // four-wall crash-lock: majors on walls major and major + 2

interface EndNames {
  lid: string;
  tuck: string;
  dust: string;
  inner: string;
}
const TOP: EndNames = { lid: "Top lid", tuck: "Top tuck", dust: "Top dust flap", inner: "Inner end flap" };
const BOTTOM: EndNames = { lid: "Bottom lid", tuck: "Bottom tuck", dust: "Bottom dust flap", inner: "Inner end flap" };
const END: EndNames = { lid: "End lid", tuck: "End tuck", dust: "End dust flap", inner: "Inner end flap" };
const SEAL_END: EndNames = { ...END, lid: "Outer end flap" };

interface PrismOpts {
  P: Vec2[];
  length: number;
  names?: string[];
  top: End;
  bottom: End;
  /** "bottom" = the bottom lid (or the first crash-lock major) lies on the table; a number = that wall does. */
  root: "bottom" | number;
  tuckDepth: number;
  endNames?: [EndNames, EndNames];
}

interface PrismInfo {
  /** Centre of the folded carton's footprint (where the bottom sits), in world x/y. */
  foot: Vec2;
  /** Right-most x of the carton blank, so a second piece can sit beside it. */
  maxX: number;
}

/** P copied onto the end edge of wall m: v_m at (x0, y0), v_m+1 at (x0 + |e_m|, y0), interior towards s·y. */
function placeP(P: Vec2[], m: number, x0: number, y0: number, s: number): Vec2[] {
  const n = P.length;
  const o = P[m];
  const u = unit(sub(P[(m + 1) % n], o));
  const nn: Vec2 = [-u[1], u[0]];
  return P.map((_, i): Vec2 => {
    const d = sub(P[(m + i) % n], o);
    return [x0 + dot(d, u), y0 + s * dot(d, nn)];
  });
}

/** Tuck flap on lid edge q1→q2: inset from both corners, with a 2–3 mm lead-in bevel (note 03). */
function tuckOn(q1: Vec2, q2: Vec2, lidCentre: Vec2, depth: number) {
  const u = unit(sub(q2, q1));
  let o: Vec2 = [u[1], -u[0]];
  if (dot(o, sub(q1, lidCentre)) < 0) o = [-o[0], -o[1]];
  const l = norm(sub(q2, q1));
  const inset = Math.min(3, 0.06 * l);
  const A = along(q1, u, inset);
  const B = along(q2, u, -inset);
  const bev = Math.min(2.5, 0.2 * (l - 2 * inset));
  return { hinge: [A, B] as [Vec2, Vec2], polygon: [A, B, along(along(B, o, depth), u, -bev), along(along(A, o, depth), u, bev)] };
}

function prism(b: Blank, o: PrismOpts): PrismInfo {
  const { P, length: Lt } = o;
  const n = P.length;
  const lens = P.map((p, i) => norm(sub(P[(i + 1) % n], p)));
  // turn (exterior) angle at each vertex; the wall fold at that vertex
  const ext = P.map((p, i) => {
    const a = sub(p, P[(i + n - 1) % n]);
    const c = sub(P[(i + 1) % n], p);
    return Math.atan2(cross(a, c), dot(a, c));
  });
  const xs = lens.reduce((acc, l) => [...acc, acc[acc.length - 1] + l], [0]);
  const wid = (i: number) => `wall-${i + 1}`;
  const bottomWall = o.bottom.kind === "crash" ? o.bottom.major : o.bottom.lid;
  const r = o.root === "bottom" ? bottomWall : o.root;

  for (let i = 0; i < n; i++) {
    const parent = i === r ? null : i > r ? wid(i - 1) : wid(i + 1);
    const hx = i > r ? xs[i] : xs[i + 1];
    b.add({
      id: wid(i),
      name: o.names?.[i] ?? `Wall ${i + 1}`,
      parent,
      hinge: parent ? [[hx, 0], [hx, Lt]] : null,
      polygon: rect(xs[i], 0, lens[i], Lt),
      foldDeg: parent ? ext[i > r ? i : i + 1] / DEG : 0,
      role: "wall",
    });
  }
  // Glue flap 13–19 mm (min 5) with a 15° taper (note 03: Packmage; ArtiosCAD StyleMaker, rule of thumb).
  const g = clamp(r05(Math.min(...lens) * 0.3), 6, 18);
  const taper = g * Math.tan(15 * DEG);
  b.add({
    id: "glue",
    name: "Glue flap",
    parent: wid(n - 1),
    hinge: [[xs[n], 0], [xs[n], Lt]],
    polygon: [[xs[n], 0], [xs[n] + g, taper], [xs[n] + g, Lt - taper], [xs[n], Lt]],
    foldDeg: ext[0] / DEG,
    role: "glue",
    lift: 0.2,
  });

  // Dust-flap side angle at vertex v: at most half the corner angle (flaps of neighbouring walls must not clash
  // when folded in) and at most the turn angle (on the flat sheet a lid's edge leaves that corner at that angle).
  const sideAngle = (v: number) => Math.min((Math.PI - ext[v % n]) / 2, ext[v % n]) - 3 * DEG;

  (["top", "bottom"] as const).forEach((side, si) => {
    const spec = side === "top" ? o.top : o.bottom;
    const N = o.endNames?.[si] ?? (side === "top" ? TOP : BOTTOM);
    const ye = side === "top" ? Lt : 0;
    const s = side === "top" ? 1 : -1;
    const on = (i: number) => ({ parent: wid(i), hinge: [[xs[i], ye], [xs[i + 1], ye]] as [Vec2, Vec2] });
    const box = (i: number, depth: number) => (s > 0 ? rect(xs[i], ye, lens[i], depth) : rect(xs[i], ye - depth, lens[i], depth));

    if (spec.kind === "crash") {
      // Crash-lock (ECMA A60.20 / FEFCO 0713): bottom panels ≈ W/2 deep, a 45° crease bisecting the corner cuts off
      // the glue web, two glue points on opposite corners (note 03: US2569335, boxdielines). Major depth W/2 + 5 %
      // overlap for the hooks is a rule of thumb.
      const a = spec.major;
      for (const [i, name] of [[a, "Back bottom lock"], [(a + 2) % n, "Front bottom lock"]] as const) {
        const depth = Math.min(r05(0.55 * lens[(i + 1) % n]), lens[i] - 5);
        const [xa, xb] = [xs[i], xs[i + 1]];
        const y1 = ye + s * depth;
        const id = i === a ? `${side}-lid` : `${side}-lock-${i + 1}`;
        b.add({ id, name, ...on(i), polygon: [[xa, ye], [xb, ye], [xb - depth, y1], [xa, y1]], foldDeg: 90, role: "bottom", lift: i === a ? 0 : 0.35 });
        b.add({ id: `${side}-web-${i + 1}`, name: "Glue triangle", parent: id, hinge: [[xb, ye], [xb - depth, y1]], polygon: [[xb, ye], [xb, y1], [xb - depth, y1]], foldDeg: 180, role: "glue", lift: -0.1 });
      }
      for (const i of [(a + 1) % n, (a + 3) % n]) {
        const depth = floor05(0.45 * Math.min(lens[i], lens[(i + 1) % n]));
        const y1 = ye + s * depth;
        b.add({ id: `${side}-lock-${i + 1}`, name: "Side bottom lock", ...on(i), polygon: [[xs[i], ye], [xs[i + 1], ye], [xs[i + 1] - depth, y1], [xs[i] + depth, y1]], foldDeg: 90, role: "bottom", lift: 0.2 });
      }
      return;
    }

    const m = spec.lid;
    // share the wall corners exactly, so the blank union sees one edge
    const lid = [[xs[m], ye], [xs[m + 1], ye], ...placeP(P, m, xs[m], ye, s).slice(2)] as Vec2[];
    const bare = new Set([m]);
    if (spec.kind === "tuck") {
      const j = (spec.tuck - m + n) % n;
      const tuck = tuckOn(lid[j], lid[(j + 1) % n], mean(lid), o.tuckDepth);
      // the tuck crease ends become lid vertices too (a slanted edge would leave them a hair off the lid edge)
      const polygon = [...lid.slice(0, j + 1), ...tuck.hinge, ...lid.slice(j + 1)];
      b.add({ id: `${side}-lid`, name: N.lid, ...on(m), polygon, foldDeg: 90, role: side === "top" ? "lid" : "bottom" });
      b.add({ id: `${side}-tuck`, name: N.tuck, parent: `${side}-lid`, ...tuck, foldDeg: 90, role: "tuck", lift: 0.2 });
      bare.add(spec.tuck); // the tuck slides down inside this wall, so it carries no dust flap
    } else {
      b.add({ id: `${side}-lid`, name: N.lid, ...on(m), polygon: lid, foldDeg: 90, role: side === "top" ? "lid" : "bottom" });
      // Seal end (ECMA A70): inner flap 60 % of the end depth under the full outer flap (rule of thumb).
      const k = spec.inner;
      const u = unit(sub(P[(k + 1) % n], P[k]));
      const across = Math.max(...P.map((p) => dot(sub(p, P[k]), [-u[1], u[0]])));
      b.add({ id: `${side}-inner`, name: N.inner, ...on(k), polygon: box(k, r05(0.6 * across)), foldDeg: 90, role: "flap", lift: 0.15 });
      bare.add(k);
    }
    // Dust flap ≈ W/2 + 1.5 mm (note 03, rule of thumb), shortened until the angled sides leave a top edge.
    for (let j = 0; j < n; j++) {
      if (bare.has(j)) continue;
      const [ta, tb] = [Math.tan(sideAngle(j)), Math.tan(sideAngle(j + 1))];
      const d = floor05(Math.min(lens[j] / 2 + 1.5, (0.85 * lens[j]) / (1 / ta + 1 / tb), 40));
      if (d < 2) continue;
      const [xa, xb] = [xs[j], xs[j + 1]];
      b.add({ id: `${side}-dust-${j + 1}`, name: N.dust, ...on(j), polygon: [[xa, ye], [xb, ye], [xb - d / tb, ye + s * d], [xa + d / ta, ye + s * d]], foldDeg: 90, role: "dust", lift: 0.3 });
    }
  });

  if (o.root === "bottom") {
    const base = b.panels.find((p) => p.id === "bottom-lid")!;
    const wall = b.panels.find((p) => p.id === wid(r))!;
    Object.assign(wall, { parent: base.id, hinge: base.hinge, foldDeg: 90 });
    Object.assign(base, { parent: null, hinge: null, foldDeg: 0 });
    b.root(base.id);
  } else b.root(wid(r));

  return {
    foot: mean(placeP(P, bottomWall, xs[bottomWall], 0, -1)),
    maxX: Math.max(...b.panels.flatMap((p) => p.polygon.map((v) => v[0]))),
  };
}

/** Regular n-gon with side s, first edge on the x axis, counter-clockwise. */
function regularPolygon(n: number, s: number): Vec2[] {
  const pts: Vec2[] = [[0, 0]];
  for (let i = 0; i < n - 1; i++) pts.push(along(pts[i], [Math.cos((2 * Math.PI * i) / n), Math.sin((2 * Math.PI * i) / n)], s));
  return pts;
}

const RTE_WALLS = ["Back wall", "Side wall A", "Front wall", "Side wall B"];

/**
 * Reverse tuck end carton on the prism helper: glue|L|W|L|W, each inside + t (note 03, cardboardshaper ECMA
 * A20.20.03.01). Tuck depth ≈ 0.25·W clamped to 10–22 mm (note 03, rule of thumb).
 */
function rteOpts(L: number, W: number, H: number, t: number, bottom: End = { kind: "tuck", lid: 2, tuck: 0 }): PrismOpts {
  return {
    P: rect(0, 0, L + t, W + t),
    length: H + t,
    names: RTE_WALLS,
    top: { kind: "tuck", lid: 0, tuck: 2 },
    bottom,
    root: "bottom",
    tuckDepth: clamp(r05(0.25 * (W + t)), 10, 22),
  };
}

/**
 * Separate die-cut neck insert (second piece): a platform with a round hole on two legs that reach up to the lid,
 * so the platform rests on the bottle shoulder. Insert 0.5 mm smaller than the inside and hole cuts ≥ 10 mm from
 * creases (note 03, Pack.ly). The hole is a fraction of the width because the engine has no neck-diameter input.
 */
function neckInsert(b: Blank, info: PrismInfo, o: { L: number; W: number; top: number; legH: number; holeFrac: number }) {
  const Li = o.L - 0.5;
  const Wi = o.W - 0.5;
  const D = floor05(Math.min(o.holeFrac * o.W, Wi - 20, Li - 20));
  const x0 = info.maxX + 15;
  const y0 = o.legH;
  b.add({ id: "insert", name: "Neck insert", parent: null, hinge: null, polygon: rect(x0, y0, Li, Wi), holes: [ellipse([x0 + Li / 2, y0 + Wi / 2], D / 2, D / 2, 48)], foldDeg: 0, role: "flap" });
  for (const [id, y, yh] of [["insert-leg-a", y0 - o.legH, y0], ["insert-leg-b", y0 + Wi, y0 + Wi]] as const) {
    b.add({ id, name: "Insert leg", parent: "insert", hinge: [[x0, yh], [x0 + Li, yh]], polygon: rect(x0, y, Li, o.legH), foldDeg: 90, role: "flap" });
  }
  b.root("insert", { target: [info.foot[0], info.foot[1], o.top - o.legH] });
}

/**
 * Hexagonal / octagonal tuck carton. Panel = s + t; across flats = s·√3 (hexagon) or s·(1 + √2) (octagon)
 * (note 03). L is the inside across-flats size; W sets the tuck depth (15–22 mm typical, note 03).
 */
function polygonCarton(n: 6 | 8) {
  return ({ L, W, H, board }: BuildInput, b: Blank) => {
    const t = board.caliper;
    const s = L / (n === 6 ? Math.sqrt(3) : 1 + Math.SQRT2) + t;
    const length = H + t;
    prism(b, {
      P: regularPolygon(n, s),
      length,
      top: { kind: "tuck", lid: 0, tuck: n / 2 },
      bottom: { kind: "tuck", lid: n / 2, tuck: 0 },
      root: "bottom",
      tuckDepth: clamp(r05(W), 8, Math.min(30, 0.4 * length)),
    });
  };
}

const POLY_MATERIALS = ["sbs-350", "fbb-400", "metallized-350", "c1s-350", "kraft-350"];
const DISPENSER_MATERIALS = ["fbb-350", "sbs-300", "recycled-400", "cub-400", "kraft-350"];

// Source for both polygon cartons: note 03 (hex/oct relations) and note 01 (ECMA group C: non-rectangular with long
// seam), packaging-warehouse.com/en/adviser/ecma-catalogue-281. No catalogue code is pinned to a tuck-end hexagon,
// so they carry DM codes.
const hexagonCarton = defineStructure(
  {
    id: "hexagon-carton",
    name: "Hexagonal tuck carton",
    code: "DM-SHP-01",
    category: "tuck",
    blurb: "Six-sided folding carton with tuck-in hexagonal lids and a glued side seam, used for perfume, candles and gift packs.",
    dims: {
      L: { label: "Across flats", min: 30, max: 200, default: 70 },
      W: { label: "Tuck depth", min: 8, max: 30, default: 16 },
      H: { label: "Height", min: 40, max: 350, default: 120 },
    },
    materials: POLY_MATERIALS,
  },
  polygonCarton(6),
);

const octagonCarton = defineStructure(
  {
    id: "octagon-carton",
    name: "Octagonal tuck carton",
    code: "DM-SHP-02",
    category: "tuck",
    blurb: "Eight-sided folding carton with tuck-in octagonal lids and a glued side seam for perfume, candles and premium gifts.",
    dims: {
      L: { label: "Across flats", min: 30, max: 200, default: 80 },
      W: { label: "Tuck depth", min: 8, max: 30, default: 16 },
      H: { label: "Height", min: 40, max: 350, default: 120 },
    },
    materials: POLY_MATERIALS,
  },
  polygonCarton(8),
);

// Triangular prism (note 01: ECMA group C/D non-rectangular; note 05 priority list "triangle prism"). Isosceles cross
// section W × H, tube length L; tuck ≈ 0.3·W clamped 8–20 mm (rule of thumb). It lies on its base wall.
const triangleCarton = defineStructure(
  {
    id: "triangle-carton",
    name: "Triangular prism carton",
    code: "DM-SHP-03",
    category: "tuck",
    blurb: "Three-sided bar pack with triangular tuck-in end lids, like a chocolate-bar carton, for confectionery and gifts.",
    dims: {
      L: { label: "Length", min: 60, max: 400, default: 200 },
      W: { label: "Base width", min: 20, max: 100, default: 36 },
      H: { label: "Triangle height", min: 15, max: 90, default: 31 },
    },
    materials: ["sbs-300", "fbb-350", "sbs-350", "kraft-350", "metallized-350"],
  },
  ({ L, W, H, board }, b) => {
    const t = board.caliper;
    prism(b, {
      P: [[0, 0], [W + t, 0], [(W + t) / 2, H + t]],
      length: L + t,
      top: { kind: "tuck", lid: 0, tuck: 2 },
      bottom: { kind: "tuck", lid: 0, tuck: 2 },
      root: 0,
      tuckDepth: clamp(r05(0.3 * (W + t)), 8, 20),
      endNames: [END, END],
    });
  },
);

// Pillow box, ECMA F70.01.00.00 (note 01; packaging-warehouse.com/en/adviser/ecma-catalogue-281). Two panels + glue
// flap with curved end creases (note 05, madegooddesigns). Arc of chord c and sagitta d: R = c²/(8d) + d/2 and
// d ≤ 0.207·c, which keeps the crease tangent within ±45° (note 03, arxiv.org/abs/2410.17593).
// The engine only has straight hinges, so each lens-shaped end flap is split into short strips, each hinged on one
// chord of the crease arc (≤ ~13 mm), and the cut edge is the mirrored arc as a polyline. The engine cannot bend
// board either, so the 3D preview shows the pillow pressed flat with its end flaps folded in; the formed pillow
// bulges. Category "tuck": it is a glued-seam folding carton closed by tucking end flaps, not flat print.
// The curve depth is also kept ≤ (L − 20)/4 so folded-in flaps from both ends stay inside the panel (rule of thumb).
export const PILLOW_MAX_SAGITTA = 0.207;
const pillowBox = defineStructure(
  {
    id: "pillow-box",
    name: "Pillow box",
    code: "ECMA F70.01.00.00",
    category: "tuck",
    blurb: "Curved-end pillow pack with a glued side seam and lens-shaped end flaps for cosmetics, jewellery and favours.",
    dims: {
      L: { label: "Length", min: 60, max: 400, default: 160 },
      W: { label: "Width", min: 40, max: 300, default: 100 },
      H: { label: "Curve depth", min: 4, max: 60, default: 20 },
    },
    materials: ["sbs-300", "c1s-350", "kraft-350", "metallized-350", "sbs-250"],
  },
  ({ L, W, H, board }, b) => {
    const t = board.caliper;
    const d = floor05(Math.min(H, PILLOW_MAX_SAGITTA * W, (L - 20) / 4));
    const R = (W * W) / (8 * d) + d / 2;
    const th0 = Math.asin(W / (2 * R));
    const k = 2 * clamp(Math.ceil(W / 24), 3, 12); // even, so the arc apex is a vertex
    // crease arc across a panel end: chord on y = yc, bulging by d towards s·y (into the panel)
    const arc = (x0: number, yc: number, s: number): Vec2[] =>
      Array.from({ length: k + 1 }, (_, i): Vec2 => {
        if (i === 0) return [x0, yc];
        if (i === k) return [x0 + W, yc];
        const th = -th0 + (2 * th0 * i) / k;
        return [x0 + W / 2 + R * Math.sin(th), yc + s * (R * Math.cos(th) - (R - d))];
      });
    for (const [id, name, x0, parent] of [["front", "Front panel", 0, null], ["back", "Back panel", W, "front"]] as const) {
      const bottom = arc(x0, 0, 1);
      const top = arc(x0, L, -1);
      b.add({ id, name, parent, hinge: parent ? [[W, 0], [W, L]] : null, polygon: [...bottom, ...[...top].reverse()], foldDeg: parent ? 180 : 0, role: "wall", lift: parent ? -2.5 * t : 0 });
      for (const [side, crease, yc] of [["bottom", bottom, 0], ["top", top, L]] as const) {
        const cut = (p: Vec2): Vec2 => [p[0], 2 * yc - p[1]];
        for (let i = 0; i < k; i++) {
          const [p1, p2] = [crease[i], crease[i + 1]];
          const polygon = i === 0 ? [p1, p2, cut(p2)] : i === k - 1 ? [p1, p2, cut(p1)] : [p1, p2, cut(p2), cut(p1)];
          // neighbouring strips are one continuous flap of board: no line between them
          const joins = i > 0 ? { [`${id}-${side}-flap-${i}`]: "none" as const } : undefined;
          b.add({ id: `${id}-${side}-flap-${i + 1}`, name: "Curved end flap", parent: id, hinge: [p1, p2], polygon, foldDeg: 180, role: "tuck", lift: parent ? 1.5 * t : -t, joins });
        }
      }
    }
    const g = clamp(r05(0.15 * W), 10, 18);
    const taper = g * Math.tan(15 * DEG);
    b.add({ id: "glue", name: "Glue flap", parent: "back", hinge: [[2 * W, 0], [2 * W, L]], polygon: [[2 * W, 0], [2 * W + g, taper], [2 * W + g, L - taper], [2 * W, L]], foldDeg: 180, role: "glue", lift: t });
    b.root("front");
  },
);

// Perfume carton (note 02: perfume = bottle insert / neck holder): reverse tuck end plus a separate neck insert.
// Hole = 0.45·W (rule of thumb, there is no neck-diameter input); platform at the shoulder with legs 30 % of the
// height up to the lid (rule of thumb).
const perfumeCarton = defineStructure(
  {
    id: "perfume-carton",
    name: "Perfume carton with neck insert",
    code: "DM-SHP-05",
    category: "tuck",
    blurb: "Reverse tuck perfume carton with a separate die-cut insert whose round hole holds the bottle neck in place.",
    dims: {
      L: { label: "Length", min: 40, max: 150, default: 60 },
      W: { label: "Width", min: 40, max: 150, default: 60 },
      H: { label: "Height", min: 80, max: 300, default: 140 },
    },
    materials: ["fbb-400", "sbs-400", "metallized-350", "fbb-450", "c1s-350"],
  },
  ({ L, W, H, board }, b) => {
    const t = board.caliper;
    const info = prism(b, rteOpts(L, W, H, t));
    neckInsert(b, info, { L, W, top: H + t - 0.5, legH: r05(0.3 * H), holeFrac: 0.45 });
  },
);

// Wine carton (note 05: 750 ml carton ~82 × 82 × 333 mm, auto-bottom + neck insert): crash-lock bottom, tuck top and
// the neck insert. Hole = 0.36·W ≈ 32 mm at W = 90 for a ~30 mm Bordeaux neck plus clearance; legs 25 % of the
// height (both rules of thumb).
const wineCarton = defineStructure(
  {
    id: "wine-carton",
    name: "Wine carton with neck insert",
    code: "DM-SHP-06",
    category: "tuck",
    blurb: "Tall single-bottle wine carton with a crash-lock bottom, tuck top and a neck-holding insert for 750 ml bottles.",
    dims: {
      L: { label: "Length", min: 70, max: 120, default: 90 },
      W: { label: "Width", min: 70, max: 120, default: 90 },
      H: { label: "Height", min: 250, max: 400, default: 330 },
    },
    materials: ["fbb-450", "f-flute", "e-flute-white", "kraft-450", "e-flute-kraft"],
  },
  ({ L, W, H, board }, b) => {
    const t = board.caliper;
    const info = prism(b, rteOpts(L, W, H, t, { kind: "crash", major: 0 }));
    neckInsert(b, info, { L, W, top: H + t - 0.5, legH: r05(0.25 * H), holeFrac: 0.36 });
  },
);

// Tissue dispenser (note 03: oval perforated tear-out in the top panel, CA2082199, US6053357; note 02: household =
// perforated dispenser opening). Sealed (glued) ends, ECMA A70 style. Oval 0.55·L × 0.4·W (rule of thumb), kept
// ≥ 15 mm from creases like a window (note 03, Pack.ly). The centre slit is a 0.8 mm knife slot along the oval to start
// the tear (the engine draws cut-outs as closed knife lines, so a slit needs a small width).
const tissueBox = defineStructure(
  {
    id: "tissue-box",
    name: "Tissue dispenser carton",
    code: "DM-SHP-07",
    category: "tuck",
    blurb: "Closed tissue carton with glued ends and a perforated oval tear-out with a centre slit in the top panel.",
    dims: {
      L: { label: "Length", min: 120, max: 320, default: 240 },
      W: { label: "Width", min: 80, max: 160, default: 120 },
      H: { label: "Height", min: 40, max: 140, default: 60 },
    },
    materials: DISPENSER_MATERIALS,
  },
  ({ L, W, H, board }, b) => {
    const t = board.caliper;
    const [W1, L1] = [W + t, L + t];
    const seal: End = { kind: "seal", lid: 2, inner: 0 };
    prism(b, { P: rect(0, 0, W1, H + t), length: L1, names: ["Bottom", "Front wall", "Top panel", "Back wall"], top: seal, bottom: seal, root: 0, tuckDepth: 0, endNames: [SEAL_END, SEAL_END] });
    const top = b.panels.find((p) => p.id === "wall-3")!;
    const c: Vec2 = [top.polygon[0][0] + W1 / 2, L1 / 2];
    const rx = floor05(Math.min(0.4 * W, W1 - 30) / 2);
    const ry = floor05(Math.min(0.55 * L, L1 - 30) / 2);
    const slit = floor05(1.4 * ry);
    top.marks = [{ kind: "perforation", points: ellipse(c, rx, ry, 48, true) }];
    top.holes = [rect(c[0] - 0.4, c[1] - slit / 2, 0.8, slit)];
  },
);

// Tear-off dispenser for tea bags or gloves (note 02: coffee/tea = tear-off dispenser panel). Reverse tuck carton
// whose front wall has a U-shaped tear perforation (FEFCO symbol TP) from the top edge, deep enough to clear the
// tuck by ≥ 15 mm, with a perforated half-moon thumb push at the bottom. Margins and depth are rules of thumb.
const dispenserCarton = defineStructure(
  {
    id: "dispenser-carton",
    name: "Tear-off dispenser carton",
    code: "DM-SHP-08",
    category: "tuck",
    blurb: "Reverse tuck carton whose front top tears off along a perforated U to dispense tea bags, sachets or gloves.",
    dims: {
      L: { label: "Length", min: 60, max: 300, default: 130 },
      W: { label: "Width", min: 40, max: 150, default: 70 },
      H: { label: "Height", min: 60, max: 250, default: 80 },
    },
    materials: DISPENSER_MATERIALS,
  },
  ({ L, W, H, board }, b) => {
    const t = board.caliper;
    const o = rteOpts(L, W, H, t);
    prism(b, o);
    const front = b.panels.find((p) => p.id === "wall-3")!;
    const [xa, xb, H1] = [front.polygon[0][0], front.polygon[1][0], H + t];
    const e = clamp(r05(0.12 * (L + t)), 6, 15);
    const h = clamp(r05(Math.max(o.tuckDepth + 15, 0.4 * H1)), o.tuckDepth + 15, H1 - 20);
    const rr = clamp(r05(0.12 * (L + t)), 8, 14);
    const cx = (xa + xb) / 2;
    front.marks = [
      { kind: "tear", points: [[xa + e, H1], [xa + e, H1 - h], [xb - e, H1 - h], [xb - e, H1]] },
      { kind: "perforation", points: Array.from({ length: 13 }, (_, i): Vec2 => [cx + rr * Math.cos((Math.PI * i) / 12), H1 - h + rr * Math.sin((Math.PI * i) / 12)]) },
    ];
  },
);

export const SHAPES_STRUCTURES: StructureDef[] = [
  hexagonCarton,
  octagonCarton,
  triangleCarton,
  pillowBox,
  perfumeCarton,
  wineCarton,
  tissueBox,
  dispenserCarton,
];
