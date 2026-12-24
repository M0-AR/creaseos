import { STRUCTURES } from "../engine";
import type { CategoryId, StructureDef } from "../engine/types";

/** Shopper-facing groups for the mockups page. Each structure belongs to exactly one. */
export type MockupFamilyId =
  | "boxes"
  | "mailers"
  | "bags"
  | "bottles"
  | "cans"
  | "tubes"
  | "cups"
  | "food"
  | "labels"
  | "gift"
  | "print"
  | "displays"
  | "protection"
  | "carriers";

export interface MockupFamily {
  id: MockupFamilyId;
  label: string;
}

/** Display order on the page. */
export const MOCKUP_FAMILIES: MockupFamily[] = [
  { id: "boxes", label: "Boxes & cartons" },
  { id: "mailers", label: "Mailers & shipping" },
  { id: "bags", label: "Bags & pouches" },
  { id: "bottles", label: "Bottles & jars" },
  { id: "cans", label: "Cans & tins" },
  { id: "tubes", label: "Tubes" },
  { id: "cups", label: "Cups & food service" },
  { id: "food", label: "Food packs" },
  { id: "labels", label: "Labels & tags" },
  { id: "gift", label: "Gift & rigid boxes" },
  { id: "print", label: "Print & stationery" },
  { id: "displays", label: "Displays" },
  { id: "protection", label: "Inserts & protection" },
  { id: "carriers", label: "Carriers" },
];

/** Where a structure goes when no override names it. */
const BY_CATEGORY: Record<CategoryId, MockupFamilyId> = {
  tuck: "boxes",
  sleeve: "boxes",
  tray: "boxes",
  mailer: "mailers",
  shipping: "mailers",
  display: "displays",
  food: "food",
  bag: "bags",
  card: "print",
  folder: "print",
  rigid: "gift",
  carrier: "carriers",
  merchandise: "labels",
  container: "bottles",
  custom: "boxes",
};

/** Structures whose engine category is not what a shopper would look under. */
export const FAMILY_OVERRIDES: Record<string, MockupFamilyId> = {
  "hanging-box": "boxes",
  "matchbox-ribbon": "gift",
  "jar-sleeve": "bottles",
  "bottle-band": "bottles",
  "can-sleeve": "cans",
  "drum-band": "cans",
  "squeeze-tube": "tubes",
  "lip-balm-label": "tubes",
  "stand-up-pouch": "bags",
  "pillow-pack": "bags",
  "paper-cup": "cups",
  "cup-sleeve": "cups",
  "cone-sleeve": "cups",
  "food-boat": "cups",
  "fries-scoop": "cups",
  "takeout-pail": "cups",
  "takeaway-box": "cups",
  "burger-clamshell": "cups",
  "sandwich-wedge": "cups",
  "popcorn-box": "cups",
  "produce-tray": "food",
  "swing-tag": "labels",
  "blister-card": "labels",
  "edge-protector": "protection",
  "corrugated-pad": "protection",
  "scored-pad": "protection",
  "partition-set": "protection",
  "end-cap": "protection",
};

export function mockupFamilyOf(structure: Pick<StructureDef, "id" | "category">): MockupFamilyId {
  return FAMILY_OVERRIDES[structure.id] ?? BY_CATEGORY[structure.category];
}

export function isMockupFamilyId(value: string | null): value is MockupFamilyId {
  return MOCKUP_FAMILIES.some((f) => f.id === value);
}

export const FAMILY_LABELS: Record<MockupFamilyId, string> = Object.fromEntries(
  MOCKUP_FAMILIES.map((f) => [f.id, f.label]),
) as Record<MockupFamilyId, string>;

/** Every structure, ordered by family and then by library order. */
export const MOCKUP_ITEMS: { structure: StructureDef; family: MockupFamilyId }[] = MOCKUP_FAMILIES.flatMap((f) =>
  STRUCTURES.filter((s) => mockupFamilyOf(s) === f.id).map((structure) => ({ structure, family: f.id })),
);

/** Scene shots made by scripts/render-packs (public/packs/scenes), same set as the home page. */
export const MOCKUP_SCENES = [
  { file: "coffee-terrazzo", title: "Morning terrazzo", structure: "reverse-tuck-end", scene: "morning-terrazzo" },
  { file: "juice-lagoon", title: "Lagoon splash", structure: "can-sleeve", scene: "lagoon-splash" },
  { file: "pizza-cafe", title: "Café table", structure: "pizza-box", scene: "cafe-table" },
  { file: "serum-velvet", title: "Velvet night", structure: "hexagon-carton", scene: "velvet-night" },
  { file: "mailer-tangerine", title: "Tangerine pop", structure: "mailer-box", scene: "tangerine-pop" },
  { file: "milk-sage", title: "Sage garden", structure: "gable-top-carton", scene: "sage-garden" },
  { file: "candle-oat", title: "Oat pedestal", structure: "candle-jar-wrap", scene: "oat-pedestal" },
  { file: "dates-terracotta", title: "Terracotta arch", structure: "window-carton", scene: "terracotta-arch" },
] as const;

export const mockupToolHref = (structureId: string, scene?: string): string =>
  `/tools/packaging-mockup-tool?structure=${structureId}${scene ? `&scene=${scene}` : ""}`;

export const studioHref = (structureId: string): string => `/studio?structure=${structureId}`;
