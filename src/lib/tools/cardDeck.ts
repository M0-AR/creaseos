// "Size from a card deck": the inside size of a tuck carton or a two-piece box that holds a deck of cards.
//
// Card sizes: poker 2.5 × 3.5 in (63.5 × 88.9 mm), bridge 2.25 × 3.5 in (57.2 × 88.9 mm), tarot 70 × 120 mm,
// mini 1.75 × 2.5 in (44 × 63.5 mm) (printninja.com/card-dimensions, makeplayingcards.com/printed-card-types.aspx).
// Sleeves: a standard deck sleeve is 66 × 91 mm for a 63.5 × 88.9 mm card, a penny sleeve 2-5/8 × 3-5/8 in
// (thecardshopfinder.com/guides/card-supplies/sleeve-sizes-explained); the same +2.5 / +2.1 mm is used for other decks.
// Thickness: about 0.30 mm a card (a 54-card poker deck stacks about 16 mm; rule of thumb, stocks vary) and about
// 0.38 mm sleeved (two films of about 40–50 µm, same guide). A measured stack height overrides the count.
import { foldedBounds } from "../engine/fold";
import { sizesApply } from "../engine/sizes";
import type { Board, Dims, StructureDef } from "../engine/types";

export type DeckId = "poker" | "bridge" | "tarot" | "mini" | "custom";

export const DECKS: { id: DeckId; name: string; w: number; h: number }[] = [
  { id: "poker", name: "Poker 63.5 × 88.9 mm", w: 63.5, h: 88.9 },
  { id: "bridge", name: "Bridge 57.2 × 88.9 mm", w: 57.2, h: 88.9 },
  { id: "tarot", name: "Tarot 70 × 120 mm", w: 70, h: 120 },
  { id: "mini", name: "Mini 44 × 63.5 mm", w: 44, h: 63.5 },
  { id: "custom", name: "Custom", w: 63.5, h: 88.9 },
];

export const CARD_MM = 0.3;
export const SLEEVED_CARD_MM = 0.38;
/** A deck sleeve over a poker card: 66 × 91 mm. */
export const SLEEVE_EXTRA = { w: 66 - 63.5, h: 91 - 88.9 };
/** Default room around the deck on each size, total (rule of thumb). */
export const DEFAULT_CLEARANCE_MM = 1;

export interface DeckInput {
  deck: DeckId;
  /** Card size for a custom deck, mm. */
  customW?: number;
  customH?: number;
  sleeved: boolean;
  count: number;
  /** Measured stack height in mm; when above zero it replaces count × thickness. */
  stackMm?: number;
  clearance: number;
}

/** The space the deck needs, clearance included: card face width and height, and the stack. */
export interface DeckSpace {
  width: number;
  height: number;
  stack: number;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export function deckSpace(input: DeckInput): DeckSpace | null {
  const deck = DECKS.find((d) => d.id === input.deck) ?? DECKS[0];
  const w = deck.id === "custom" ? (input.customW ?? NaN) : deck.w;
  const h = deck.id === "custom" ? (input.customH ?? NaN) : deck.h;
  const stack =
    input.stackMm && input.stackMm > 0 ? input.stackMm : Math.max(0, Math.round(input.count)) * (input.sleeved ? SLEEVED_CARD_MM : CARD_MM);
  const clearance = Math.max(0, Number.isFinite(input.clearance) ? input.clearance : 0);
  if (!(w > 0 && h > 0 && stack > 0)) return null;
  const sw = input.sleeved ? SLEEVE_EXTRA.w : 0;
  const sh = input.sleeved ? SLEEVE_EXTRA.h : 0;
  return { width: r1(w + sw + clearance), height: r1(h + sh + clearance), stack: r1(stack + clearance) };
}

/** Separate base and lid sets: the deck lies flat in the base and the lid closes over it. */
const TWO_PIECE = new Set([
  "telescope-box",
  "two-piece-mailer",
  "two-piece-shipper",
  "two-piece-tray",
  "rigid-lid",
  "rigid-shoulder-box",
  "rigid-collar-box",
]);

/**
 * How the deck sits: standing in a tuck carton (card width × stack × card height, the tuck opens over the card tops)
 * or flat in a two-piece box (card height × card width × stack). Null for other structures.
 */
export function deckFit(structure: StructureDef): "standing" | "flat" | null {
  if (TWO_PIECE.has(structure.id)) return "flat";
  if (structure.category === "tuck" && sizesApply(structure)) return "standing";
  return null;
}

const clampSpec = (structure: StructureDef, key: "L" | "W" | "H", v: number) =>
  Math.min(structure.dims[key].max, Math.max(structure.dims[key].min, v));

/** Height (engine z) of the closed pack. */
function packHeight(structure: StructureDef, dims: Dims, board: Board): number {
  const b = foldedBounds(structure.build({ ...dims, board }), 1);
  return b.max[2] - b.min[2];
}

/**
 * The structure's L / W / H for the deck, clamped to its size range. In a two-piece set the H field is the base and
 * lid depth together, so it is solved until the closed pack stands as tall as the stack.
 */
export function deckDims(structure: StructureDef, space: DeckSpace, board: Board): { dims: Dims; clamped: boolean } | null {
  const fit = deckFit(structure);
  if (!fit) return null;
  const want: Dims =
    fit === "standing" ? { L: space.width, W: space.stack, H: space.height } : { L: space.height, W: space.width, H: space.stack };
  const dims: Dims = { L: clampSpec(structure, "L", want.L), W: clampSpec(structure, "W", want.W), H: clampSpec(structure, "H", want.H) };
  if (fit === "flat") {
    let h = dims.H;
    for (let i = 0; i < 8; i++) {
      const z = packHeight(structure, { ...dims, H: h }, board);
      const z2 = packHeight(structure, { ...dims, H: h + 2 }, board);
      const slope = (z2 - z) / 2;
      if (Math.abs(want.H - z) < 0.05 || slope <= 0.05) break;
      h = clampSpec(structure, "H", h + (want.H - z) / slope);
    }
    dims.H = r1(h);
  }
  const clamped =
    dims.L !== want.L || dims.W !== want.W || (fit === "standing" ? dims.H !== want.H : Math.abs(packHeight(structure, dims, board) - want.H) > 0.5);
  return { dims, clamped };
}
