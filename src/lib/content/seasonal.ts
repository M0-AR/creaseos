/**
 * Seasonal bundles for /seasonal: for each season, the packs people make, a few CreaseOS structures with one size
 * preset each, and a sample brand that fits. Structure, preset and brand ids must exist (see the pages test).
 * Every English string has Arabic in src/lib/i18n/ar-phrases-pages.ts.
 */

export interface SeasonalPick {
  /** Structure id. */
  id: string;
  /** Size preset id of that structure (getPresets). */
  preset: string;
  /** What the pack is for in this season. */
  use: string;
}

export interface SeasonalBundle {
  id: string;
  name: string;
  summary: string;
  /** Sample brand id (BRANDS). */
  brand: string;
  picks: SeasonalPick[];
}

export const SEASONAL_UI = {
  navLabel: "Seasonal bundles",
  kicker: "Seasonal",
  heading: "Seasonal packaging bundles",
  intro:
    "Eight seasons, each with the packs people make for it. Every pick opens at a ready size, in the generator or in the mockup tool dressed in the season's sample brand. The photos are the plain product shots.",
  sampleBrand: "Sample brand",
  mockup: "Mockup",
  generator: "Generator",
  onThisPage: "On this page",
  note: "Sizes are starting points. Measure your own product before you print.",
  showcaseCta: "See launch showcases",
} as const;

export const SEASONAL: SeasonalBundle[] = [
  {
    id: "ramadan-eid",
    name: "Ramadan and Eid",
    summary: "Dates, sweets and coffee for iftar tables and Eid visits. Gift sets in rich colours, often in rigid boxes.",
    brand: "dalla-nakhla",
    picks: [
      { id: "rigid-tray", preset: "chocolates-16", use: "Dates laid out in rows" },
      { id: "hexagon-tray", preset: "cookies-7", use: "Ma'amoul for Eid visits" },
      { id: "two-piece-tray", preset: "tea-gift-set", use: "Coffee and cardamom gift set" },
      { id: "jar-labels", preset: "honey-jar-250-g", use: "Honey or date syrup jars" },
      { id: "paper-bag", preset: "gift-small", use: "A bag to carry the gift" },
    ],
  },
  {
    id: "christmas",
    name: "Christmas",
    summary: "Biscuits, cakes and small gifts to share. Boxes that look good under a tree and survive the post.",
    brand: "hearthwell",
    picks: [
      { id: "cookie-box", preset: "cookies-12", use: "Biscuit box for gifting" },
      { id: "cake-box", preset: "cake-8-in", use: "Christmas cake" },
      { id: "bakery-box", preset: "pie-9-in", use: "Pies and tarts" },
      { id: "gable-box", preset: "party-favours", use: "Small treats for the table" },
      { id: "paper-bag", preset: "gift-small", use: "A bag to carry the gift" },
    ],
  },
  {
    id: "new-year",
    name: "New Year",
    summary: "Something to bring to the party: a bottle, a scent, chocolates and cards for the table.",
    brand: "selvane",
    picks: [
      { id: "wine-carton", preset: "champagne-750-ml", use: "Sparkling wine gift" },
      { id: "wine-bag", preset: "champagne-750-ml", use: "Bottle bag for the party" },
      { id: "rigid-shoulder-box", preset: "perfume-100-ml", use: "Perfume gift" },
      { id: "drawer-box", preset: "chocolates-12", use: "Chocolates to share" },
      { id: "tent-card", preset: "place-card", use: "Place cards" },
    ],
  },
  {
    id: "valentines",
    name: "Valentine's Day",
    summary: "Small, personal gifts: jewellery, chocolates and candles, opened slowly.",
    brand: "lanternmoth",
    picks: [
      { id: "matchbox-ribbon", preset: "ring", use: "A ring in a drawer box" },
      { id: "pillow-box", preset: "jewellery", use: "Jewellery or a small gift" },
      { id: "drawer-box", preset: "chocolates-12", use: "Chocolates to share" },
      { id: "candle-jar-wrap", preset: "candle-200-g", use: "Scented candle" },
      { id: "greeting-card", preset: "a6-card", use: "A card to go with it" },
    ],
  },
  {
    id: "mothers-day",
    name: "Mother's Day",
    summary: "Skincare sets, scents and flowers. Soft colours and boxes that are kept after the gift.",
    brand: "dewlit",
    picks: [
      { id: "magnetic-book-box", preset: "skincare-set", use: "Skincare gift set" },
      { id: "hexagon-carton", preset: "perfume-50-ml", use: "Perfume or serum" },
      { id: "belly-band", preset: "gift-box", use: "A band around a gift box" },
      { id: "boutique-bag", preset: "cosmetics-bag", use: "Shop bag" },
      { id: "swing-tag", preset: "mini-gift-tag", use: "Gift tag" },
    ],
  },
  {
    id: "diwali",
    name: "Diwali",
    summary: "Sweets, dry fruit and tea gift boxes shared with family, friends and colleagues.",
    brand: "leafloom",
    picks: [
      { id: "rigid-collar-box", preset: "tea-gift-set", use: "Tea gift set" },
      { id: "lipped-tray", preset: "chocolates-9", use: "Sweets in a tray" },
      { id: "octagon-tray", preset: "gift-set", use: "Dry fruit gift box" },
      { id: "pillow-box", preset: "gift-card", use: "Gift card or small favour" },
      { id: "gift-bag", preset: "candle-gift", use: "A bag for the gift" },
    ],
  },
  {
    id: "back-to-school",
    name: "Back to school",
    summary: "Lunch packs, snacks and stationery for the new term. Bright, simple and tough.",
    brand: "pulp-parade",
    picks: [
      { id: "gable-top-carton", preset: "school-milk-200-ml", use: "School milk or juice" },
      { id: "paper-bag", preset: "lunch-bag", use: "Lunch bag" },
      { id: "pillow-pack", preset: "snack-bar", use: "Snack bar wrap" },
      { id: "two-piece-tray", preset: "stationery-set", use: "Stationery set" },
      { id: "bookmark", preset: "standard-bookmark", use: "Bookmark" },
    ],
  },
  {
    id: "halloween",
    name: "Halloween",
    summary: "Sweets to hand out, party snacks and small favours. Dark colours with one loud accent.",
    brand: "sunnyhop",
    picks: [
      { id: "popcorn-box", preset: "popcorn-medium", use: "Popcorn for film night" },
      { id: "flat-bag", preset: "sweets-bag", use: "Sweets to hand out" },
      { id: "pyramid-box", preset: "party-favour", use: "Party favour" },
      { id: "pillow-pack", preset: "candy-bar", use: "Sweet bar wrap" },
      { id: "gable-box", preset: "party-favours", use: "Treat box" },
    ],
  },
];

/** Every English string the seasonal page shows. */
export function seasonalStrings(): string[] {
  const out: string[] = [...Object.values(SEASONAL_UI)];
  for (const b of SEASONAL) {
    out.push(b.name, b.summary, ...b.picks.map((p) => p.use));
  }
  return out;
}
