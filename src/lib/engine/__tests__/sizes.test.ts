import { describe, expect, it } from "vitest";
import { getBoard } from "../boards";
import { convertDims } from "../dieline";
import { insideFromConvention, sizesApply, structureSizes } from "../sizes";
import { getStructure } from "../structures";
import type { Dims, StructureDef } from "../types";

const S = (id: string): StructureDef => {
  const s = getStructure(id);
  if (!s) throw new Error(`no structure ${id}`);
  return s;
};
const defaults = (s: StructureDef): Dims => ({ L: s.dims.L.default, W: s.dims.W.default, H: s.dims.H.default });
const diff = (a: Dims, b: Dims) => [a.L - b.L, a.W - b.W, a.H - b.H];

describe("structureSizes", () => {
  it("matches the simple one-caliper rule on a reverse tuck end", () => {
    const rte = S("reverse-tuck-end");
    for (const boardId of ["sbs-350", "fbb-400", "e-flute-white"]) {
      const board = getBoard(boardId);
      const inside = { L: 90, W: 60, H: 150 };
      const got = structureSizes(rte, inside, board);
      const simple = convertDims("inside", inside, board.caliper);
      for (const conv of ["inside", "mfg", "outside"] as const) {
        for (const v of diff(got[conv], simple[conv])) expect(Math.abs(v)).toBeLessThan(0.1);
      }
    }
  });

  it("gives a corrugated mailer one caliper per wall: +1.6 / +3.2 mm on E-flute", () => {
    const got = structureSizes(S("mailer-box"), { L: 200, W: 140, H: 80 }, getBoard("e-flute-white"));
    diff(got.mfg, got.inside).forEach((v) => expect(v).toBeCloseTo(1.6, 6));
    diff(got.outside, got.inside).forEach((v) => expect(v).toBeCloseTo(3.2, 6));
  });

  it("adds the extra allowance where layers stack: RSC flaps and a lid skirt over the walls", () => {
    const board = getBoard("c-flute");
    const t = board.caliper;
    // RSC: inner and outer flaps stack on the depth, so score-to-score depth = inside + 2t (Atlantic Packaging table).
    const rsc = structureSizes(S("shipping-box"), { L: 300, W: 200, H: 150 }, board);
    expect(diff(rsc.mfg, rsc.inside)).toEqual([t, t, 2 * t].map((v) => expect.closeTo(v, 6)));
    expect(diff(rsc.outside, rsc.inside)).toEqual([2 * t, 2 * t, 4 * t].map((v) => expect.closeTo(v, 6)));
    // Cake box: the lid's skirts close over the end walls, two layers on the length.
    const e = getBoard("e-flute-white");
    const cake = structureSizes(S("cake-box"), { L: 250, W: 200, H: 120 }, e);
    expect(cake.outside.L - cake.inside.L).toBeCloseTo(4 * e.caliper, 6);
    expect(cake.outside.L - cake.inside.L).toBeGreaterThan(cake.outside.H - cake.inside.H);
  });

  it("adds nothing at an open end: an open food boat's height gains one layer, not two", () => {
    const e = getBoard("e-flute-white");
    const got = structureSizes(S("food-boat"), { L: 180, W: 110, H: 70 }, e);
    expect(got.outside.L - got.inside.L).toBeCloseTo(2 * e.caliper, 6);
    expect(got.outside.H - got.inside.H).toBeCloseTo(e.caliper, 6);
    const board = getBoard("sbs-350");
    const sleeve = structureSizes(S("paper-sleeve"), { L: 120, W: 80, H: 30 }, board);
    expect(sleeve.outside.L).toBeCloseTo(120, 6); // the sleeve is open at both ends of its length
  });

  it("round-trips: inside from the outside (and manufacturer's) size gives back the inside", () => {
    const cases: [string, string][] = [
      ["reverse-tuck-end", "sbs-350"],
      ["mailer-box", "e-flute-white"],
      ["shipping-box", "c-flute"],
      ["cake-box", "e-flute-white"],
      ["open-tray", "sbs-350"],
      ["playing-card-box", "sbs-300"],
      ["auto-lock-bottom", "sbs-350"],
      ["wine-bag", "e-flute-kraft"],
    ];
    for (const [id, boardId] of cases) {
      const s = S(id);
      const board = getBoard(boardId);
      const x = defaults(s);
      const sizes = structureSizes(s, x, board);
      for (const conv of ["mfg", "outside"] as const) {
        const back = insideFromConvention(s, conv, sizes[conv], board);
        for (const v of diff(back, x)) expect(Math.abs(v)).toBeLessThan(0.2);
      }
    }
  });

  it("reports sizesApply false where L / W / H are not a box's length, width and height", () => {
    for (const id of ["can-sleeve", "round-tray", "pillow-box", "postcard", "hexagon-carton", "telescope-box", "paper-cup", "envelope", "popcorn-box"]) {
      const s = S(id);
      expect(sizesApply(s), id).toBe(false);
      const x = defaults(s);
      const board = getBoard(s.materials[0]);
      expect(structureSizes(s, x, board).outside).toEqual(x);
      expect(insideFromConvention(s, "outside", x, board)).toEqual(x);
    }
    for (const id of ["reverse-tuck-end", "mailer-box", "shipping-box", "open-tray"]) expect(sizesApply(S(id)), id).toBe(true);
  });

  it("clamps the solved inside size to the structure's range", () => {
    const s = S("reverse-tuck-end");
    const got = insideFromConvention(s, "outside", { L: 5, W: 5, H: 9999 }, getBoard("sbs-350"));
    expect(got.L).toBe(s.dims.L.min);
    expect(got.H).toBe(s.dims.H.max);
  });
});
