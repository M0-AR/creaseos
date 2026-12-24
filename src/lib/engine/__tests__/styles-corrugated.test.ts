import * as polygonClipping from "polygon-clipping";
import type { Polygon } from "polygon-clipping";
import { describe, expect, it } from "vitest";
import { BOARDS, getBoard } from "../boards";
import { foldMatrices, foldedBounds, transformPoint } from "../fold";
import {
  CORRUGATED_STRUCTURES,
  HAND_HOLE,
  HOLE_MARGIN,
  PARTITION_CELLS,
  VENT_DIAMETER,
  capInside,
  crashLockGeometry,
  octabinWalls,
  partitionSlots,
  postLeg,
  slotWidth,
  tearTrayGeometry,
} from "../styles/corrugated";
import type { Dieline, Panel, StructureDef, Vec2 } from "../types";
import { verifyDieline } from "../verify";
import { AR_CORRUGATED } from "../../i18n/ar-phrases-corrugated";
import geometryPhrases from "../../i18n/ar-phrases-geometry";

const pc =
  "default" in polygonClipping
    ? (polygonClipping as unknown as { default: typeof polygonClipping }).default
    : polygonClipping;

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

const get = (id: string) => CORRUGATED_STRUCTURES.find((s) => s.id === id)!;
type Size = { L: number; W: number; H: number };
const sizeAt = (s: StructureDef, k: "min" | "default" | "max"): Size => ({ L: s.dims.L[k], W: s.dims.W[k], H: s.dims.H[k] });
const build = (s: StructureDef, size: Partial<Size> = {}, boardId = s.materials[0]) =>
  s.build({ ...sizeAt(s, "default"), ...size, board: getBoard(boardId) });
const panel = (d: Dieline, id: string) => d.panels.find((p) => p.id === id)!;

function world(d: Dieline, ids: (id: string) => boolean = () => true): [number, number, number][] {
  const m = foldMatrices(d, 1);
  return d.panels.filter((p) => ids(p.id)).flatMap((p) => p.polygon.map(([x, y]) => transformPoint(m.get(p.id)!, x, y, p.lift)));
}
function extent(pts: [number, number, number][]) {
  const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])));
  const hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])));
  return { lo, hi, size: [0, 1, 2].map((i) => hi[i] - lo[i]) };
}
function expectSize(size: number[], want: number[], tol: number) {
  want.forEach((w, i) => {
    expect(size[i]).toBeGreaterThan(w - tol);
    expect(size[i]).toBeLessThan(w + tol);
  });
}
const tolFor = (d: Dieline) => 2 * d.board.caliper + 1.5;

function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
/** Smallest distance from any vertex of a cut-out to the edge of its panel. */
function holeMargin(p: Panel, hole: Vec2[]): number {
  return Math.min(...hole.map((v) => Math.min(...p.polygon.map((a, i) => distToSegment(v, a, p.polygon[(i + 1) % p.polygon.length])))));
}
const area = (ring: Vec2[]) => Math.abs(ring.reduce((s, [x0, y0], i) => s + x0 * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y0, 0)) / 2;

describe("corrugated batch metadata", () => {
  it("has 12 structures with unique new ids and codes", () => {
    expect(CORRUGATED_STRUCTURES).toHaveLength(12);
    const ids = CORRUGATED_STRUCTURES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(CORRUGATED_STRUCTURES.map((s) => s.code)).size).toBe(ids.length);
    for (const id of ids) expect(EXISTING_IDS).not.toContain(id);
  });

  it.each(CORRUGATED_STRUCTURES.map((s) => [s.id, s] as const))("%s has valid metadata", (_id, s) => {
    expect(s.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(s.code).toMatch(/^(FEFCO \d{4}|DM-COR-\d{2})$/);
    expect(CATEGORIES).toContain(s.category);
    expect(s.blurb.length).toBeGreaterThan(20);
    expect(s.materials.length).toBeGreaterThanOrEqual(3);
    const boardIds = new Set(BOARDS.map((b) => b.id));
    for (const m of s.materials) expect(boardIds.has(m)).toBe(true);
    expect(getBoard(s.materials[0]).kind).toBe("corrugated");
    for (const k of ["L", "W", "H"] as const) {
      expect(s.dims[k].min).toBeGreaterThan(0);
      expect(s.dims[k].min).toBeLessThan(s.dims[k].default);
      expect(s.dims[k].default).toBeLessThanOrEqual(s.dims[k].max);
    }
  });
});

describe("Arabic", () => {
  it("covers every name, blurb, panel name and dimension label of the batch", () => {
    const known = (k: string) => k in AR_CORRUGATED || k in geometryPhrases || /^Wall \d+$/.test(k);
    for (const s of CORRUGATED_STRUCTURES) {
      expect(AR_CORRUGATED[s.name], s.name).toBeTruthy();
      expect(AR_CORRUGATED[s.blurb], s.blurb).toBeTruthy();
      for (const k of ["L", "W", "H"] as const) expect(known(s.dims[k].label), s.dims[k].label).toBe(true);
      for (const p of build(s).panels) expect(known(p.name), `${s.id}: ${p.name}`).toBe(true);
    }
    for (const v of Object.values(AR_CORRUGATED)) expect(v).toMatch(/[\u0600-\u06FF]/);
  });
});

describe.each(CORRUGATED_STRUCTURES.map((s) => [s.id, s] as const))("%s geometry check", (_id, s) => {
  it("is a valid blank at min, default, max and odd sizes on every listed board", () => {
    const { L, W, H } = s.dims;
    const sizes: Size[] = [
      sizeAt(s, "min"),
      sizeAt(s, "default"),
      sizeAt(s, "max"),
      { L: L.max, W: W.min, H: H.min }, // very wide and flat
      { L: L.min, W: W.min, H: H.max }, // very tall
      { L: L.min, W: W.max, H: H.default }, // deeper than long
    ];
    for (const size of sizes) {
      for (const m of s.materials) {
        const d = build(s, size, m);
        expect(verifyDieline(d), `${s.id} ${JSON.stringify(size)} on ${m}`).toEqual([]);
        const f = foldedBounds(d, 1);
        for (const v of [...f.min, ...f.max]) expect(Number.isFinite(v)).toBe(true);
        // catalogue rule: every folded pack rests on the floor
        expect(Math.abs(f.min[2]), `${s.id} ${JSON.stringify(size)} on ${m} rests on z = 0`).toBeLessThanOrEqual(0.6);
      }
    }
  });
});

describe("slotted boxes fold to L × W × H", () => {
  it.each(["center-special-container", "fefco-0711", "fefco-0713", "shelf-ready-tear-tray"])("%s", (id) => {
    const s = get(id);
    for (const k of ["min", "default", "max"] as const) {
      const d = build(s, sizeAt(s, k));
      const { L, W, H } = d.dims;
      expectSize(extent(world(d)).size, [L, W, H], tolFor(d));
    }
  });

  it("cuts a real slot between neighbouring flaps (it would vanish from the outline if flaps butted)", () => {
    const d = build(get("center-special-container"));
    const s = slotWidth(d.board.caliper);
    const a = panel(d, "front-top").polygon;
    const b = panel(d, "side-a-top").polygon;
    expect(Math.min(...b.map((p) => p[0])) - Math.max(...a.map((p) => p[0]))).toBeCloseTo(s, 6);
    expect(d.outline).toHaveLength(1);
    // the outline dips into every slot: it has far more than the 4 corners of a plain rectangle
    expect(d.outline[0].length).toBeGreaterThan(30);
  });

  it("0204 flaps all meet in the centre", () => {
    const d = build(get("center-special-container"), { L: 400, W: 250, H: 200 });
    const top = extent(world(d, (id) => id.endsWith("-top")));
    expect(top.lo[2]).toBeGreaterThan(199);
    const front = extent(world(d, (id) => id === "front-top"));
    const sideA = extent(world(d, (id) => id === "side-a-top"));
    expect(front.size[1]).toBeCloseTo(125, 0); // W/2 across the width
    expect(sideA.size[0]).toBeCloseTo(200, 0); // L/2 across the length
  });

  it("crash-lock glue corners sit behind a 45° crease and land on the neighbouring flap", () => {
    for (const id of ["fefco-0711", "fefco-0713"]) {
      const d = build(get(id));
      const s = slotWidth(d.board.caliper);
      const { major, minor } = crashLockGeometry(d.dims.L, d.dims.W, s);
      expect(major).toBeLessThanOrEqual(minor);
      for (const [corner, wallFlap, sideFlap] of [["front-glue-corner", "front-bottom", "side-a-bottom"], ["back-glue-corner", "back-bottom", "side-b-bottom"]]) {
        const p = panel(d, corner);
        expect(p.parent).toBe(wallFlap);
        expect(p.foldDeg).toBe(180);
        const [[ax, ay], [bx, by]] = p.hinge!;
        // the crease bisects the 90° corner between the bottom crease (horizontal) and the slot edge (vertical)
        expect((Math.atan2(Math.abs(by - ay), Math.abs(bx - ax)) * 180) / Math.PI).toBeCloseTo(45, 6);
        // folded flat onto the bottom, the corner lies inside the box and on top of the next wall's flap
        const glue = extent(world(d, (pid) => pid === corner));
        const side = extent(world(d, (pid) => pid === sideFlap));
        expect(glue.size[2]).toBeLessThan(1);
        expect(Math.abs(glue.lo[2])).toBeLessThan(1);
        for (const i of [0, 1]) {
          expect(glue.lo[i]).toBeGreaterThan(side.lo[i] - s);
          expect(glue.hi[i]).toBeLessThan(side.hi[i] + s);
        }
      }
    }
  });

  it("0713 tuck lid covers the top and its tuck folds down inside the front", () => {
    const d = build(get("fefco-0713"));
    const { W, H } = d.dims;
    const lid = extent(world(d, (id) => id === "lid"));
    expect(lid.lo[2]).toBeCloseTo(H, 0);
    expect(lid.size[1]).toBeCloseTo(W, 0);
    const tuck = extent(world(d, (id) => id === "lid-tuck"));
    expect(tuck.hi[2]).toBeCloseTo(H, 0);
    expect(tuck.lo[2]).toBeLessThan(H - 10);
  });
});

describe("shelf-ready tear-off tray", () => {
  const d = build(get("shelf-ready-tear-tray"));
  const { L, W, H } = d.dims;
  const tl = tearTrayGeometry(H);

  it("tears round the whole hood in one closed line: front, sides, back and joint", () => {
    const tears = d.marks.filter((m) => m.kind === "tear");
    expect(tears).toHaveLength(5);
    expect(d.marks.every((m) => m.kind === "tear")).toBe(true);
    const front = panel(d, "front").marks![0].points;
    expect(front.map((p) => p[1])).toEqual([tl.front, tl.front]);
    expect(front[1][0] - front[0][0]).toBeCloseTo(L, 6);
    // the side tears climb from the front tear height to the back tear height and join the neighbouring lines
    const sideA = panel(d, "side-a").marks![0].points;
    const back = panel(d, "back").marks![0].points;
    const sideB = panel(d, "side-b").marks![0].points;
    const glue = panel(d, "glue").marks![0].points;
    expect(sideA[0]).toEqual(front[1]);
    expect(sideA[1]).toEqual(back[0]);
    expect(back[1]).toEqual(sideB[0]);
    expect(sideB[1][1]).toBe(tl.front);
    expect(glue[1]).toEqual(front[0]);
    expect(tl.back).toBeGreaterThanOrEqual(tl.front);
    expect(sideA[1][0] - sideA[0][0]).toBeCloseTo(W, 6);
  });

  it("leaves a display tray about a third of the height at the front", () => {
    expect(tl.front / H).toBeGreaterThan(0.3);
    expect(tl.front / H).toBeLessThan(0.4);
  });

  it("places the thumb hole just above the tear and ≥ 15 mm from every crease", () => {
    const f = panel(d, "front");
    expect(f.holes).toHaveLength(1);
    const hole = f.holes![0];
    const ys = hole.map((p) => p[1]);
    expect(Math.min(...ys) - tl.front).toBeCloseTo(tl.thumb.gap, 6);
    expect(holeMargin(f, hole)).toBeGreaterThanOrEqual(HOLE_MARGIN);
  });
});

describe("04 wraps and folders", () => {
  it("wrap-around case folds W × L × H with every end flap in an end plane", () => {
    const s = get("wrap-around-blank");
    for (const k of ["min", "default", "max"] as const) {
      const d = build(s, sizeAt(s, k));
      const { L, W, H } = d.dims;
      expectSize(extent(world(d)).size, [W, L, H], tolFor(d));
      for (const p of d.panels.filter((q) => q.id.includes("-end-"))) {
        const e = extent(world(d, (id) => id === p.id));
        expect(e.size[1]).toBeLessThan(1);
        expect(p.id.endsWith("-a") ? Math.abs(e.lo[1]) : Math.abs(e.lo[1] - L)).toBeLessThan(1);
      }
    }
  });

  it("five-panel folder: lid closes on top and the tuck drops inside the front", () => {
    const s = get("fefco-0409");
    const d = build(s);
    const { L, W, H } = d.dims;
    expect(d.panels.filter((p) => !p.id.includes("-end-"))).toHaveLength(5);
    expectSize(extent(world(d)).size, [W, L, H], tolFor(d));
    const lid = extent(world(d, (id) => id === "top"));
    expect(lid.size[2]).toBeLessThan(1);
    expect(lid.lo[2]).toBeCloseTo(H, 0);
    const front = extent(world(d, (id) => id === "front"));
    const tuck = extent(world(d, (id) => id === "tuck"));
    expect(tuck.lo[0]).toBeCloseTo(front.lo[0], 0);
    expect(tuck.lo[2]).toBeGreaterThan(0);
  });
});

describe("partition set", () => {
  const s = get("partition-set");
  const d = build(s);
  const { L, W, H } = d.dims;
  const t = d.board.caliper;
  const slotXs = (poly: Vec2[], axis: 0 | 1, at: number, other: 0 | 1) =>
    poly.filter((p) => Math.abs(p[other] - at) < 1e-6).map((p) => p[axis]).sort((a, b) => a - b);

  it("has 2 long and 3 short strips as separate pieces (12 cells)", () => {
    expect(PARTITION_CELLS).toEqual({ alongL: 4, alongW: 3 });
    expect(d.panels).toHaveLength(5);
    expect(d.roots).toHaveLength(5);
    expect(d.panels.every((p) => p.parent === null)).toBe(true);
    expect(d.outline).toHaveLength(5);
  });

  it("cuts slots one caliper wide and H/2 deep at equal cell spacing", () => {
    const long = panel(d, "long-1").polygon;
    // long strip (along x, y from 0 to H): slot bottoms at y = H/2, opening at the top
    const xs = slotXs(long, 0, H / 2, 1);
    expect(xs).toHaveLength(6);
    const slots = partitionSlots(L, 4, t);
    for (let i = 0; i < 3; i++) {
      expect(xs[2 * i + 1] - xs[2 * i]).toBeCloseTo(t, 6);
      expect((xs[2 * i] + xs[2 * i + 1]) / 2).toBeCloseTo(slots[i], 6);
    }
    // equal cells: board between slots minus one board thickness is the same everywhere, ends included
    const cells = [xs[0], xs[2] - xs[1], xs[4] - xs[3], L - xs[5]];
    for (const c of cells) expect(c).toBeCloseTo((L - 3 * t) / 4, 6);
    // short strip (along y, its height along x from x0): slots open at the bottom edge x0 and end at x0 + H/2
    const short = panel(d, "short-1").polygon;
    const x0 = Math.min(...short.map((p) => p[0]));
    const ys = slotXs(short, 1, x0 + H / 2, 0);
    expect(ys).toHaveLength(4);
    expect(ys[1] - ys[0]).toBeCloseTo(t, 6);
    expect((ys[0] + ys[1]) / 2).toBeCloseTo(partitionSlots(W, 3, t)[0], 6);
    expect(Math.max(...short.map((p) => p[1])) - Math.min(...short.map((p) => p[1]))).toBeCloseTo(W, 6);
  });

  it("stands the strips up inside L × W × H, crossing at the slot positions", () => {
    for (const [size, m] of [[sizeAt(s, "default"), s.materials[0]], [sizeAt(s, "min"), "bc-flute"], [sizeAt(s, "max"), "b-flute"]] as const) {
      const dd = build(s, size, m);
      const { L: l, W: w, H: h } = dd.dims;
      const tt = dd.board.caliper;
      const f = foldedBounds(dd, 1);
      [0, 0, 0].forEach((v, i) => expect(f.min[i]).toBeCloseTo(v, 6));
      [l, w, h].forEach((v, i) => expect(f.max[i]).toBeCloseTo(v, 6));
      const xs = partitionSlots(l, 4, tt);
      const ys = partitionSlots(w, 3, tt);
      const mats = foldMatrices(dd, 1);
      ys.forEach((y, k) => {
        const p = panel(dd, `long-${k + 1}`);
        const e = extent(world(dd, (id) => id === p.id));
        // upright in the plane y = slot position of the short strips' slots, full length and height
        expect(e.size[1]).toBeCloseTo(0, 6);
        expect(e.lo[1]).toBeCloseTo(y, 6);
        expectSize(e.size, [l, 0, h], 1e-6);
        // its slots open at the top, from H/2 up, centred on each short strip's plane
        const y0 = Math.min(...p.polygon.map((q) => q[1]));
        const bottoms = p.polygon.filter((q) => Math.abs(q[1] - y0 - h / 2) < 1e-6).map(([x, yy]) => transformPoint(mats.get(p.id)!, x, yy, 0));
        for (const q of bottoms) expect(q[2]).toBeCloseTo(h / 2, 6);
        const bx = bottoms.map((q) => q[0]).sort((a, b) => a - b);
        [0, 2, 4].forEach((j, i) => expect((bx[j] + bx[j + 1]) / 2).toBeCloseTo(xs[i], 6));
      });
      xs.forEach((x, i) => {
        const p = panel(dd, `short-${i + 1}`);
        const e = extent(world(dd, (id) => id === p.id));
        expect(e.size[0]).toBeCloseTo(0, 6);
        expect(e.lo[0]).toBeCloseTo(x, 6);
        expectSize(e.size, [0, w, h], 1e-6);
        // its slots open at the floor, up to H/2, centred on each long strip's plane
        const x0 = Math.min(...p.polygon.map((q) => q[0]));
        const tops = p.polygon.filter((q) => Math.abs(q[0] - x0 - h / 2) < 1e-6).map(([xx, y]) => transformPoint(mats.get(p.id)!, xx, y, 0));
        for (const q of tops) expect(q[2]).toBeCloseTo(h / 2, 6);
        const sorted = tops.map((q) => q[1]).sort((a, b) => a - b);
        [0, 2].forEach((j, k) => expect((sorted[j] + sorted[j + 1]) / 2).toBeCloseTo(ys[k], 6));
        expect(sorted[1] - sorted[0]).toBeCloseTo(tt, 6);
      });
    }
  });

  it("slot depths from opposite edges add up to the full height", () => {
    const long = panel(d, "long-1").polygon;
    const depthLong = H - Math.min(...long.filter((p) => p[1] < H - 1e-6 && p[1] > 1e-6).map((p) => p[1]));
    const short = panel(d, "short-1").polygon;
    const x0 = Math.min(...short.map((p) => p[0]));
    const depthShort = Math.max(...short.filter((p) => p[0] > x0 + 1e-6 && p[0] < x0 + H - 1e-6).map((p) => p[0])) - x0;
    expect(depthLong + depthShort).toBeCloseTo(H, 6);
  });
});

describe("pads", () => {
  it("flat pad is one panel with clipped corners", () => {
    const d = build(get("corrugated-pad"), { L: 400, W: 300, H: 10 });
    expect(d.panels).toHaveLength(1);
    expect(d.creases).toHaveLength(0);
    expect(d.stats.blankAreaMm2).toBeCloseTo(400 * 300 - 2 * 10 * 10, 3);
    expectSize(extent(world(d)).size, [400, 300, 0], 0.01);
  });

  it("scored pad folds into a U liner", () => {
    const d = build(get("scored-pad"));
    const { L, W, H } = d.dims;
    expect(d.creases).toHaveLength(2);
    expectSize(extent(world(d)).size, [L, W, H], tolFor(d));
  });
});

describe("produce tray", () => {
  const s = get("produce-tray");
  const d = build(s);
  const { L, W } = d.dims;

  it("folds to an open L × W × H tray", () => {
    for (const k of ["min", "default", "max"] as const) {
      const dd = build(s, sizeAt(s, k));
      expectSize(extent(world(dd)).size, [dd.dims.L, dd.dims.W, dd.dims.H], tolFor(dd));
    }
  });

  it("closes each corner post into a right triangle (leg a, face a√2, folds 90° + 135°)", () => {
    const a = postLeg(L, W);
    const m = foldMatrices(d, 1);
    for (const corner of ["front-left", "front-right", "back-left", "back-right"]) {
      const face = panel(d, `${corner}-face`);
      expect(face.foldDeg).toBe(135);
      const fx = face.polygon.map((p) => p[0]);
      const hx = face.hinge![0][0];
      const freeX = Math.abs(Math.min(...fx) - hx) < 1e-6 ? Math.max(...fx) : Math.min(...fx);
      const [wx, wy] = transformPoint(m.get(face.id)!, freeX, face.polygon[0][1], 0);
      // the free edge comes back to the side wall at distance a from the corner
      const cornerX = corner.endsWith("left") ? 0 : L;
      const wallY = corner.startsWith("front") ? 0 : W;
      expect(Math.abs(wy - wallY)).toBeLessThan(0.01);
      expect(Math.abs(Math.abs(wx - cornerX) - a)).toBeLessThan(0.01);
    }
  });

  it("keeps hand holes and vents ≥ 15 mm from creases, cuts and posts", () => {
    const a = postLeg(L, W);
    for (const id of ["left-end", "right-end"]) {
      const p = panel(d, id);
      expect(p.holes).toHaveLength(1);
      const hole = p.holes![0];
      expect(holeMargin(p, hole)).toBeGreaterThanOrEqual(HOLE_MARGIN - 1e-9);
      const ys = hole.map((v) => v[1]);
      expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(HAND_HOLE[0], 6);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(a + HOLE_MARGIN);
    }
    const base = panel(d, "base");
    expect(base.holes!.length).toBeGreaterThanOrEqual(4);
    for (const v of base.holes!) {
      expect(holeMargin(base, v)).toBeGreaterThanOrEqual(HOLE_MARGIN - 1e-9);
      const xs = v.map((p) => p[0]);
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(VENT_DIAMETER, 6);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(a + HOLE_MARGIN - 1e-9);
      expect(Math.max(...xs)).toBeLessThanOrEqual(L - a - HOLE_MARGIN + 1e-9);
    }
    for (const id of ["front", "back"]) {
      const p = panel(d, id);
      expect(p.holes!.length).toBeGreaterThanOrEqual(1);
      for (const v of p.holes!) expect(holeMargin(p, v)).toBeGreaterThanOrEqual(HOLE_MARGIN - 1e-9);
    }
  });
});

describe("octabin", () => {
  const s = get("octabin");

  it("folds to L × W × H with eight walls turning 45° and a glue joint", () => {
    for (const k of ["min", "default", "max"] as const) {
      const d = build(s, sizeAt(s, k));
      const { L, W, H } = d.dims;
      expectSize(extent(world(d)).size, [L, W, H], tolFor(d));
      const ring = d.panels.filter((p) => /^wall-[2-8]$/.test(p.id) || p.id === "glue");
      expect(ring).toHaveLength(8);
      expect(ring.reduce((t, p) => t + p.foldDeg, 0)).toBe(360);
    }
  });

  it("is a regular octagon when L = W", () => {
    const { widths } = octabinWalls(1100, 1100);
    for (const w of widths) expect(w).toBeCloseTo(1100 / (1 + Math.SQRT2), 6);
  });

  it("bottom flaps tile the octagon without overlapping (67.5° flap sides)", () => {
    for (const size of [{ L: 1100, W: 1100 }, { L: 1300, W: 800 }, { L: 600, W: 1400 }]) {
      const d = build(s, size);
      const { L, W } = d.dims;
      const m = foldMatrices(d, 1);
      const flaps = d.panels.filter((p) => p.id.startsWith("flap-"));
      expect(flaps).toHaveLength(8);
      const polys: Polygon[] = flaps.map((p) => {
        const ring = p.polygon.map(([x, y]) => {
          const [wx, wy, wz] = transformPoint(m.get(p.id)!, x, y, 0);
          expect(Math.abs(wz)).toBeLessThan(0.01);
          return [wx, wy] as [number, number];
        });
        return [[...ring, ring[0]]];
      });
      for (let i = 0; i < 8; i++) {
        for (let j = i + 1; j < 8; j++) {
          const ov = pc.intersection(polys[i], polys[j]).reduce((t, poly) => t + area(poly[0].slice(0, -1) as Vec2[]), 0);
          expect(ov, `flaps ${i + 1} and ${j + 1} at ${L} × ${W}`).toBeLessThan(1);
        }
      }
      const { c } = octabinWalls(L, W);
      const octagon = L * W - 2 * c * c;
      const covered = flaps.reduce((t, p) => t + area(p.polygon), 0);
      // the eight seams are a slot wide (20 mm on triple wall) and run from each corner to the centre
      const seams = 8 * slotWidth(d.board.caliper) * (Math.min(L, W) / 2 / Math.sin(67.5 * (Math.PI / 180)));
      expect(covered / (octagon - seams)).toBeGreaterThan(0.97);
      expect(covered / octagon).toBeLessThanOrEqual(1);
    }
  });
});

describe("end caps", () => {
  const s = get("end-cap");
  const d = build(s);
  const t = d.board.caliper;
  const A = capInside(d.dims.L, t);
  const B = capInside(d.dims.W, t);

  it("makes two identical caps as separate pieces", () => {
    expect(d.roots.map((r) => r.panelId)).toEqual(["a-base", "b-base"]);
    expect(d.outline.filter((r) => r.length > 4 && area(r) > A * B).length).toBe(2);
    expect(d.panels.filter((p) => p.id.startsWith("a-")).length).toBe(d.panels.filter((p) => p.id.startsWith("b-")).length);
  });

  it("each cap folds to the product end plus clearance, standing on its lock tabs at z = 0", () => {
    const tabD = Math.round((t + 2) * 2) / 2;
    for (const cap of ["a", "b"]) {
      const e = extent(world(d, (id) => id.startsWith(`${cap}-`)));
      expect(e.size[0]).toBeCloseTo(A, 0);
      expect(e.size[1]).toBeCloseTo(B, 0);
      expect(Math.abs(e.lo[2])).toBeLessThanOrEqual(0.6);
      expect(e.hi[2]).toBeCloseTo(d.dims.H + tabD, 0);
      // the base sits tabD up and the tabs reach down through its slots to the floor
      expect(extent(world(d, (id) => id === `${cap}-base`)).lo[2]).toBeCloseTo(tabD, 6);
      expect(A - d.dims.L).toBeGreaterThan(t);
    }
  });

  it("lines every lock tab up with a base slot one tab plus 2 mm wide", () => {
    const base = panel(d, "a-base");
    expect(base.holes).toHaveLength(4);
    const slotYs = base.holes!.map((h) => {
      const ys = h.map((p) => p[1]);
      return [(Math.min(...ys) + Math.max(...ys)) / 2, Math.max(...ys) - Math.min(...ys)];
    });
    const liner = panel(d, "a-left-liner");
    const xs = liner.polygon.map((p) => p[0]);
    const tip = Math.min(...xs);
    const tabYs = liner.polygon.filter((p) => Math.abs(p[0] - tip) < 1e-6).map((p) => p[1]).sort((a, b) => a - b);
    expect(tabYs).toHaveLength(4);
    for (const i of [0, 1]) {
      const [y0, y1] = [tabYs[2 * i], tabYs[2 * i + 1]];
      const match = slotYs.filter(([c]) => Math.abs(c - (y0 + y1) / 2) < 1e-6);
      expect(match).toHaveLength(2); // the left and right end slots
      for (const [, w] of match) expect(w).toBeCloseTo(y1 - y0 + 2, 6);
    }
  });
});
