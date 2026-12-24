import { describe, expect, it } from "vitest";
import { BOARDS, getBoard } from "../boards";
import { foldMatrices, transformPoint } from "../fold";
import { verifyDieline } from "../verify";
import type { Dieline, Panel, StructureDef, Vec2 } from "../types";
import {
  BOOK_SQUARE,
  DISC,
  EURO_SLOT,
  EURO_SLOT_TOP,
  LID_CLEARANCE,
  MAGNET_POCKET,
  POCKET_GLUE,
  POCKET_MARGIN,
  RIBBON,
  RIGID_STRUCTURES,
  SLEEVE_CLEARANCE,
  THUMB_NOTCH_R,
  TURN_IN,
  WINDOW_MARGIN,
  bookHingeGap,
} from "../styles/rigid";
import { AR_RIGID } from "../../i18n/ar-phrases-rigid";

const EXISTING = new Set(
  `reverse-tuck-end straight-tuck-end paper-sleeve belly-band mailer-box shipping-box auto-lock-bottom telescope-box drawer-box
counter-display shelf-tray cake-box pizza-box paper-bag fold-top-bag greeting-card postcard rigid-tray bottle-carrier gable-box
hanging-box document-folder full-tuck-end seal-end tuck-top-carton straight-tuck-mailer ecommerce-mailer document-mailer
one-piece-shipper donut-box takeaway-box burger-clamshell bakery-box cookie-box pastry-box wing-mailer hinged-lid-shipper
magnetic-book-box open-tray lipped-tray nesting-tray shelf-ready-tray header-display floor-display tent-card triangle-tray
pentagon-tray hexagon-tray heptagon-tray octagon-tray nonagon-tray decagon-tray dodecagon-tray round-tray pyramid-box tri-sleeve
square-sleeve pent-sleeve hex-sleeve hept-sleeve oct-sleeve nonagon-sleeve dec-sleeve cup-sleeve jar-sleeve bottle-band drum-band
slipcase tri-fold-card gate-fold-card concertina-card book-jacket swing-tag bookmark coaster envelope two-piece-mailer
two-piece-shipper two-piece-tray rigid-lid rigid-shoulder-box rigid-collar-box document-wallet presentation-folder ring-binder
cup-carrier basket-carrier sock-hanger earring-card neck-tag round-tag half-slotted-container full-overlap-container
edge-protector food-boat tea-sachet boutique-bag gift-bag flat-bag wine-bag`.split(/\s+/),
);
const CATEGORIES = "tuck sleeve mailer shipping tray display food bag card rigid carrier merchandise folder".split(" ");

const S = (id: string) => RIGID_STRUCTURES.find((s) => s.id === id)!;
const build = (s: StructureDef, k: "min" | "default" | "max" = "default", boardId = s.materials[0]) =>
  s.build({ L: s.dims.L[k], W: s.dims.W[k], H: s.dims.H[k], board: getBoard(boardId) });
const P = (d: Dieline, id: string) => d.panels.find((p) => p.id === id)!;

function box(pts: Vec2[]) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}
const pbox = (p: Panel) => box(p.polygon);

/** Folded 3D bounds of the panels whose id starts with one of the prefixes. */
function folded(d: Dieline, ...prefixes: string[]) {
  const m = foldMatrices(d, 1);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const p of d.panels) {
    if (!prefixes.some((x) => p.id.startsWith(x))) continue;
    for (const [x, y] of p.polygon) {
      const pt = transformPoint(m.get(p.id)!, x, y, p.lift);
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], pt[i]);
        hi[i] = Math.max(hi[i], pt[i]);
      }
    }
  }
  return { lo, hi, w: hi[0] - lo[0], d: hi[1] - lo[1], h: hi[2] - lo[2] };
}

describe("rigid batch metadata", () => {
  it("has five structures with new ids, unique codes and valid specs", () => {
    expect(RIGID_STRUCTURES.map((s) => s.id)).toEqual(["rigid-setup-box", "rigid-book-wrap", "matchbox-ribbon", "cd-wallet", "blister-card"]);
    expect(new Set(RIGID_STRUCTURES.map((s) => s.code)).size).toBe(5);
    const boards = new Set(BOARDS.map((b) => b.id));
    for (const s of RIGID_STRUCTURES) {
      expect(EXISTING.has(s.id)).toBe(false);
      expect(s.code).toMatch(/[A-Z]{2,}/);
      expect(s.code === "ECMA F80" || /^DM-RGD-\d\d$/.test(s.code)).toBe(true);
      expect(CATEGORIES).toContain(s.category);
      expect(s.blurb.length).toBeGreaterThan(20);
      expect(s.materials.length).toBeGreaterThanOrEqual(3);
      for (const m of s.materials) expect(boards.has(m)).toBe(true);
      for (const k of ["L", "W", "H"] as const) {
        expect(s.dims[k].min).toBeLessThan(s.dims[k].default);
        expect(s.dims[k].default).toBeLessThanOrEqual(s.dims[k].max);
      }
    }
  });

  it("has Arabic for every name, blurb, panel name and dimension label", () => {
    for (const s of RIGID_STRUCTURES) {
      const d = build(s);
      for (const text of [s.name, s.blurb, s.dims.L.label, s.dims.W.label, s.dims.H.label, ...d.panels.map((p) => p.name)]) {
        expect(AR_RIGID[text], text).toBeTruthy();
      }
    }
  });
});

describe.each(RIGID_STRUCTURES.map((s) => [s.id, s] as const))("%s geometry check", (_id, s) => {
  const { L, W, H } = s.dims;
  const sizes: [number, number, number][] = [
    [L.min, W.min, H.min],
    [L.default, W.default, H.default],
    [L.max, W.max, H.max],
    [L.max, W.min, H.min], // very wide
    [L.min, W.min, H.max], // very tall
    [L.min, W.max, H.default],
  ];
  it.each(s.materials)("is valid at min, default, max and odd sizes on %s", (boardId) => {
    for (const [l, w, h] of sizes) {
      const d = s.build({ L: l, W: w, H: h, board: getBoard(boardId) });
      expect(verifyDieline(d), `${l}×${w}×${h}`).toEqual([]);
    }
  });
});

describe("rigid-setup-box", () => {
  const s = S("rigid-setup-box");
  it.each([
    ["rigid-2000", 200, 150, 60],
    ["rigid-1200", 40, 40, 20],
    ["rigid-1500", 500, 400, 200],
  ] as const)("on %s %s×%s×%s: core = inside + board, lid = base outside + 1.5, 15 mm turn-ins", (boardId, L, W, H) => {
    const t = getBoard(boardId).caliper;
    const d = s.build({ L, W, H, board: getBoard(boardId) });
    const Lo = L + 2 * t;
    const Wo = W + 2 * t;
    const Do = H + t;
    // base core outside
    expect(pbox(P(d, "base-bottom")).w).toBeCloseTo(Lo, 6);
    expect(pbox(P(d, "base-bottom")).h).toBeCloseTo(Wo, 6);
    expect(pbox(P(d, "base-front")).h).toBeCloseTo(Do, 6);
    // lid inside (outside − 2 boards) = base outside + 1.5 mm
    expect(pbox(P(d, "lid-top")).w - 2 * t - Lo).toBeCloseTo(LID_CLEARANCE, 6);
    expect(pbox(P(d, "lid-top")).h - 2 * t - Wo).toBeCloseTo(LID_CLEARANCE, 6);
    // wrap = outL + 2·outD + 2·turn-in, so wrap − core cross = 2 × 15 mm both ways
    for (const [w, c] of [["base-wrap", "base-"], ["lid-wrap", "lid-"]]) {
      const wrapBox = pbox(P(d, w));
      const cross = box(d.panels.filter((p) => p.id.startsWith(c) && !p.id.endsWith("wrap")).flatMap((p) => p.polygon));
      expect(wrapBox.w - cross.w).toBeCloseTo(2 * TURN_IN, 6);
      expect(wrapBox.h - cross.h).toBeCloseTo(2 * TURN_IN, 6);
    }
    expect(pbox(P(d, "base-wrap")).w).toBeCloseTo(Lo + 2 * Do + 2 * TURN_IN, 6);
    expect(pbox(P(d, "base-wrap")).h).toBeCloseTo(Wo + 2 * Do + 2 * TURN_IN, 6);
  });

  it("folds the cores to a closed box with the lid one clearance + board over the base on each side", () => {
    const d = build(s);
    const t = d.board.caliper;
    const { L, W, H } = d.dims;
    const base = folded(d, "base-bottom", "base-front", "base-back", "base-left", "base-right");
    expect(base.w).toBeCloseTo(L + 2 * t, 6);
    expect(base.d).toBeCloseTo(W + 2 * t, 6);
    expect(base.h).toBeCloseTo(H + t, 6);
    const lid = folded(d, "lid-top", "lid-front", "lid-back", "lid-left", "lid-right");
    expect(lid.w).toBeCloseTo(L + 2 * t + LID_CLEARANCE + 2 * t, 6);
    expect(base.lo[0] - lid.lo[0]).toBeCloseTo(LID_CLEARANCE / 2 + t, 6);
    expect(lid.hi[1] - base.hi[1]).toBeCloseTo(LID_CLEARANCE / 2 + t, 6);
    // lid top rests one board above the base rim; its walls stop above the floor
    expect(lid.hi[2]).toBeCloseTo(H + t + t, 6);
    expect(lid.lo[2]).toBeGreaterThan(0);
    const pack = folded(d, "base-bottom", "base-front", "base-back", "base-left", "base-right", "lid-top", "lid-front", "lid-back", "lid-left", "lid-right");
    const tol = 2 * t + 1.5;
    expect(Math.abs(pack.w - (L + 4 * t + LID_CLEARANCE + 2 * t))).toBeLessThan(tol);
    expect(Math.abs(pack.h - (H + 2 * t))).toBeLessThan(tol);
  });

  it("makes the core folds V-grooves and leaves the paper wraps flat", () => {
    const d = build(s);
    expect(d.creases).toHaveLength(0);
    expect(d.marks.filter((m) => m.kind === "partial-cut")).toHaveLength(8);
    for (const id of ["base-wrap", "lid-wrap"]) {
      expect(P(d, id).parent).toBeNull();
      expect(d.roots.some((r) => r.panelId === id && !r.target && !r.flip)).toBe(true);
    }
    expect(d.roots).toHaveLength(4);
  });
});

describe("rigid-book-wrap", () => {
  const s = S("rigid-book-wrap");
  it.each(["rigid-2000", "rigid-1200"])("sizes the case wrap from the boards and hinge gaps on %s", (boardId) => {
    const d = build(s, "default", boardId);
    const t = d.board.caliper;
    const { L, W, H } = d.dims;
    const g = bookHingeGap(t);
    const back = pbox(P(d, "back-board"));
    const spine = pbox(P(d, "spine-board"));
    const front = pbox(P(d, "front-board"));
    expect(back.w).toBeCloseTo(L + 2 * t + BOOK_SQUARE, 6);
    expect(back.h).toBeCloseTo(W + 2 * t + 2 * BOOK_SQUARE, 6);
    expect(spine.w).toBeCloseTo(H + t + 2 * t, 6);
    expect(spine.minX - back.maxX).toBeCloseTo(g, 6);
    expect(front.minX - spine.maxX).toBeCloseTo(g, 6);
    expect(g).toBe(t === 2 ? 5 : 3.5);
    const wrapBox = pbox(P(d, "case-wrap"));
    expect(wrapBox.w - (front.maxX - back.minX)).toBeCloseTo(2 * TURN_IN, 6);
    expect(wrapBox.h - back.h).toBeCloseTo(2 * TURN_IN, 6);
    // 45° corner cut leaves 1.5 × board beyond the board corner
    const s0 = P(d, "case-wrap").polygon[0][0] - wrapBox.minX;
    expect((2 * TURN_IN - s0) / Math.SQRT2).toBeCloseTo(1.5 * t, 6);
  });

  it("cuts matching magnet pockets in the front board and the wall it closes on", () => {
    const d = build(s);
    const front = P(d, "front-board");
    const wall = P(d, "tray-left");
    expect(front.holes).toHaveLength(1);
    expect(wall.holes).toHaveLength(1);
    const fb = pbox(front);
    const fh = box(front.holes![0]);
    const wb = pbox(wall);
    const wh = box(wall.holes![0]);
    for (const h of [fh, wh]) {
      expect(h.h).toBeCloseTo(MAGNET_POCKET[0], 6);
      expect(h.w).toBeCloseTo(MAGNET_POCKET[1], 6);
    }
    // same place along the closing edge
    expect((fh.minY + fh.maxY) / 2 - (fb.minY + fb.maxY) / 2).toBeCloseTo(0, 6);
    expect((wh.minY + wh.maxY) / 2 - (wb.minY + wb.maxY) / 2).toBeCloseTo(0, 6);
    // the cover pocket sits at its free edge, the wall pocket under the wall's top edge, groove kept clear
    expect(fb.maxX - fh.maxX).toBeCloseTo(POCKET_MARGIN, 6);
    expect(wh.minX - wb.minX).toBeCloseTo(POCKET_MARGIN, 6);
    expect(wb.maxX - wh.maxX).toBeGreaterThanOrEqual(POCKET_MARGIN);
    expect(P(d, "spine-board").holes).toBeUndefined();
  });

  it("folds the tray core to its outside size", () => {
    const d = build(s);
    const t = d.board.caliper;
    const tray = folded(d, "tray-bottom", "tray-front", "tray-back", "tray-left", "tray-right");
    expect(tray.w).toBeCloseTo(d.dims.L + 2 * t, 6);
    expect(tray.d).toBeCloseTo(d.dims.W + 2 * t, 6);
    expect(tray.h).toBeCloseTo(d.dims.H + t, 6);
  });
});

describe("matchbox-ribbon", () => {
  const s = S("matchbox-ribbon");
  it.each(["sbs-350", "kraft-350", "c1s-350"])("drawer slides in the sleeve with 0.8–1.6 mm clearance on %s", (boardId) => {
    for (const k of ["min", "default", "max"] as const) {
      const d = build(s, k, boardId);
      const t = d.board.caliper;
      const { L, W, H } = d.dims;
      const sleeve = folded(d, "sleeve-");
      const drawer = folded(d, "drawer-");
      // sleeve panels are inside + board: inside = drawer outside + clearance
      const inW = sleeve.d - t;
      const inH = sleeve.h - t;
      for (const [inside, outside] of [[inW, W + 2 * t], [inH, H + t]]) {
        expect(inside - outside).toBeGreaterThanOrEqual(0.8 - 1e-6);
        expect(inside - outside).toBeLessThanOrEqual(1.6);
      }
      expect(SLEEVE_CLEARANCE).toBeGreaterThanOrEqual(0.8);
      expect(Math.abs(sleeve.w - (L + 2 * t))).toBeLessThan(2 * t + 1.5);
      // the drawer sits inside the sleeve's cross-section
      expect(drawer.lo[1]).toBeGreaterThan(sleeve.lo[1]);
      expect(drawer.hi[1]).toBeLessThan(sleeve.hi[1]);
      expect(drawer.hi[2]).toBeLessThan(sleeve.hi[2]);
      expect(Math.abs(drawer.w - (L + t))).toBeLessThan(2 * t + 1.5);
      expect(Math.abs(drawer.h - (H + t))).toBeLessThan(2 * t + 1.5);
    }
  });

  it("cuts a ribbon slot in the pull end, clear of its creases", () => {
    for (const k of ["min", "default", "max"] as const) {
      const d = build(s, k);
      const pull = P(d, "drawer-pull");
      expect(pull.holes).toHaveLength(1);
      const slot = box(pull.holes![0]);
      const wall = pbox(pull);
      expect(slot.h).toBeCloseTo(RIBBON + 2, 6);
      expect(slot.w).toBeCloseTo(3, 6);
      expect(slot.minX - wall.minX).toBeGreaterThanOrEqual(3); // bottom crease
      expect(wall.maxX - slot.maxX).toBeGreaterThanOrEqual(3); // top edge
      expect(slot.minY - wall.minY).toBeGreaterThanOrEqual(3); // corner-flap creases
      expect(wall.maxY - slot.maxY).toBeGreaterThanOrEqual(3);
      expect(P(d, "drawer-end").holes).toBeUndefined();
    }
  });

  it("has four corner flaps that do not meet along the side walls", () => {
    const d = build(s, "min");
    const flaps = d.panels.filter((p) => p.id.endsWith("-flap"));
    expect(flaps).toHaveLength(4);
    const Ld = pbox(P(d, "drawer-bottom")).w;
    for (const f of flaps) expect(pbox(f).h).toBeLessThan(Ld / 2);
  });
});

describe("cd-wallet", () => {
  const s = S("cd-wallet");
  it("closes to panel × panel × spine", () => {
    for (const k of ["min", "default", "max"] as const) {
      const d = build(s, k);
      const { L, W, H } = d.dims;
      const b = folded(d, "");
      expect(b.w).toBeCloseTo(L, 3);
      expect(b.d).toBeCloseTo(W, 3);
      expect(b.h).toBeCloseTo(H, 3);
    }
    const d = build(s);
    expect(pbox(P(d, "front-cover")).w).toBe(125);
    expect(pbox(P(d, "front-cover")).h).toBe(125);
  });

  it("has a pocket that takes a 120 mm disc and opens with a thumb notch", () => {
    for (const k of ["min", "default"] as const) {
      const d = build(s, k);
      const pocket = P(d, "disc-pocket");
      const pb = pbox(pocket);
      // thumb notch: its apex on the pocket's centre line sits 15 mm in from the free edge
      const apex = Math.min(...pocket.polygon.filter(([, y]) => Math.abs(y - d.dims.W / 2) < 1e-6).map(([x]) => x));
      expect(pb.maxX - apex).toBeCloseTo(THUMB_NOTCH_R, 6);
      expect(pb.w).toBeGreaterThanOrEqual(DISC + 1);
      expect(pb.h - 2 * POCKET_GLUE).toBeGreaterThanOrEqual(DISC + 1);
      expect(pocket.foldDeg).toBe(180);
    }
  });
});

describe("blister-card", () => {
  const s = S("blister-card");
  it.each([
    [100, 160, 70],
    [50, 80, 10],
    [250, 350, 250],
    [60, 90, 250], // opening clamped on a short card
  ] as const)("%s×%s card, %s opening: 32 × 10 euro slot with 12 mm above, opening 15 mm clear", (L, W, H) => {
    const d = s.build({ L, W, H, board: getBoard("sbs-350") });
    expect(verifyDieline(d)).toEqual([]);
    const card = P(d, "card");
    expect(card.holes).toHaveLength(2);
    const slot = box(card.holes![0]);
    const open = box(card.holes![1]);
    expect(slot.w).toBeCloseTo(EURO_SLOT[0], 6);
    expect(slot.h).toBeCloseTo(EURO_SLOT[1], 6);
    expect(W - slot.maxY).toBeGreaterThanOrEqual(EURO_SLOT_TOP);
    expect((slot.minX + slot.maxX) / 2).toBeCloseTo(L / 2, 6);
    expect(open.minX).toBeGreaterThanOrEqual(WINDOW_MARGIN);
    expect(L - open.maxX).toBeGreaterThanOrEqual(WINDOW_MARGIN);
    expect(open.minY).toBeGreaterThanOrEqual(WINDOW_MARGIN - 1e-9);
    expect(slot.minY - open.maxY).toBeGreaterThanOrEqual(WINDOW_MARGIN - 1e-9);
    expect(open.h).toBeLessThanOrEqual(H);
    // header (top edge to opening) inside the 35–48 mm range
    expect(W - open.maxY).toBeGreaterThanOrEqual(35);
    expect(W - open.maxY).toBeLessThanOrEqual(48);
    expect(folded(d, "card").h).toBe(0);
  });
});
