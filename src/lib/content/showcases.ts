/**
 * Launch showcases for /showcase: one invented sample brand across several packs, each shown as a staged photo.
 * The photos are rendered by scripts/render-packs.mjs from SHOWCASE_SHOTS into public/packs/showcase/<file>.webp;
 * until then the pages fall back to the plain product photo. Structure, scene and brand ids must exist (pages test).
 * Every English string has Arabic in src/lib/i18n/ar-phrases-pages.ts.
 */

export interface ShowcasePack {
  /** Structure id. */
  structure: string;
  /** Scene preset id (src/lib/client/scenes.ts). */
  scene: string;
  /** What this pack does in the launch. */
  role: string;
}

export interface Showcase {
  id: string;
  /** Sample brand id (BRANDS). */
  brand: string;
  title: string;
  summary: string;
  /** A few short lines on the brief. */
  brief: string[];
  packs: ShowcasePack[];
}

export const SHOWCASE_UI = {
  navLabel: "Launch showcases",
  kicker: "Showcase",
  heading: "Launch showcases",
  intro:
    "One invented brand across a whole launch. Each pack is a CreaseOS structure in a lit scene; open any of them in the Studio or the mockup tool.",
  allShowcases: "All showcases",
  packs: "The packs",
  brief: "The brief",
  scene: "Scene",
  openStudio: "Design in Studio",
  openMockup: "Open in mockup tool",
  viewShowcase: "View the launch",
  others: "Other launches",
  note: "Invented brand and sample artwork. Swap in your own in the Studio.",
  seasonalCta: "See seasonal bundles",
} as const;

export const SHOWCASES: Showcase[] = [
  {
    id: "ramadan-gift-set",
    brand: "dalla-nakhla",
    title: "Ramadan gift set",
    summary: "Dates, Arabic coffee and date syrup in a gift set made for iftar visits.",
    brief: [
      "A family date farm sells online and in one souq shop.",
      "Each set has to look like a gift on the table, ship without damage and carry the brand in Arabic first.",
    ],
    packs: [
      { structure: "two-piece-tray", scene: "terracotta-arch", role: "Dates carton with a lift-off lid" },
      { structure: "magnetic-book-box", scene: "velvet-night", role: "Rigid gift box for the full set" },
      { structure: "jar-labels", scene: "oat-pedestal", role: "Labels for the date syrup jar" },
      { structure: "paper-bag", scene: "sandstone-steps", role: "Paper bag to carry it home" },
    ],
  },
  {
    id: "kettlebird-cafe",
    brand: "kettlebird",
    title: "Café launch",
    summary: "A roaster opens its first café: cups to go, a carrier, beans to take home and a gift carton.",
    brief: [
      "The café opens on a busy street with a take-away window.",
      "Cups and carriers must hold hot drinks well; the beans and the gift carton must sell on the shelf.",
    ],
    packs: [
      { structure: "paper-cup", scene: "cafe-table", role: "Paper cup for hot drinks" },
      { structure: "cup-carrier", scene: "morning-terrazzo", role: "Carrier for four cups" },
      { structure: "stand-up-pouch", scene: "oat-pedestal", role: "Stand-up pouch for whole beans" },
      { structure: "reverse-tuck-end", scene: "sage-garden", role: "Gift carton for drip bags" },
    ],
  },
  {
    id: "crust-comet-delivery",
    brand: "crust-comet",
    title: "Delivery kit",
    summary: "A pizza place moves to delivery: one kit for pizza, sandwiches and fries.",
    brief: [
      "Orders travel 20 minutes by bike.",
      "Every pack has to keep food warm, stack in a bag and look the same at the door.",
    ],
    packs: [
      { structure: "pizza-box", scene: "tangerine-pop", role: "Pizza box" },
      { structure: "sandwich-wedge", scene: "lemon-sorbet", role: "Sandwich wedge" },
      { structure: "fries-scoop", scene: "bubblegum-stage", role: "Fries scoop" },
      { structure: "paper-bag", scene: "cafe-table", role: "Delivery bag" },
    ],
  },
];

/** File name (without extension) of a pack's showcase photo. */
export function showcaseFile(showcase: Showcase, pack: ShowcasePack): string {
  return `${showcase.id}-${pack.structure}`;
}

/** Path of a showcase photo under public/ (without the base path). */
export function showcaseImagePath(file: string): string {
  return `/packs/showcase/${file}.webp`;
}

/** Photos for scripts/render-packs.mjs: [file, structure id, scene id, brand id]. */
export const SHOWCASE_SHOTS: [string, string, string, string][] = SHOWCASES.flatMap((s) =>
  s.packs.map((p): [string, string, string, string] => [showcaseFile(s, p), p.structure, p.scene, s.brand]),
);

export function getShowcase(id: string): Showcase | undefined {
  return SHOWCASES.find((s) => s.id === id);
}

/** Every English string the showcase pages show. */
export function showcaseStrings(): string[] {
  const out: string[] = [...Object.values(SHOWCASE_UI)];
  for (const s of SHOWCASES) {
    out.push(s.title, s.summary, ...s.brief, ...s.packs.map((p) => p.role));
  }
  return out;
}
