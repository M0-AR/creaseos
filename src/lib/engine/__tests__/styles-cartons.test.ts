import { describe, expect, it } from "vitest";
import * as polygonClipping from "polygon-clipping";
import type { Polygon } from "polygon-clipping";
import { BOARDS, getBoard } from "../boards";
import { foldMatrices, foldedBounds, transformPoint } from "../fold";
import { STRUCTURES } from "../structures";
import { verifyDieline } from "../verify";
import {
  CARD_CLEARANCE,
  CARTONS_STRUCTURES,
  crashLockGeometry,
  flipTopGeometry,
  hangTabGeometry,
  snapLockGeometry,
  thumbNotchRadius,
  windowMargin,
} from "../styles/cartons";
import type { Dieline, Panel, Vec2 } from "../types";
import { AR_CARTONS } from "../../i18n/ar-phrases-cartons";
import { translateToArabic } from "../../i18n/ar";

const pc =
  "default" in polygonClipping
    ? (polygonClipping as unknown as { default: typeof polygonClipping }).default
    : polygonClipping;

type Size = { L: number; W: number; H: number };
const S = (id: string) => CARTONS_STRUCTURES.find((s) => s.id === id)!;
const defaults = (id: string): Size => ({ L: S(id).dims.L.default, W: S(id).dims.W.default, H: S(id).dims.H.default });
function build(id: string, size: Partial<Size> = {}, boardId?: string): Dieline {
  const s = S(id);
  return s.build({ ...defaults(id), ...size, board: getBoard(boardId ?? s.materials[0]) });
}
const panel = (d: Dieline, id: string) => d.panels.find((p) => p.id === id)!;

/** World (folded) corners of a polygon that belongs to panel p. */
function world(d: Dieline, p: Panel, pts: Vec2[] = p.polygon): [number, number, number][] {
  const m = foldMatrices(d, 1).get(p.id)!;
  return pts.map(([x, y]) => transformPoint(m, x, y, p.lift));
}
const xy = (pts: [number, number, number][]): Vec2[] => pts.map(([x, y]) => [x, y]);

function distToSeg(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function insideOrOn(p: Vec2, ring: Vec2[], tol = 0.6): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit || ring.some((a, i) => distToSeg(p, a, ring[(i + 1) % ring.length]) < tol);
}
function area(ring: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) s += ring[i][0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * ring[i][1];
  return Math.abs(s / 2);
}
const bbox = (pts: Vec2[]) => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

describe("cartons batch: metadata", () => {
  it("has seven structures with new ids and codes", () => {
    expect(CARTONS_STRUCTURES.map((s) => s.id)).toEqual([
      "crash-lock-bottom",
      "snap-lock-bottom",
      "hang-tab-carton",
      "window-carton",
      "playing-card-box",
      "flip-top-carton",
      "tamper-evident-carton",
    ]);
    // the rest of the catalog (this batch may already be registered in it)
    const mine = new Set(CARTONS_STRUCTURES.map((s) => s.id));
    const others = STRUCTURES.filter((s) => !mine.has(s.id) || s !== CARTONS_STRUCTURES.find((c) => c.id === s.id));
    const ids = new Set(others.map((s) => s.id));
    const codes = new Set(others.map((s) => s.code));
    expect(new Set(CARTONS_STRUCTURES.map((s) => s.code)).size).toBe(7);
    for (const s of CARTONS_STRUCTURES) {
      expect(ids.has(s.id), s.id).toBe(false);
      expect(codes.has(s.code), s.code).toBe(false);
      expect(s.code).toMatch(/^(ECMA A\d\d\.\d\d\.\d\d\.\d\d|DM-CTN-\d\d)$/);
      expect(s.category).toBe("tuck");
      expect(s.blurb.length).toBeGreaterThan(20);
      expect(s.materials.length).toBeGreaterThanOrEqual(3);
      for (const m of s.materials) expect(BOARDS.some((b) => b.id === m), m).toBe(true);
      for (const k of ["L", "W", "H"] as const) {
        expect(s.dims[k].min).toBeLessThan(s.dims[k].default);
        expect(s.dims[k].default).toBeLessThanOrEqual(s.dims[k].max);
      }
    }
    expect(S("crash-lock-bottom").code).toBe("ECMA A60.20.00.03");
    expect(S("snap-lock-bottom").code).toBe("ECMA A55.20.01.03");
  });
});

describe("cartons batch: valid blanks", () => {
  const sizes = (id: string): [string, Size][] => {
    const { L, W, H } = S(id).dims;
    return [
      ["min", { L: L.min, W: W.min, H: H.min }],
      ["default", defaults(id)],
      ["max", { L: L.max, W: W.max, H: H.max }],
      ["very wide", { L: L.max, W: W.min, H: H.min }],
      ["very tall", { L: L.min, W: W.min, H: H.max }],
      ["very deep", { L: L.min, W: W.max, H: H.min }],
      ["odd", { L: L.min * 1.37 + 0.3, W: W.default * 0.81 + 0.2, H: H.default * 1.13 }],
    ];
  };
  it.each(CARTONS_STRUCTURES.map((s) => s.id))("%s passes verifyDieline at every size on every listed board", (id) => {
    for (const boardId of S(id).materials) {
      for (const [label, size] of sizes(id)) {
        expect(verifyDieline(build(id, size, boardId)), `${id} ${label} on ${boardId}`).toEqual([]);
      }
    }
  });
});

describe("cartons batch: folded outside size", () => {
  // Expected outside size of the folded pack along engine x, y, z (inside + 2 × caliper).
  const expected: Record<string, (s: Size, t: number) => [number, number, number]> = {
    "crash-lock-bottom": ({ L, W, H }, t) => [L + 2 * t, W + 2 * t, H + 2 * t],
    "snap-lock-bottom": ({ L, W, H }, t) => [L + 2 * t, W + 2 * t, H + 2 * t],
    "hang-tab-carton": ({ L, W, H }, t) => [L + 2 * t, W + 2 * t, H + t + hangTabGeometry(H + t).header + t],
    "window-carton": ({ L, W, H }, t) => [L + 2 * t, W + 2 * t, H + 2 * t],
    "playing-card-box": ({ L, W, H }, t) => [L + 2 * CARD_CLEARANCE + 2 * t, W + 2 * t, H + 2 * CARD_CLEARANCE + 2 * t],
    "flip-top-carton": ({ L, W, H }, t) => [L + 2 * t, W + 2 * t, H + 2 * t],
    "tamper-evident-carton": ({ L, W, H }, t) => [L + 2 * t, W + 2 * t, H + 2 * t],
  };
  it.each(CARTONS_STRUCTURES.map((s) => s.id))("%s folds to its outside size within ±(2·caliper + 1.5) mm", (id) => {
    const { L, W, H } = S(id).dims;
    for (const size of [defaults(id), { L: L.min, W: W.min, H: H.min }, { L: L.max, W: W.max, H: H.max }]) {
      for (const boardId of [S(id).materials[0], "kraft-350"]) {
        const d = build(id, size, boardId);
        const t = d.board.caliper;
        const b = foldedBounds(d, 1);
        const ext = [0, 1, 2].map((i) => b.max[i] - b.min[i]);
        const want = expected[id](size, t);
        for (let i = 0; i < 3; i++) expect(Math.abs(ext[i] - want[i]), `${id} axis ${i} ${JSON.stringify(size)}`).toBeLessThanOrEqual(2 * t + 1.5);
      }
    }
  });
});

describe("crash-lock bottom", () => {
  const sizes: Partial<Size>[] = [{}, { L: 30, W: 20 }, { L: 300, W: 200 }, { L: 300, W: 20 }, { L: 30, W: 200 }];

  it("cuts each glue triangle off with a 45° crease that bisects the corner", () => {
    for (const size of sizes) {
      const d = build("crash-lock-bottom", size);
      const tris = d.panels.filter((p) => p.name === "Glue triangle");
      expect(tris.map((p) => p.parent).sort()).toEqual(["back-bottom", "front-bottom"]);
      for (const tri of tris) {
        const [a, b] = tri.hinge!;
        const ang = (Math.atan2(Math.abs(b[1] - a[1]), Math.abs(b[0] - a[0])) * 180) / Math.PI;
        expect(ang).toBeCloseTo(45, 9);
        // the crease starts at the corner where the wall crease meets the bottom crease
        const wall = panel(d, tri.parent === "back-bottom" ? "back" : "front");
        expect(a).toEqual(wall.polygon[0]);
      }
    }
  });

  it("makes the long bottom panels about W/2 deep (research note 03)", () => {
    const d = build("crash-lock-bottom");
    const Wp = d.dims.W + d.board.caliper;
    for (const id of ["back-bottom", "front-bottom"]) {
      const depth = -Math.min(...panel(d, id).polygon.map((p) => p[1]));
      expect(Math.abs(depth - Wp / 2)).toBeLessThanOrEqual(1);
    }
    expect(crashLockGeometry(100, 50).dL).toBeCloseTo(24.5, 9);
  });

  it("glues each triangle flat onto the neighbouring side bottom panel once erected", () => {
    for (const size of sizes) {
      const d = build("crash-lock-bottom", size);
      for (const [tri, side] of [["back-glue-triangle", "side-b-bottom"], ["front-glue-triangle", "side-a-bottom"]]) {
        const tw = world(d, panel(d, tri));
        const sw = world(d, panel(d, side));
        const z = sw.reduce((s, p) => s + p[2], 0) / sw.length;
        for (const p of tw) expect(Math.abs(p[2] - z), `${tri} ${JSON.stringify(size)}`).toBeLessThan(1);
        for (const p of xy(tw)) expect(insideOrOn(p, xy(sw)), `${tri} point ${p} on ${side} ${JSON.stringify(size)}`).toBe(true);
        // the whole bottom sits on the floor
        for (const p of sw) expect(Math.abs(p[2])).toBeLessThan(1);
      }
    }
  });

  it("is not the plain auto-lock: it has diagonal glue creases the four-flap lock lacks", () => {
    const diagonal = (d: Dieline) =>
      d.creases.filter(([a, b]) => Math.abs(a[0] - b[0]) > 0.1 && Math.abs(a[1] - b[1]) > 0.1).length;
    expect(diagonal(build("crash-lock-bottom"))).toBe(2);
    const auto = STRUCTURES.find((s) => s.id === "auto-lock-bottom")!;
    expect(diagonal(auto.build({ L: 80, W: 50, H: 120, board: getBoard("sbs-350") }))).toBe(0);
  });
});

describe("snap-lock 1-2-3 bottom", () => {
  it("cuts the slot sides at 60° to the free edge (US4583678)", () => {
    const d = build("snap-lock-bottom");
    const p = panel(d, "back-bottom").polygon;
    const [a, b] = [p[3], p[4]];
    expect((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI).toBeCloseTo(60, 9);
    const { k } = snapLockGeometry(100, 50);
    expect(k).toBeCloseTo(1 / Math.sqrt(3), 9);
  });

  it("snaps the dovetail tongue into the slot without the panels overlapping", () => {
    for (const size of [{}, { L: 30, W: 20 }, { L: 300, W: 200 }, { L: 300, W: 20 }, { L: 30, W: 200 }] as Partial<Size>[]) {
      const d = build("snap-lock-bottom", size);
      const Wp = d.dims.W + d.board.caliper;
      const { n, clr } = snapLockGeometry(d.dims.L + d.board.caliper, Wp);
      const fb = panel(d, "front-bottom");
      const back = world(d, panel(d, "back-bottom"));
      const front = world(d, fb);
      for (const p of [...back, ...front]) expect(Math.abs(p[2])).toBeLessThan(1);
      // the back wall stands on world y = 0, the front wall Wp away; the tongue tip reaches n − clearance past the middle
      const frontY = world(d, fb, fb.hinge!)[0][1];
      const dir = Math.sign(0 - frontY);
      expect(Math.abs(frontY)).toBeCloseTo(Wp, 6);
      const reach = Math.max(...front.map((p) => (p[1] - frontY) * dir)) - Wp / 2;
      expect(reach).toBeCloseTo(n - clr, 6);
      const ring = (pts: Vec2[]): Polygon => [[...pts, pts[0]]];
      const overlap = pc.intersection(ring(xy(back)), ring(xy(front)));
      const ov = overlap.reduce((s, poly) => s + area(poly[0].slice(0, -1) as Vec2[]), 0);
      expect(ov, JSON.stringify(size)).toBeLessThan(0.5);
      // dovetail: wider at the tip than at the neck, so the locking points hold it in
      const fp = panel(d, "front-bottom").polygon;
      expect(Math.abs(fp[4][0] - fp[5][0])).toBeGreaterThan(Math.abs(fp[3][0] - fp[6][0]));
    }
  });
});

describe("hang-tab carton", () => {
  it.each([{}, { L: 45, H: 60 }, { L: 250, H: 350 }] as Partial<Size>[])("has a 32 × 10 mm euro slot with ≥ 12 mm board above it %j", (size) => {
    const d = build("hang-tab-carton", size);
    const back = panel(d, "back");
    const top = Math.max(...back.polygon.map((p) => p[1]));
    const slot = bbox(back.holes![0]);
    expect(slot.maxX - slot.minX).toBeCloseTo(32, 6);
    expect(slot.maxY - slot.minY).toBeCloseTo(10, 6);
    expect(top - slot.maxY).toBeGreaterThanOrEqual(12 - 1e-9);
    const bx = bbox(back.polygon);
    expect((slot.minX + slot.maxX) / 2).toBeCloseTo((bx.minX + bx.maxX) / 2, 6);
    // the slot sits in the header, clear of the top-lid crease
    expect(slot.minY).toBeGreaterThan(d.dims.H + d.board.caliper + 5);
    const header = top - (d.dims.H + d.board.caliper);
    expect(header).toBeGreaterThanOrEqual(35);
    expect(header).toBeLessThanOrEqual(48);
  });

  it("folds the lining down so its slot lines up with the header slot (double thickness)", () => {
    const d = build("hang-tab-carton");
    const back = panel(d, "back");
    const lining = panel(d, "hang-tab-lining");
    expect(lining.foldDeg).toBe(180);
    const a = world(d, back, back.holes![0]);
    const b = world(d, lining, lining.holes![0]);
    for (let i = 0; i < 3; i++) {
      const lo = (pts: number[][]) => Math.min(...pts.map((p) => p[i]));
      const hi = (pts: number[][]) => Math.max(...pts.map((p) => p[i]));
      expect(Math.abs(lo(a) - lo(b))).toBeLessThan(0.5);
      expect(Math.abs(hi(a) - hi(b))).toBeLessThan(0.5);
    }
  });
});

describe("window carton", () => {
  const margin = (d: Dieline) => {
    const front = panel(d, "front");
    const f = bbox(front.polygon);
    const w = bbox(front.holes![0]);
    return Math.min(w.minX - f.minX, f.maxX - w.maxX, w.minY - f.minY, f.maxY - w.maxY);
  };

  it("keeps the window 15 mm from the creases when the front is big enough", () => {
    expect(margin(build("window-carton"))).toBeCloseTo(15, 6);
    expect(margin(build("window-carton", { L: 400, H: 500 }))).toBeCloseTo(15, 6);
    expect(build("window-carton").outline).toHaveLength(2);
  });

  it("shrinks the margin on small fronts but never below 5 mm", () => {
    const small = margin(build("window-carton", { L: 20, H: 20 }));
    expect(small).toBeLessThan(15);
    expect(small).toBeGreaterThanOrEqual(5);
    expect(windowMargin(10, 10)).toBe(5);
    expect(windowMargin(30, 200)).toBeCloseTo(7.5, 9);
    for (const L of [20, 24, 31, 45, 59, 61, 120]) {
      for (const H of [20, 27, 44, 80]) {
        const m = margin(build("window-carton", { L, H }));
        expect(m, `${L} × ${H}`).toBeGreaterThanOrEqual(5);
        expect(m).toBeLessThanOrEqual(15 + 1e-9);
      }
    }
  });
});

describe("playing-card tuck box", () => {
  it("defaults to a poker deck and folds to about 66 × 91 mm outside (note 05)", () => {
    expect(defaults("playing-card-box")).toEqual({ L: 63, W: 22, H: 88 });
    const d = build("playing-card-box");
    const b = foldedBounds(d, 1);
    expect(Math.abs(b.max[0] - b.min[0] - 66)).toBeLessThan(1);
    expect(Math.abs(b.max[2] - b.min[2] - 91)).toBeLessThan(1);
  });

  it("cuts a half-moon thumb notch into the free top edge of the front", () => {
    const d = build("playing-card-box");
    const front = panel(d, "front");
    const t = d.board.caliper;
    const Lp = d.dims.L + 2 * CARD_CLEARANCE + t;
    const Hp = d.dims.H + 2 * CARD_CLEARANCE + t;
    const r = thumbNotchRadius(Lp);
    expect(2 * r).toBeGreaterThanOrEqual(18); // about a 20 mm wide half-moon on a poker box
    expect(2 * r).toBeLessThanOrEqual(24);
    const fb = bbox(front.polygon);
    const cx = (fb.minX + fb.maxX) / 2;
    const notch = front.polygon.filter((p) => p[1] < Hp - 1e-6 && p[1] > 1e-6);
    expect(Math.min(...notch.map((p) => p[1]))).toBeCloseTo(Hp - r, 6);
    for (const p of notch) expect(Math.hypot(p[0] - cx, p[1] - Hp)).toBeCloseTo(r, 6);
    // nothing hinges on the front's top edge: the tuck end is the lid from the back wall
    const onTop = d.panels.filter((p) => p.hinge && p.hinge.every(([x, y]) => Math.abs(y - Hp) < 1e-6 && x >= fb.minX - 1e-6 && x <= fb.maxX + 1e-6));
    expect(onTop).toHaveLength(0);
    expect(panel(d, "top").parent).toBe("back");
  });
});

describe("hinge-lid flip-top carton", () => {
  it("is two pieces: the shell and a separate inner collar", () => {
    const d = build("flip-top-carton");
    expect(d.roots.map((r) => r.panelId).sort()).toEqual(["collar-front", "front-body"]);
  });

  it("hinges the lid on the back panel only (EU TPD art. 14)", () => {
    const d = build("flip-top-carton");
    const byId = new Map(d.panels.map((p) => [p.id, p]));
    const inLid = (p: Panel): boolean => p.id === "lid-back" || (!!p.parent && p.parent !== "back-body" && inLid(byId.get(p.parent)!));
    const lid = d.panels.filter(inLid);
    expect(lid.map((p) => p.id)).toContain("lid-front");
    const links = lid.filter((p) => p.parent && !inLid(byId.get(p.parent)!));
    expect(links.map((p) => [p.id, p.parent])).toEqual([["lid-back", "back-body"]]);
  });

  it("stands upright on z = 0 with its height along z, front at the high-y face", () => {
    for (const size of [{}, { L: 30, W: 12, H: 40 }, { L: 150, W: 60, H: 200 }] as Partial<Size>[]) {
      for (const boardId of ["sbs-300", "metallized-350"]) {
        const d = build("flip-top-carton", size, boardId);
        const t = d.board.caliper;
        const b = foldedBounds(d, 1);
        expect(Math.abs(b.min[2]), JSON.stringify(size)).toBeLessThanOrEqual(0.6);
        expect(Math.abs(b.max[2] - b.min[2] - (d.dims.H + 2 * t))).toBeLessThanOrEqual(2 * t + 1.5);
        // the bottom panel lies on the floor, the lid top at the full height
        for (const p of world(d, panel(d, "bottom"))) expect(Math.abs(p[2])).toBeLessThan(0.6);
        for (const p of world(d, panel(d, "lid-top"))) expect(p[2]).toBeCloseTo(d.dims.H + t, 6);
        for (const p of world(d, panel(d, "front-body"))) expect(p[1]).toBeCloseTo(b.max[1], 6);
      }
    }
  });

  it("stands the collar above the body cut, inside the closed lid", () => {
    for (const size of [{}, { L: 30, W: 12, H: 40 }, { L: 150, W: 60, H: 200 }] as Partial<Size>[]) {
      const d = build("flip-top-carton", size);
      const g = flipTopGeometry({ ...defaults("flip-top-carton"), ...size, board: d.board });
      const zs = (id: string) => world(d, panel(d, id)).map((p) => p[2]);
      const cut = Math.max(...zs("front-body"));
      expect(cut).toBeCloseTo(g.Hb, 6);
      expect(Math.min(...zs("lid-front"))).toBeCloseTo(cut, 6); // lid front closes onto the body
      const collar = d.panels.filter((p) => p.id.startsWith("collar")).flatMap((p) => world(d, p));
      const cz = collar.map((p) => p[2]);
      // the collar reaches p up into the lid and q down into the body
      expect(Math.max(...cz) - cut).toBeCloseTo(g.p, 6);
      expect(cut - Math.min(...cz)).toBeCloseTo(g.q, 6);
      expect(g.p).toBeLessThan(g.lidH);
      const b = foldedBounds(d, 1);
      for (const p of collar) {
        for (let i = 0; i < 3; i++) {
          expect(p[i]).toBeGreaterThanOrEqual(b.min[i] - 1e-6);
          expect(p[i]).toBeLessThanOrEqual(b.max[i] + 1e-6);
        }
      }
      // collar front lies against the inside of the front, one caliper behind it, one caliper in from each side
      const front = world(d, panel(d, "front-body"));
      const cf = world(d, panel(d, "collar-front"));
      for (const p of cf) expect(front[0][1] - p[1]).toBeCloseTo(d.board.caliper, 6);
      const cx = cf.map((p) => p[0]);
      expect(Math.min(...cx) - b.min[0]).toBeCloseTo(d.board.caliper, 6);
      expect(b.max[0] - Math.max(...cx)).toBeCloseTo(d.board.caliper, 6);
    }
  });

  it("cuts the lid line through the side flaps (shared edges become knife cuts)", () => {
    const d = build("flip-top-carton");
    const g = flipTopGeometry({ ...defaults("flip-top-carton"), board: d.board });
    const yLid = -(d.dims.W + d.board.caliper) - g.Hb; // the lid hinge on the back
    const lidCuts = d.cuts.filter(([a, b]) => Math.abs(a[1] - yLid) < 1e-6 && Math.abs(b[1] - yLid) < 1e-6);
    expect(lidCuts).toHaveLength(2); // left and right side flaps
    for (const [a, b] of lidCuts) expect(Math.abs(b[0] - a[0])).toBeCloseTo(d.dims.W + d.board.caliper, 6);
    // the back keeps its crease (the hinge) and is not cut
    expect(d.creases.some(([a, b]) => Math.abs(a[1] - yLid) < 1e-6 && Math.abs(b[1] - yLid) < 1e-6)).toBe(true);
  });
});

describe("cartons batch: knife cuts", () => {
  it("adds slits only where the flip-top lid meets the body", () => {
    for (const s of CARTONS_STRUCTURES) {
      const d = build(s.id);
      expect(d.cuts.length, s.id).toBe(s.id === "flip-top-carton" ? 2 : 0);
    }
  });
});

describe("tamper-evident pharma carton", () => {
  it("seals both tucks on perforated hinges with a tear tab in each lid", () => {
    const d = build("tamper-evident-carton");
    for (const end of ["top", "bottom"]) {
      expect(panel(d, `${end}-tuck`).hingeKind).toBe("perforation");
      expect(panel(d, end).marks?.map((m) => m.kind)).toEqual(["tear"]);
      // straight tuck: both lids on the front wall
      expect(bbox(panel(d, end).polygon).minX).toBeCloseTo(bbox(panel(d, "front").polygon).minX, 9);
    }
    expect(panel(d, "top").parent).toBe("front");
    expect(panel(d, "front").parent).toBe("bottom");
    expect(d.marks.filter((m) => m.kind === "perforation")).toHaveLength(2);
    expect(d.marks.filter((m) => m.kind === "tear")).toHaveLength(2);
    // the perforated hinges are not drawn as plain creases
    const perf = panel(d, "top-tuck").hinge!;
    expect(d.creases.some(([a, b]) => a === perf[0] && b === perf[1])).toBe(false);
    expect(S("tamper-evident-carton").blurb).toMatch(/Braille/);
    expect(S("tamper-evident-carton").blurb).toMatch(/DataMatrix/);
    expect(S("tamper-evident-carton").blurb).toMatch(/EU FMD/);
  });
});

describe("cartons batch: Arabic", () => {
  it("translates every name, blurb, panel name and dimension label", () => {
    const missing = new Set<string>();
    for (const s of CARTONS_STRUCTURES) {
      for (const key of [s.name, s.blurb]) if (!AR_CARTONS[key]) missing.add(key);
      const labels = (["L", "W", "H"] as const).map((k) => s.dims[k].label);
      for (const key of [...labels, ...build(s.id).panels.map((p) => p.name)]) {
        if (!AR_CARTONS[key] && !translateToArabic(key)) missing.add(key);
      }
    }
    expect([...missing]).toEqual([]);
    for (const v of Object.values(AR_CARTONS)) expect(v).toMatch(/[\u0600-\u06FF]/);
  });
});
