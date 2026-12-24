import { describe, expect, it } from "vitest";
import { BOARDS, getBoard } from "../boards";
import { foldMatrices, foldedBounds, transformPoint } from "../fold";
import { STRUCTURES } from "../structures";
import { verifyDieline } from "../verify";
import type { Dieline, Panel, Vec2 } from "../types";
import { FOOD_STRUCTURES } from "../styles/food";
import { AR_PHRASES } from "../../i18n/ar";
import { AR_FOOD } from "../../i18n/ar-phrases-food";

type V3 = [number, number, number];
const spec = (id: string) => FOOD_STRUCTURES.find((s) => s.id === id)!;
function build(id: string, L?: number, W?: number, H?: number): Dieline {
  const s = spec(id);
  return s.build({ L: L ?? s.dims.L.default, W: W ?? s.dims.W.default, H: H ?? s.dims.H.default, board: getBoard(s.materials[0]) });
}
const panel = (d: Dieline, id: string): Panel => {
  const p = d.panels.find((x) => x.id === id);
  if (!p) throw new Error(`no panel ${id}`);
  return p;
};
function world(d: Dieline, id: string, pts?: Vec2[]): V3[] {
  const p = panel(d, id);
  const m = foldMatrices(d, 1).get(id)!;
  return (pts ?? p.polygon).map(([x, y]) => transformPoint(m, x, y, p.lift));
}
const size = (d: Dieline) => {
  const b = foldedBounds(d, 1);
  return [0, 1, 2].map((i) => b.max[i] - b.min[i]);
};
const tol = (d: Dieline) => 2 * d.board.caliper + 1.5;
const dist = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
const extent = (pts: Vec2[], k: 0 | 1) => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]));

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const edgeDist = (pts: Vec2[], a: Vec2, b: Vec2) => Math.min(...pts.map((p) => segDist(p, a, b)));
const boundaryDist = (pts: Vec2[], ring: Vec2[]) =>
  Math.min(...ring.map((a, i) => edgeDist(pts, a, ring[(i + 1) % ring.length])));

/** Distance of a point from the plane through three points. */
function planeDist(p: V3, [a, b, c]: V3[]): number {
  const u = b.map((v, i) => v - a[i]);
  const w = c.map((v, i) => v - a[i]);
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  return Math.abs(n.reduce((s, v, i) => s + v * (p[i] - a[i]), 0)) / Math.hypot(...n);
}

/** Centre, radii and angle span of a sector polygon built as outer arc then inner arc (reversed). */
function sector(p: Panel) {
  const n = p.polygon.length / 2;
  const outer = p.polygon.slice(0, n);
  const inner = p.polygon.slice(n);
  const [a, b, c] = [outer[0], outer[n >> 1], outer[n - 1]];
  const D = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  const q = (v: Vec2) => v[0] * v[0] + v[1] * v[1];
  const o: Vec2 = [
    (q(a) * (b[1] - c[1]) + q(b) * (c[1] - a[1]) + q(c) * (a[1] - b[1])) / D,
    (q(a) * (c[0] - b[0]) + q(b) * (a[0] - c[0]) + q(c) * (b[0] - a[0])) / D,
  ];
  let span = 0;
  for (let i = 1; i < n; i++) {
    const [u, v] = [outer[i - 1], outer[i]].map((pt) => [pt[0] - o[0], pt[1] - o[1]]);
    span += Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]));
  }
  return { o, M: dist(o, outer[0]), Mi: dist(o, inner[0]), span };
}

// the catalogue may already include this batch: compare against everything else
const OTHERS = STRUCTURES.filter((s) => !FOOD_STRUCTURES.includes(s));
const EXISTING_IDS = new Set(OTHERS.map((s) => s.id));
const EXISTING_CODES = new Set(OTHERS.map((s) => s.code));

describe("food structures: catalogue data", () => {
  it("ships the seven food structures with valid metadata", () => {
    expect(FOOD_STRUCTURES.map((s) => s.id)).toEqual([
      "gable-top-carton",
      "fries-scoop",
      "takeout-pail",
      "popcorn-box",
      "sandwich-wedge",
      "paper-cup",
      "cone-sleeve",
    ]);
    expect(new Set(FOOD_STRUCTURES.map((s) => s.code)).size).toBe(FOOD_STRUCTURES.length);
    const boards = new Set(BOARDS.map((b) => b.id));
    for (const s of FOOD_STRUCTURES) {
      expect(EXISTING_IDS.has(s.id), s.id).toBe(false);
      expect(EXISTING_CODES.has(s.code), s.code).toBe(false);
      expect(s.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(s.code).toMatch(/[A-Z]{2,}/);
      expect(s.category).toBe("food");
      expect(s.blurb.length).toBeGreaterThan(20);
      for (const k of ["L", "W", "H"] as const) {
        expect(s.dims[k].min).toBeLessThan(s.dims[k].default);
        expect(s.dims[k].default).toBeLessThanOrEqual(s.dims[k].max);
      }
      expect(s.materials.length).toBeGreaterThanOrEqual(3);
      for (const m of s.materials) expect(boards.has(m), `${s.id} ${m}`).toBe(true);
    }
    expect(spec("gable-top-carton").materials[0]).toBe("lpb-315");
    expect(spec("paper-cup").materials[0]).toBe("cupstock-280");
    expect(spec("paper-cup").dims.L.label).toBe("Top diameter");
    expect(spec("paper-cup").dims.W.label).toBe("Bottom diameter");
    expect(spec("paper-cup").dims.H.label).toBe("Height");
  });

  it("has Arabic for every name, blurb, dimension label and panel name", () => {
    for (const s of FOOD_STRUCTURES) {
      const d = build(s.id);
      const texts = [s.name, s.blurb, s.dims.L.label, s.dims.W.label, s.dims.H.label, ...d.panels.map((p) => p.name)];
      for (const t of texts) expect(AR_FOOD[t] ?? AR_PHRASES[t], `${s.id}: ${t}`).toBeTruthy();
    }
  });
});

describe("food structures: geometry checker", () => {
  it.each(FOOD_STRUCTURES.map((s) => s.id))("%s is valid at min, default, max and odd sizes", (id) => {
    const s = spec(id);
    const { L, W, H } = s.dims;
    const sizes = [
      [L.min, W.min, H.min],
      [L.default, W.default, H.default],
      [L.max, W.max, H.max],
      [L.max, W.min, H.min], // very wide
      [L.min, W.min, H.max], // very tall
      [L.min, W.max, H.max],
      [L.max, W.max, H.min], // wide and flat
    ];
    for (const board of [getBoard(s.materials[0]), getBoard(s.materials[s.materials.length - 1])]) {
      for (const [l, w, h] of sizes) {
        expect(verifyDieline(s.build({ L: l, W: w, H: h, board })), `${id} at ${l}×${w}×${h} ${board.id}`).toEqual([]);
      }
    }
  });
});

describe("gable-top carton", () => {
  it("defaults to a 1 litre body on a 70 × 70 base", () => {
    const { L, W, H } = spec("gable-top-carton").dims;
    expect([L.default, W.default, H.default]).toEqual([70, 70, 210]);
    // 1 000 000 mm³ / 4900 mm² = 204.1 mm fill; the default keeps 6 mm headspace in the body
    expect(1_000_000 / (70 * 70)).toBeCloseTo(204.08, 2);
    expect(L.default * W.default * (H.default - 6)).toBeGreaterThan(0.995e6);
    expect(L.default * W.default * H.default).toBeGreaterThan(1e6);
  });

  it.each([
    [70, 70, 210],
    [95, 95, 180],
    [57, 57, 110],
    [100, 60, 250],
  ])("folds %d × %d × %d to L × W with the roof meeting in a ridge W/2 above the walls", (L, W, H) => {
    const d = build("gable-top-carton", L, W, H);
    const t = d.board.caliper;
    const Wp = W + t;
    const fin = extent(panel(d, "front-fin").polygon, 1);
    const [dx, dy, dz] = size(d);
    expect(Math.abs(dx - (L + 2 * t))).toBeLessThan(tol(d));
    expect(Math.abs(dy - (W + 2 * t))).toBeLessThan(tol(d));
    expect(Math.abs(dz - (H + Wp / 2 + fin))).toBeLessThan(0.5);
    // the two roof panels are Wp/√2 tall (a 45° roof) and their top edges meet at the ridge, Wp/2 above the walls
    expect(extent(panel(d, "back-roof").polygon, 1)).toBeCloseTo(Wp / Math.SQRT2, 6);
    const ridge = (id: string) => world(d, id).sort((a, b) => b[2] - a[2]).slice(0, 2);
    for (const id of ["back-roof", "front-roof"]) for (const p of ridge(id)) expect(p[2]).toBeCloseTo(H + Wp / 2, 1);
    const [b0, f0] = [ridge("back-roof")[0], ridge("front-roof")[0]];
    expect(Math.abs(b0[1] - f0[1])).toBeLessThan(0.1);
    // the gusset parts stay inside the gable, below the fin top
    const top = foldedBounds(d, 1).max[2];
    for (const p of d.panels.filter((x) => /side-[ab]-(gusset|wing|fin)/.test(x.id))) {
      for (const q of world(d, p.id)) expect(q[2]).toBeLessThanOrEqual(top + 1e-6);
    }
  });

  it("splits each gusset by 45° diagonals that meet on the centreline at W/2", () => {
    const d = build("gable-top-carton");
    const t = d.board.caliper;
    const Wp = 70 + t;
    const H = 210;
    const deg = ([a, b]: [Vec2, Vec2]) => (Math.atan2(Math.abs(b[1] - a[1]), Math.abs(b[0] - a[0])) * 180) / Math.PI;
    for (const side of ["side-a", "side-b"]) {
      const x0 = Math.min(...panel(d, side).polygon.map((p) => p[0]));
      const top = [panel(d, `${side}-wing-l`).hinge!, panel(d, `${side}-wing-r`).hinge!];
      const bottom = [panel(d, `${side}-bottom-l`).hinge!, panel(d, `${side}-bottom-r`).hinge!];
      for (const h of [...top, ...bottom]) expect(deg(h)).toBeCloseTo(45, 9);
      expect(top[0][1]).toEqual(top[1][0]);
      expect(top[0][1][0]).toBeCloseTo(x0 + Wp / 2, 9);
      expect(top[0][1][1] - H).toBeCloseTo(Wp / 2, 9);
      expect(bottom[0][1][1]).toBeCloseTo(-Wp / 2, 9);
      const [a, b] = panel(d, `${side}-gusset`).hinge!;
      expect(dist(a, b)).toBeCloseTo(Wp, 9); // the gusset triangle spans the whole shoulder of the side wall
    }
  });

  it("closes the bottom flat with the back panel overlapping the front panel", () => {
    const d = build("gable-top-carton");
    for (const id of ["back-bottom", "front-bottom", "side-a-bottom", "side-a-bottom-l", "side-b-bottom-r"]) {
      for (const p of world(d, id)) expect(Math.abs(p[2])).toBeLessThan(1);
    }
    const back = extent(panel(d, "back-bottom").polygon, 1);
    const front = extent(panel(d, "front-bottom").polygon, 1);
    expect(back + front).toBeGreaterThan(extent(panel(d, "side-a").polygon, 0) + 5);
  });
});

describe("French-fries scoop", () => {
  it("folds to a scoop with a high back, a low front and sides glued inside the back", () => {
    const d = build("fries-scoop");
    const t = d.board.caliper;
    const [dx, dy, dz] = size(d);
    expect(Math.abs(dx - (95 + t))).toBeLessThan(tol(d));
    expect(Math.abs(dy - (35 + t))).toBeLessThan(tol(d));
    expect(dz).toBeCloseTo(120, 6);
    const frontTop = Math.max(...world(d, "front").map((p) => p[2]));
    expect(frontTop).toBeLessThan(0.7 * 120);
    expect(frontTop).toBeGreaterThan(0.5 * 120);
    const backPlane = world(d, "back").slice(0, 3);
    for (const id of ["side-l-glue", "side-r-glue"]) for (const p of world(d, id)) expect(planeDist(p, backPlane)).toBeLessThan(0.5);
    // flat-fold gussets: reverse creases across the bottom and down each side
    expect(d.marks.filter((m) => m.kind === "reverse-crease")).toHaveLength(3);
  });
});

describe("take-out pail", () => {
  it.each([
    [75, 60, 90],
    [100, 80, 120],
    [50, 45, 60],
  ])("%d × %d × %d flares 10° per wall to the expected top opening", (L, W, H) => {
    const d = build("takeout-pail", L, W, H);
    const t = d.board.caliper;
    const dd = H * Math.tan((10 * Math.PI) / 180);
    const [dx, dy, dz] = size(d);
    expect(Math.abs(dx - (L + 2 * dd + 2 * t))).toBeLessThan(tol(d));
    expect(Math.abs(dy - (W + 2 * dd + 2 * t))).toBeLessThan(tol(d));
    expect(Math.abs(dz - H)).toBeLessThan(1);
    // every lid flap closes flat over the opening
    for (const id of ["lid-front", "lid-back", "lid-left", "lid-right"]) {
      for (const p of world(d, id)) expect(Math.abs(p[2] - H)).toBeLessThan(1);
    }
  });

  it("folds each corner gusset flat onto a short wall so its far corner meets the long wall's corner", () => {
    const d = build("takeout-pail");
    const longTops = ["front", "back"].flatMap((id) => world(d, id).slice(2));
    for (let k = 1; k <= 4; k++) {
      const g = panel(d, `gusset-${k}`);
      const wallPlane = world(d, g.parent!).slice(0, 3);
      for (const id of [g.id, `${g.id}-fold`]) for (const p of world(d, id)) expect(planeDist(p, wallPlane)).toBeLessThan(1);
      const corner = world(d, `${g.id}-fold`)[2];
      expect(Math.min(...longTops.map((q) => dist(q, corner)))).toBeLessThan(1);
    }
  });

  it("locks the lid with a tongue that passes through a slot in the back flap", () => {
    const d = build("takeout-pail");
    const back = panel(d, "lid-back");
    const front = panel(d, "lid-front");
    expect(back.holes).toHaveLength(1);
    const slot = back.holes![0];
    const tongue = dist(front.polygon[3], front.polygon[6]);
    const slotW = Math.max(...[0, 1, 2, 3].map((i) => dist(slot[i], slot[(i + 1) % 4])));
    expect(slotW).toBeGreaterThan(tongue);
    expect(slotW - tongue).toBeLessThan(4);
    expect(boundaryDist(slot, back.polygon)).toBeGreaterThanOrEqual(5);
    // closed: the tongue tip lies beyond the slot, towards the back wall, centred on it
    const slotC = world(d, back.id, slot).reduce<number[]>((s, p) => s.map((v, i) => v + p[i] / 4), [0, 0, 0]);
    const tip = world(d, front.id, [front.polygon[4], front.polygon[5]]);
    const tipC = tip[0].map((v, i) => (v + tip[1][i]) / 2);
    expect(tipC[1]).toBeGreaterThan(slotC[1]);
    expect(tipC[1] - slotC[1]).toBeLessThan(15);
    expect(Math.abs(tipC[0] - slotC[0])).toBeLessThan(1);
  });
});

describe("popcorn box", () => {
  it.each([
    [75, 50, 180],
    [120, 80, 300],
    [40, 30, 350],
  ])("%d × %d × %d closes its tapered tube exactly around the bottom", (L, W, H) => {
    const d = build("popcorn-box", L, W, H);
    const t = d.board.caliper;
    const dd = H * Math.tan((5 * Math.PI) / 180);
    const [dx, dy, dz] = size(d);
    expect(Math.abs(dx - (L + 2 * dd + 2 * t))).toBeLessThan(tol(d));
    expect(Math.abs(dy - (W + 2 * dd + 2 * t))).toBeLessThan(tol(d));
    expect(Math.abs(dz - H)).toBeLessThan(0.5);
    // the back wall, two corners away from the front, lands on the back edge of the bottom panel …
    const [Lp, Wp] = [L + t, W + t];
    const [b0, b1] = world(d, "back").slice(0, 2);
    expect(dist(b0, [Lp, -Wp, 0])).toBeLessThan(0.01);
    expect(dist(b1, [0, -Wp, 0])).toBeLessThan(0.01);
    // … and the glue flap lies on the left wall (fails if the fan turn or the acos(sin²θ) corner fold is wrong)
    const leftPlane = world(d, "side-l").slice(0, 3);
    for (const p of world(d, "glue")) expect(planeDist(p, leftPlane)).toBeLessThan(0.3);
  });
});

describe("sandwich wedge pack", () => {
  it.each([
    [70, 125, 125],
    [60, 90, 150],
  ])("%d × %d × %d folds to a closed triangular prism", (L, W, H) => {
    const d = build("sandwich-wedge", L, W, H);
    const t = d.board.caliper;
    const [dx, dy, dz] = size(d);
    expect(Math.abs(dx - (L + t))).toBeLessThan(tol(d));
    expect(Math.abs(dy - (W + t))).toBeLessThan(tol(d));
    expect(Math.abs(dz - (H + t))).toBeLessThan(tol(d));
    const backTop = world(d, "back").sort((a, b) => b[2] - a[2]).slice(0, 2);
    const slopeTop = world(d, "slope").sort((a, b) => b[2] - a[2]).slice(0, 2);
    for (const p of slopeTop) expect(Math.min(...backTop.map((q) => dist(p, q)))).toBeLessThan(0.01);
    for (const id of ["end-l", "end-r"]) expect(Math.min(...backTop.map((q) => dist(world(d, id)[2], q)))).toBeLessThan(0.01);
  });

  it("keeps the slope window 15 mm clear of creases, cuts and glued flaps", () => {
    const d = build("sandwich-wedge");
    const slope = panel(d, "slope");
    expect(slope.holes).toHaveLength(1);
    const win = slope.holes![0];
    const [a, b, c, e] = slope.polygon; // top (glued) edge a–b, side b–c, hinge crease c–e, side e–a
    const glue = extent(panel(d, "back-glue").polygon, 1);
    const endFlap = panel(d, "end-l-flap");
    const endDepth = Math.min(...endFlap.polygon.slice(2).map((p) => segDist(p, ...endFlap.hinge!)));
    expect(edgeDist(win, c, e)).toBeGreaterThanOrEqual(15);
    expect(edgeDist(win, a, b)).toBeGreaterThanOrEqual(Math.max(15, glue + 3) - 1e-9);
    expect(edgeDist(win, b, c)).toBeGreaterThanOrEqual(Math.max(15, endDepth + 3) - 1e-9);
    expect(edgeDist(win, e, a)).toBeGreaterThanOrEqual(Math.max(15, endDepth + 3) - 1e-9);
    expect(d.outline.length).toBe(2); // the window is a knife cut-out in the blank
  });
});

describe("paper cup and cone sleeve", () => {
  it("lays out an 8 oz cup (80 / 56 / 93 mm) with α = 360°·(R − r)/m", () => {
    const d = build("paper-cup", 80, 56, 93);
    const { M, Mi, span } = sector(panel(d, "wall"));
    const m = Math.hypot(93, 12);
    expect(m).toBeCloseTo(93.77, 2);
    expect(M - Mi).toBeCloseTo(m, 6); // radial edge = slant height
    expect(M).toBeCloseTo((m * 40) / 12, 6); // 312.6 mm
    expect(Mi).toBeCloseTo(218.8, 1);
    expect(M / Mi).toBeCloseTo(80 / 56, 9);
    // without the seam overlap the outer arc is the rim circumference and the inner arc the base circumference
    const alpha = (Math.PI * 80) / M;
    expect(Mi * alpha).toBeCloseTo(Math.PI * 56, 6);
    expect((alpha * 180) / Math.PI).toBeCloseTo((360 * 12) / m, 6);
    expect((alpha * 180) / Math.PI).toBeCloseTo(46.07, 2);
    const seam = M * (span - alpha);
    expect(seam).toBeGreaterThanOrEqual(5);
    expect(seam).toBeLessThanOrEqual(8);
  });

  it("has a separate bottom disc whose rim tabs turn up on the bottom circle, and stays flat in 3D", () => {
    const d = build("paper-cup");
    expect(d.roots.map((r) => r.panelId)).toEqual(["wall", "disc"]);
    const tabs = d.panels.filter((p) => p.parent === "disc");
    expect(tabs).toHaveLength(24);
    const disc = panel(d, "disc").polygon;
    const c = disc.reduce((s, p) => [s[0] + p[0] / disc.length, s[1] + p[1] / disc.length], [0, 0]);
    for (const tab of tabs) {
      const [a, b] = tab.hinge!;
      expect(dist([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c)).toBeCloseTo(56 / 2, 6);
      expect(Math.max(...world(d, tab.id).map((p) => p[2]))).toBeGreaterThan(4);
    }
    for (const p of world(d, "wall")) expect(p[2]).toBe(0);
    expect(d.creases).toHaveLength(24); // only the rim tabs; the cup wall has no crease
    // a bottom wider than the top is clamped to a near-cylinder instead of failing
    expect(verifyDieline(build("paper-cup", 60, 80, 100))).toEqual([]);
  });

  it("develops the cone sleeve with the same maths and a tear line inside the sleeve", () => {
    const d = build("cone-sleeve", 70, 12, 110);
    expect(d.panels).toHaveLength(1);
    expect(d.creases).toHaveLength(0);
    const { o, M, Mi, span } = sector(panel(d, "sleeve"));
    const alpha = (Math.PI * 70) / M;
    expect(Mi * alpha).toBeCloseTo(Math.PI * 12, 6);
    expect(M - Mi).toBeCloseTo(Math.hypot(110, 29), 6);
    expect(M * (span - alpha)).toBeCloseTo(8, 6);
    expect(d.marks).toHaveLength(1);
    expect(d.marks[0].kind).toBe("tear");
    const r = dist(d.marks[0].points[0], o);
    expect(r).toBeLessThan(M - 10);
    expect(r).toBeGreaterThan(Mi + 10);
  });
});

describe("creases that close a loop", () => {
  /** Midpoint of the stretch where an edge of panel a lies on an edge of panel b, or null. */
  function sharedMid(a: Panel, b: Panel): Vec2 | null {
    const edges = (p: Panel) => p.polygon.map((v, i) => [v, p.polygon[(i + 1) % p.polygon.length]] as [Vec2, Vec2]);
    for (const [p, q] of edges(a)) {
      const len = dist(p, q);
      const u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
      const off = (v: Vec2) => Math.abs((v[0] - p[0]) * u[1] - (v[1] - p[1]) * u[0]);
      const t = (v: Vec2) => (v[0] - p[0]) * u[0] + (v[1] - p[1]) * u[1];
      for (const [r, s] of edges(b)) {
        if (off(r) > 0.01 || off(s) > 0.01) continue;
        const lo = Math.max(0, Math.min(t(r), t(s)));
        const hi = Math.min(len, Math.max(t(r), t(s)));
        if (hi - lo > 0.5) return [p[0] + u[0] * (lo + hi) / 2, p[1] + u[1] * (lo + hi) / 2];
      }
    }
    return null;
  }

  it.each([
    ["gable-top-carton", 16],
    ["takeout-pail", 4],
  ] as const)("%s has no slits, and its %d declared joins are drawn as creases", (id, count) => {
    for (const [L, W, H] of [[undefined, undefined, undefined], [spec(id).dims.L.max, spec(id).dims.W.min, spec(id).dims.H.max]]) {
      const d = build(id, L, W, H);
      expect(d.cuts).toHaveLength(0);
      const pairs = d.panels.flatMap((p) => Object.keys(p.joins ?? {}).map((o) => [p, panel(d, o)] as const));
      expect(pairs).toHaveLength(count);
      for (const [a, b] of pairs) {
        expect(a.joins![b.id]).toBe("crease");
        const m = sharedMid(a, b);
        expect(m, `${a.id} / ${b.id} share an edge`).not.toBeNull();
        expect(Math.min(...d.creases.map(([p, q]) => segDist(m!, p, q))), `${a.id} / ${b.id}`).toBeLessThan(1e-6);
      }
    }
  });
});
