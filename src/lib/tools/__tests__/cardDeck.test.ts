import { describe, expect, it } from "vitest";
import { getBoard } from "../../engine/boards";
import { foldedBounds } from "../../engine/fold";
import { getStructure } from "../../engine/structures";
import type { StructureDef } from "../../engine/types";
import { CARD_MM, DECKS, SLEEVED_CARD_MM, deckDims, deckFit, deckSpace } from "../cardDeck";

const S = (id: string): StructureDef => getStructure(id)!;

describe("deckSpace", () => {
  it("adds clearance to the card size and count × thickness", () => {
    const s = deckSpace({ deck: "poker", sleeved: false, count: 54, clearance: 1 })!;
    expect(s).toEqual({ width: 64.5, height: 89.9, stack: Math.round((54 * CARD_MM + 1) * 10) / 10 });
  });

  it("uses the deck sleeve size and the sleeved thickness", () => {
    const s = deckSpace({ deck: "poker", sleeved: true, count: 100, clearance: 0 })!;
    expect(s.width).toBe(66);
    expect(s.height).toBe(91);
    expect(s.stack).toBeCloseTo(100 * SLEEVED_CARD_MM, 6);
  });

  it("prefers a measured stack height and supports custom cards", () => {
    const s = deckSpace({ deck: "custom", customW: 80, customH: 120, sleeved: false, count: 54, stackMm: 30, clearance: 2 })!;
    expect(s).toEqual({ width: 82, height: 122, stack: 32 });
    expect(deckSpace({ deck: "custom", sleeved: false, count: 54, clearance: 1 })).toBeNull();
    expect(deckSpace({ deck: "tarot", sleeved: false, count: 0, clearance: 1 })).toBeNull();
  });

  it("lists the four standard decks with their sizes", () => {
    expect(DECKS.map((d) => [d.id, d.w, d.h])).toEqual([
      ["poker", 63.5, 88.9],
      ["bridge", 57.2, 88.9],
      ["tarot", 70, 120],
      ["mini", 44, 63.5],
      ["custom", 63.5, 88.9],
    ]);
  });
});

describe("deckDims", () => {
  const space = { width: 64.5, height: 89.9, stack: 17.2 };

  it("stands the deck in a tuck carton", () => {
    expect(deckFit(S("reverse-tuck-end"))).toBe("standing");
    const got = deckDims(S("playing-card-box"), space, getBoard("sbs-300"))!;
    expect(got).toEqual({ dims: { L: 64.5, W: 17.2, H: 89.9 }, clamped: false });
  });

  it("lays the deck flat in a two-piece box and solves the split height", () => {
    const s = S("telescope-box");
    const board = getBoard("sbs-350");
    expect(deckFit(s)).toBe("flat");
    const got = deckDims(s, { ...space, stack: 40 }, board)!;
    expect(got.dims.L).toBe(89.9);
    expect(got.dims.W).toBe(64.5);
    const b = foldedBounds(s.build({ ...got.dims, board }), 1);
    expect(b.max[2] - b.min[2]).toBeGreaterThan(39.5);
    expect(b.max[2] - b.min[2]).toBeLessThan(41);
  });

  it("clamps to the size range and says so; other structures get nothing", () => {
    const got = deckDims(S("reverse-tuck-end"), { width: 64.5, height: 89.9, stack: 5 }, getBoard("sbs-350"))!;
    expect(got.dims.W).toBe(S("reverse-tuck-end").dims.W.min);
    expect(got.clamped).toBe(true);
    expect(deckFit(S("can-sleeve"))).toBeNull();
    expect(deckDims(S("mailer-box"), space, getBoard("e-flute-white"))).toBeNull();
  });
});
