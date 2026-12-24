import { describe, expect, it } from "vitest";
import { BOARDS, getBoard } from "../boards";
import { foldMatrices, foldedBounds, transformPoint } from "../fold";
import { PILLOW_MAX_SAGITTA, SHAPES_STRUCTURES } from "../styles/shapes";
import { STRUCTURES } from "../structures";
import type { Dieline, Panel, StructureDef, Vec2 } from "../types";
import { verifyDieline } from "../verify";
import { AR_SHAPES } from "../../i18n/ar-phrases-shapes";
import geometryPhrases from "../../i18n/ar-phrases-geometry";

const EXISTING_IDS = `reverse-tuck-end straight-tuck-end paper-sleeve belly-band mailer-box shipping-box auto-lock-bottom telescope-box
drawer-box counter-display shelf-tray cake-box pizza-box paper-bag fold-top-bag greeting-card postcard rigid-tray bottle-carrier
gable-box hanging-box document-folder full-tuck-end seal-end tuck-top-carton straight-tuck-mailer ecommerce-mailer document-mailer
one-piece-shipper donut-box takeaway-box burger-clamshell bakery-box cookie-box pastry-box wing-mailer hinged-lid-shipper
magnetic-book-box open-tray lipped-tray nesting-tray shelf-ready-tray header-display floor-display tent-card triangle-tray
pentagon-tray hexagon-tray heptagon-tray octagon-tray nonagon-tray decagon-tray dodecagon-tray round-tray pyramid-box tri-sleeve
square-sleeve pent-sleeve hex-sleeve hept-sleeve oct-sleeve nonagon-sleeve dec-sleeve cup-sleeve jar-sleeve bottle-band drum-band
slipcase tri-fold-card gate-fold-card concertina-card book-jacket swing-tag bookmark coaster envelope two-piece-mailer
two-piece-shipper two-piece-tray rigid-lid rigid-shoulder-box rigid-collar-box document-wallet presentation-folder ring-binder
cup-carrier basket-carrier sock-hanger earring-card neck-tag round-tag half-slotted-container full-overlap-container
edge-protector food-boat tea-sachet boutique-bag gift-bag flat-bag wine-bag`.split(/\s+/);
const CATEGORIES = "tuck sleeve mailer shipping tray display food bag card rigid carrier merchandise folder".split(" ");

const S = (id: string): StructureDef => SHAPES_STRUCTURES.find((s) => s.id === id)!;
const build = (s: StructureDef, L: number, W: number, H: number, boardId = s.materials[0]) => s.build({ L, W, H, board: getBoard(boardId) });
const def = (id: string, boardId?: string) => {
  const s = S(id);
  return build(s, s.dims.L.default, s.dims.W.default, s.dims.H.default, boardId);
};
const panel = (d: Dieline, id: string): Panel => d.panels.find((p) => p.id === id)!;
const size = (d: Dieline) => {
  const b = foldedBounds(d, 1);
  return [0, 1, 2].map((i) => b.max[i] - b.min[i]);
};
/** Folded world position of a blank point of a panel. */
const world = (d: Dieline, id: string, p: Vec2) => transformPoint(foldMatrices(d, 1).get(id)!, p[0], p[1], 0);
const dist3 = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const distToSegment = (p: Vec2, a: Vec2, b: Vec2) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const walls = (d: Dieline) => d.panels.filter((p) => /^wall-\d+$/.test(p.id));
const tol = (d: Dieline) => 2 * d.board.caliper + 1.5;
/** Top edge of every wall after folding (blank y = max y of the wall), as 3D segments. */
const wallTops = (d: Dieline) =>
  walls(d).map((w) => {
    const yTop = Math.max(...w.polygon.map((v) => v[1]));
    return w.polygon.filter((v) => v[1] === yTop).map((v) => world(d, w.id, v));
  });
const dist3Segment = (p: number[], [a, b]: number[][]) => {
  const ab = [0, 1, 2].map((i) => b[i] - a[i]);
  const t = Math.max(0, Math.min(1, [0, 1, 2].reduce((s, i) => s + (p[i] - a[i]) * ab[i], 0) / [0, 1, 2].reduce((s, i) => s + ab[i] ** 2, 0)));
  return dist3(p, [0, 1, 2].map((i) => a[i] + t * ab[i]));
};
/** The folded lid closes the tube: every lid vertex sits on a wall's top edge and every wall corner is a lid corner. */
const expectClosed = (d: Dieline, lidId: string) => {
  const tops = wallTops(d);
  const lid = panel(d, lidId).polygon.map((v) => world(d, lidId, v));
  for (const v of lid) expect(Math.min(...tops.map((seg) => dist3Segment(v, seg)))).toBeLessThan(0.01);
  for (const c of tops.flat()) expect(Math.min(...lid.map((v) => dist3(v, c)))).toBeLessThan(0.01);
};

describe("shapes batch metadata", () => {
  it("has eight structures with unique new ids and codes", () => {
    expect(SHAPES_STRUCTURES).toHaveLength(8);
    const ids = SHAPES_STRUCTURES.map((s) => s.id);
    expect(new Set(ids).size).toBe(8);
    for (const id of ids) expect(EXISTING_IDS).not.toContain(id);
    expect(new Set(SHAPES_STRUCTURES.map((s) => s.code)).size).toBe(8);
    expect(S("pillow-box").code).toBe("ECMA F70.01.00.00");
  });

  it.each(SHAPES_STRUCTURES.map((s) => s.id))("%s has valid metadata and Arabic text", (id) => {
    const s = S(id);
    const boards = new Set(BOARDS.map((b) => b.id));
    expect(s.code).toMatch(/[A-Z]{2,}/);
    expect(s.code.startsWith("DM-") ? s.code : "DM-SHP-00").toMatch(/^DM-SHP-\d\d$/);
    expect(CATEGORIES).toContain(s.category);
    expect(s.blurb.length).toBeGreaterThan(20);
    expect(s.materials.length).toBeGreaterThanOrEqual(3);
    for (const m of s.materials) expect(boards.has(m)).toBe(true);
    for (const k of ["L", "W", "H"] as const) {
      expect(s.dims[k].min).toBeGreaterThan(0);
      expect(s.dims[k].min).toBeLessThan(s.dims[k].default);
      expect(s.dims[k].default).toBeLessThanOrEqual(s.dims[k].max);
      const label = s.dims[k].label;
      if (!["Length", "Width", "Height"].includes(label)) expect(AR_SHAPES[label], label).toBeTruthy();
    }
    expect(AR_SHAPES[s.name]).toBeTruthy();
    expect(AR_SHAPES[s.blurb]).toBeTruthy();
    for (const p of def(id).panels) {
      const known = AR_SHAPES[p.name] ?? geometryPhrases[p.name] ?? (/^Wall \d+$/.test(p.name) ? "pattern" : undefined);
      expect(known, `${id}: ${p.name}`).toBeTruthy();
    }
    for (const v of Object.values(AR_SHAPES)) expect(v).toMatch(/[\u0600-\u06FF]/);
  });
});

describe("shapes batch blanks are valid", () => {
  it.each(SHAPES_STRUCTURES.map((s) => s.id))("%s passes the geometry checker at min, default, max and odd sizes", (id) => {
    const s = S(id);
    const { L, W, H } = s.dims;
    const sizes: [number, number, number][] = [
      [L.min, W.min, H.min],
      [L.default, W.default, H.default],
      [L.max, W.max, H.max],
      [L.max, W.min, H.max], // long and narrow, tall
      [L.min, W.max, H.min], // short and wide, low
      [L.min, W.min, H.max],
    ];
    for (const [l, w, h] of sizes) {
      expect(verifyDieline(build(s, l, w, h)), `${id} ${l}×${w}×${h}`).toEqual([]);
    }
    for (const m of s.materials) expect(verifyDieline(build(s, L.default, W.default, H.default, m)), `${id} on ${m}`).toEqual([]);
  });
});

describe("shapes batch knife slits", () => {
  // None of these blanks has flaps that touch along an edge without a crease (dust flaps, crash-lock flaps and lids
  // only meet at corner points), so there is no slit to cut; the pillow strips are joined with "none".
  it.each(SHAPES_STRUCTURES.map((s) => s.id))("%s has no knife slits between panels", (id) => {
    const s = S(id);
    for (const k of ["min", "default", "max"] as const) expect(build(s, s.dims.L[k], s.dims.W[k], s.dims.H[k]).cuts).toEqual([]);
  });
});

describe("shapes batch survives a size sweep", () => {
  it("builds valid blanks for 25 pseudo-random sizes of every structure, interleaved", () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 25; i++) {
      for (const s of SHAPES_STRUCTURES) {
        const [L, W, H] = (["L", "W", "H"] as const).map((k) => Math.round((s.dims[k].min + rnd() * (s.dims[k].max - s.dims[k].min)) * 10) / 10);
        const m = s.materials[i % s.materials.length];
        expect(verifyDieline(build(s, L, W, H, m)), `${s.id} ${L}×${W}×${H} on ${m}`).toEqual([]);
      }
    }
  });

  it("still builds after the existing catalog has run through the shared polygon clipper", () => {
    for (const s of [...STRUCTURES, ...SHAPES_STRUCTURES]) {
      for (const k of ["min", "default", "max"] as const) {
        expect(verifyDieline(build(s, s.dims.L[k], s.dims.W[k], s.dims.H[k])), `${s.id} ${k}`).toEqual([]);
      }
    }
  });
});

describe("polygon tuck cartons", () => {
  const cases = [
    { id: "hexagon-carton", n: 6, k: Math.sqrt(3), corners: 2 / Math.sqrt(3) },
    { id: "octagon-carton", n: 8, k: 1 + Math.SQRT2, corners: 1 },
  ];
  it.each(cases)("$id walls follow the across-flats formula and fold to the expected size", ({ id, n, k, corners }) => {
    const s = S(id);
    for (const [F, tuck, H] of [[s.dims.L.default, s.dims.W.default, s.dims.H.default], [s.dims.L.min, 8, 40], [s.dims.L.max, 30, 350]]) {
      const d = build(s, F, tuck, H);
      const t = d.board.caliper;
      const ws = walls(d);
      expect(ws).toHaveLength(n);
      for (const w of ws) expect(w.polygon[1][0] - w.polygon[0][0]).toBeCloseTo(F / k + t, 6); // panel = s + t
      const [x, y, z] = size(d);
      const outer = F + 2 * t;
      expect(Math.abs(y - outer)).toBeLessThan(tol(d)); // across flats
      expect(Math.abs(x - outer * corners)).toBeLessThan(tol(d)); // across corners (hexagon) / flats (octagon)
      expect(Math.abs(z - (H + 2 * t))).toBeLessThan(tol(d));
    }
  });

  it.each(cases)("$id lids close the tube and the tucks drop into the wall without a dust flap", ({ id, n }) => {
    const d = def(id);
    expectClosed(d, "top-lid");
    for (const [end, tuckWall] of [["top", n / 2], ["bottom", 0]] as const) {
      const tuck = panel(d, `${end}-tuck`);
      const mid: Vec2 = [(tuck.hinge![0][0] + tuck.hinge![1][0]) / 2, (tuck.hinge![0][1] + tuck.hinge![1][1]) / 2];
      const w = panel(d, `wall-${tuckWall + 1}`);
      const y = end === "top" ? Math.max(...w.polygon.map((v) => v[1])) : 0;
      const wallMid = world(d, w.id, [(w.polygon[0][0] + w.polygon[1][0]) / 2, y]);
      expect(dist3(world(d, tuck.id, mid), wallMid)).toBeLessThan(0.01);
      expect(d.panels.some((p) => p.id === `${end}-dust-${tuckWall + 1}`)).toBe(false);
      expect(d.panels.filter((p) => p.id.startsWith(`${end}-dust-`))).toHaveLength(n - 2);
    }
  });
});

describe("triangular prism carton", () => {
  it("folds to base width × length × triangle height and closes both ends", () => {
    const s = S("triangle-carton");
    for (const [L, W, H] of [[200, 36, 31], [60, 20, 15], [400, 100, 90], [300, 100, 15]]) {
      const d = build(s, L, W, H);
      const t = d.board.caliper;
      const [x, y, z] = size(d);
      expect(Math.abs(x - (W + 2 * t))).toBeLessThan(tol(d));
      expect(Math.abs(y - (L + 2 * t))).toBeLessThan(tol(d));
      expect(Math.abs(z - (H + 2 * t))).toBeLessThan(tol(d));
      expectClosed(d, "top-lid");
    }
  });

  it("tucks into wall 3, the one wall at each end without a dust flap", () => {
    const d = def("triangle-carton");
    for (const end of ["top", "bottom"]) {
      const tuck = panel(d, `${end}-tuck`);
      const w = panel(d, "wall-3");
      const y = end === "top" ? Math.max(...w.polygon.map((v) => v[1])) : 0;
      const [h0, h1] = tuck.hinge!;
      const mid = world(d, tuck.id, [(h0[0] + h1[0]) / 2, (h0[1] + h1[1]) / 2]);
      expect(dist3(mid, world(d, w.id, [(w.polygon[0][0] + w.polygon[1][0]) / 2, y]))).toBeLessThan(0.01);
      expect(d.panels.map((p) => p.id).filter((id) => id.startsWith(`${end}-dust-`))).toEqual([`${end}-dust-2`]);
    }
  });
});

describe("pillow box", () => {
  const creaseArcs = (d: Dieline) =>
    ["front", "back"].flatMap((pid) =>
      ["bottom", "top"].map((side) => {
        const flaps = d.panels.filter((p) => p.id.startsWith(`${pid}-${side}-flap-`));
        return [flaps[0].hinge![0], ...flaps.map((f) => f.hinge![1])];
      }),
    );

  it("keeps every curved crease within sagitta ≤ 0.207·chord and on the circle R = c²/(8d) + d/2", () => {
    const s = S("pillow-box");
    const sizes = [[160, 100, 20], [60, 40, 4], [400, 300, 60], [400, 40, 60], [80, 300, 60]];
    for (const [L, W, H] of sizes) {
      const d = build(s, L, W, H);
      for (const pts of creaseArcs(d)) {
        const [a, b] = [pts[0], pts[pts.length - 1]];
        const c = Math.hypot(b[0] - a[0], b[1] - a[1]);
        expect(c).toBeCloseTo(W, 6);
        const sag = Math.max(...pts.map((p) => distToSegment(p, a, b)));
        expect(sag).toBeLessThanOrEqual(PILLOW_MAX_SAGITTA * c + 1e-9);
        expect(sag).toBeGreaterThan(0);
        const R = (c * c) / (8 * sag) + sag / 2;
        // centre: on the chord's perpendicular bisector, R − sag away from the chord, opposite the bulge
        const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const apex = pts[Math.floor(pts.length / 2)];
        const dir = Math.sign(apex[1] - mid[1]);
        const centre: Vec2 = [mid[0], mid[1] - dir * (R - sag)];
        for (const p of pts) expect(Math.hypot(p[0] - centre[0], p[1] - centre[1])).toBeCloseTo(R, 6);
        // tangent at the arc end within ±45° (sin θ0 = c / 2R)
        expect(Math.asin(c / (2 * R)) / (Math.PI / 180)).toBeLessThanOrEqual(45 + 1e-6);
        // short straight hinge segments approximate the curve
        for (let i = 1; i < pts.length; i++) expect(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])).toBeLessThanOrEqual(15);
        expect(pts.length - 1).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("uses the curve depth asked for when it is allowed and clamps it otherwise", () => {
    const s = S("pillow-box");
    const sag = (d: Dieline) => Math.max(...creaseArcs(d)[0].map((p) => p[1]));
    expect(sag(build(s, 160, 100, 20))).toBeCloseTo(20, 6);
    expect(sag(build(s, 160, 100, 40))).toBeLessThanOrEqual(0.207 * 100);
  });

  it("cuts lens-shaped flaps: the cut edge mirrors the crease about the chord", () => {
    const d = def("pillow-box");
    const flap = panel(d, "front-bottom-flap-3");
    const [p1, p2] = flap.hinge!;
    expect(flap.polygon).toContainEqual([p2[0], -p2[1]]);
    expect(flap.polygon).toContainEqual([p1[0], -p1[1]]);
    expect(d.creases.length).toBe(d.panels.length - 1);
  });

  it("draws no slits between the strips of one curved flap and keeps every crease", () => {
    const s = S("pillow-box");
    for (const [L, W, H, k] of [[160, 100, 20, 10], [60, 40, 4, 6], [400, 300, 60, 24]]) {
      const d = build(s, L, W, H);
      expect(d.cuts).toHaveLength(0);
      // 2 panels × 2 ends × k strip creases + back panel crease + glue flap crease
      expect(d.creases).toHaveLength(4 * k + 2);
    }
  });

  it("presses flat to about width × length (the engine cannot bend board)", () => {
    const d = def("pillow-box");
    const [x, y, z] = size(d);
    expect(x).toBeGreaterThanOrEqual(100 - 1e-6);
    expect(x).toBeLessThan(100 + 2 * 15);
    expect(y).toBeCloseTo(160, 6);
    expect(z).toBeLessThanOrEqual(3 * d.board.caliper + 0.01);
  });
});

/** Max distance of a circular hole's vertices from its centre and the hole centre. */
const holeInfo = (hole: Vec2[]) => {
  const xs = hole.map((v) => v[0]);
  const ys = hole.map((v) => v[1]);
  const c: Vec2 = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  return { c, r: Math.max(...hole.map((v) => Math.hypot(v[0] - c[0], v[1] - c[1]))) };
};

describe("cartons with a neck insert", () => {
  const cases = [
    { id: "perfume-carton", frac: 0.45 },
    { id: "wine-carton", frac: 0.36 },
  ];

  it.each(cases)("$id folds to L × W × H with the insert as a second piece inside it", ({ id }) => {
    const s = S(id);
    for (const [L, W, H] of [[s.dims.L.default, s.dims.W.default, s.dims.H.default], [s.dims.L.min, s.dims.W.min, s.dims.H.min], [s.dims.L.max, s.dims.W.min, s.dims.H.max]]) {
      const d = build(s, L, W, H);
      const t = d.board.caliper;
      expect(d.roots).toHaveLength(2);
      const [x, y, z] = size(d);
      expect(Math.abs(x - (L + 2 * t))).toBeLessThan(tol(d));
      expect(Math.abs(y - (W + 2 * t))).toBeLessThan(tol(d));
      expect(Math.abs(z - (H + 2 * t))).toBeLessThan(tol(d));
      // the folded insert lies inside the folded carton's walls
      const box = foldedBounds({ ...d, panels: d.panels.filter((p) => !p.id.startsWith("insert")) }, 1);
      const m = foldMatrices(d, 1);
      for (const p of d.panels.filter((q) => q.id.startsWith("insert"))) {
        for (const [px, py] of p.polygon) {
          const w = transformPoint(m.get(p.id)!, px, py, 0);
          for (let i = 0; i < 3; i++) {
            expect(w[i]).toBeGreaterThan(box.min[i]);
            expect(w[i]).toBeLessThan(box.max[i]);
          }
        }
      }
    }
  });

  it.each(cases)("$id neck hole follows the width rule and stays ≥ 10 mm from the insert creases", ({ id, frac }) => {
    const s = S(id);
    const dd = def(id);
    const { r } = holeInfo(panel(dd, "insert").holes![0]);
    expect(2 * r).toBeCloseTo(Math.floor(frac * s.dims.W.default * 2) / 2, 6);
    for (const [L, W, H] of [[s.dims.L.min, s.dims.W.min, s.dims.H.min], [s.dims.L.max, s.dims.W.max, s.dims.H.max], [s.dims.L.min, s.dims.W.max, s.dims.H.default]]) {
      const d = build(s, L, W, H);
      const ins = panel(d, "insert");
      const { c, r: rad } = holeInfo(ins.holes![0]);
      expect(rad).toBeGreaterThan(5);
      for (const leg of d.panels.filter((p) => p.parent === "insert")) {
        expect(distToSegment(c, leg.hinge![0], leg.hinge![1]) - rad).toBeGreaterThanOrEqual(10 - 1e-6);
      }
      const xs = ins.polygon.map((v) => v[0]);
      expect(c[0] - rad - Math.min(...xs)).toBeGreaterThanOrEqual(10 - 1e-6);
      expect(Math.max(...xs) - c[0] - rad).toBeGreaterThanOrEqual(10 - 1e-6);
    }
  });
});

describe("wine carton crash-lock bottom", () => {
  it("has two glue webs on opposite corners cut off by 45° creases", () => {
    const d = def("wine-carton");
    const webs = d.panels.filter((p) => p.name === "Glue triangle");
    expect(webs).toHaveLength(2);
    for (const web of webs) {
      const [a, b] = web.hinge!;
      const angle = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 180));
      expect(Math.min(angle, 180 - angle)).toBeCloseTo(45, 6);
    }
    const corners = webs.map((w) => world(d, w.id, w.hinge![0]));
    // opposite corners of the L × W footprint: they differ in both x and y
    expect(Math.abs(corners[0][0] - corners[1][0])).toBeGreaterThan(80);
    expect(Math.abs(corners[0][1] - corners[1][1])).toBeGreaterThan(80);
    expect(d.panels.filter((p) => p.name === "Side bottom lock")).toHaveLength(2);
  });
});

describe("dispenser cartons", () => {
  it("tissue box: closed perforated oval in the top panel, ≥ 15 mm from creases, with a centre slit", () => {
    const s = S("tissue-box");
    for (const [L, W, H] of [[240, 120, 60], [120, 80, 40], [320, 160, 140]]) {
      const d = build(s, L, W, H);
      const top = panel(d, "wall-3");
      expect(top.name).toBe("Top panel");
      const perf = top.marks!.find((m) => m.kind === "perforation")!;
      expect(perf.points[0]).toEqual(perf.points[perf.points.length - 1]);
      const xs = top.polygon.map((v) => v[0]);
      const ys = top.polygon.map((v) => v[1]);
      for (const [x, y] of perf.points) {
        expect(Math.min(x - Math.min(...xs), Math.max(...xs) - x, y - Math.min(...ys), Math.max(...ys) - y)).toBeGreaterThanOrEqual(15);
      }
      const ex = perf.points.map((p) => p[0]);
      const ey = perf.points.map((p) => p[1]);
      const [cx, cy, rx, ry] = [(Math.min(...ex) + Math.max(...ex)) / 2, (Math.min(...ey) + Math.max(...ey)) / 2, (Math.max(...ex) - Math.min(...ex)) / 2, (Math.max(...ey) - Math.min(...ey)) / 2];
      expect(ry).toBeGreaterThan(rx); // oval runs along the box length
      const slit = top.holes![0];
      for (const [x, y] of slit) expect(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2).toBeLessThan(1);
      const t = d.board.caliper;
      const [bx, by, bz] = size(d);
      expect(Math.abs(bx - (W + 2 * t))).toBeLessThan(tol(d));
      expect(Math.abs(by - (L + 2 * t))).toBeLessThan(tol(d));
      expect(Math.abs(bz - (H + 2 * t))).toBeLessThan(tol(d));
      // the oval panel ends up on top of the folded box, glued ends closed (no tuck)
      expect(world(d, "wall-3", [cx, cy])[2]).toBeCloseTo(H + t, 6);
      expect(d.panels.some((p) => p.role === "tuck")).toBe(false);
      expect(d.panels.filter((p) => p.name === "Inner end flap")).toHaveLength(2);
    }
  });

  it("tear-off dispenser: U-shaped tear line in the front top that clears the tuck by ≥ 15 mm", () => {
    const s = S("dispenser-carton");
    for (const [L, W, H] of [[130, 70, 80], [60, 40, 60], [300, 150, 250], [60, 150, 60]]) {
      const d = build(s, L, W, H);
      const front = panel(d, "wall-3");
      expect(front.name).toBe("Front wall");
      const tear = front.marks!.find((m) => m.kind === "tear")!;
      const xs = front.polygon.map((v) => v[0]);
      const yTop = Math.max(...front.polygon.map((v) => v[1]));
      expect(tear.points[0][1]).toBeCloseTo(yTop, 6);
      expect(tear.points[tear.points.length - 1][1]).toBeCloseTo(yTop, 6);
      for (const [x] of tear.points) expect(Math.min(x - Math.min(...xs), Math.max(...xs) - x)).toBeGreaterThanOrEqual(6);
      const depth = yTop - Math.min(...tear.points.map((p) => p[1]));
      const tuck = panel(d, "top-tuck");
      const tuckDepth = Math.max(...tuck.polygon.map((v) => v[1])) - tuck.hinge![0][1];
      expect(depth - tuckDepth).toBeGreaterThanOrEqual(15 - 1e-6);
      expect(Math.min(...tear.points.map((p) => p[1]))).toBeGreaterThanOrEqual(20 - 1e-6);
      expect(front.marks!.some((m) => m.kind === "perforation")).toBe(true);
      const t = d.board.caliper;
      const [bx, by, bz] = size(d);
      expect(Math.abs(bx - (L + 2 * t))).toBeLessThan(tol(d));
      expect(Math.abs(by - (W + 2 * t))).toBeLessThan(tol(d));
      expect(Math.abs(bz - (H + 2 * t))).toBeLessThan(tol(d));
    }
    // the tuck slides down inside the front wall, the one with the tear line
    const d = def("dispenser-carton");
    const tuck = panel(d, "top-tuck");
    const [h0, h1] = tuck.hinge!;
    const f = panel(d, "wall-3");
    const yTop = Math.max(...f.polygon.map((v) => v[1]));
    expect(dist3(world(d, tuck.id, [(h0[0] + h1[0]) / 2, (h0[1] + h1[1]) / 2]), world(d, f.id, [(f.polygon[0][0] + f.polygon[1][0]) / 2, yTop]))).toBeLessThan(0.01);
  });
});
