/**
 * Library facets: standard, material, features, size band and industry for every structure, derived from its data
 * and its default dieline. Pure; results are cached per structure.
 */
import { INDUSTRIES } from "../content/industries";
import { USE_CASES } from "../content/usecases";
import { defaultDieline, STRUCTURES } from "./structures";
import type { StructureDef } from "./types";

export type StandardId = "fefco" | "ecma" | "own";
export type MaterialId = "carton" | "corrugated" | "rigid" | "label";
export type FeatureId = "lid" | "lock" | "tuck" | "glue" | "slots" | "window" | "perforation" | "multi-piece";
export type SizeBand = "small" | "medium" | "large";
export type SortId = "catalogue" | "az" | "smallest" | "largest";

export interface FacetOption<T extends string = string> {
  id: T;
  label: string;
}

export const STANDARD_OPTIONS: FacetOption<StandardId>[] = [
  { id: "fefco", label: "FEFCO" },
  { id: "ecma", label: "ECMA" },
  { id: "own", label: "CreaseOS code" },
];

export const MATERIAL_OPTIONS: FacetOption<MaterialId>[] = [
  { id: "carton", label: "Folding carton" },
  { id: "corrugated", label: "Corrugated" },
  { id: "rigid", label: "Rigid board" },
  { id: "label", label: "Film or label" },
];

export const FEATURE_OPTIONS: FacetOption<FeatureId>[] = [
  { id: "lid", label: "Lid" },
  { id: "lock", label: "Lock bottom" },
  { id: "tuck", label: "Tuck flaps" },
  { id: "glue", label: "Glue flap" },
  { id: "slots", label: "Slots or slits" },
  { id: "window", label: "Window or cut-out" },
  { id: "perforation", label: "Perforation or tear line" },
  { id: "multi-piece", label: "Multi-piece" },
];

export const SIZE_OPTIONS: FacetOption<SizeBand>[] = [
  { id: "small", label: "Small (up to 100 mm)" },
  { id: "medium", label: "Medium (100–300 mm)" },
  { id: "large", label: "Large (over 300 mm)" },
];

export const SORT_OPTIONS: FacetOption<SortId>[] = [
  { id: "catalogue", label: "Catalogue order" },
  { id: "az", label: "A–Z" },
  { id: "smallest", label: "Smallest blank" },
  { id: "largest", label: "Largest blank" },
];

/** Use-case groups that cover the same trade as an industry guide join that guide's option. */
const USE_CASE_TO_INDUSTRY: Record<string, string> = {
  cosmetics: "cosmetics-skincare",
  medicine: "pharmacy-health",
  "food-to-go": "food-bakery",
  drinks: "beverages",
  shipping: "ecommerce-shipping",
  gifts: "gift-luxury",
};

/** Industry guides first, then the use-case groups that have no guide of their own. */
export const INDUSTRY_OPTIONS: FacetOption[] = [
  ...INDUSTRIES.map((i) => ({ id: i.id, label: i.name })),
  ...USE_CASES.filter((u) => !USE_CASE_TO_INDUSTRY[u.id]).map((u) => ({ id: u.id, label: u.title })),
];

const INDUSTRIES_BY_STRUCTURE = (() => {
  const map = new Map<string, Set<string>>();
  const add = (structureId: string, industryId: string) => {
    if (!map.has(structureId)) map.set(structureId, new Set());
    map.get(structureId)!.add(industryId);
  };
  for (const i of INDUSTRIES) for (const p of i.structures) add(p.id, i.id);
  for (const u of USE_CASES) for (const id of u.ids) add(id, USE_CASE_TO_INDUSTRY[u.id] ?? u.id);
  return map;
})();

export interface StructureFacets {
  standard: StandardId;
  material: MaterialId;
  features: FeatureId[];
  size: SizeBand;
  industries: string[];
  /** Longest side of the default flat blank, mm. */
  longestSide: number;
  /** Area of the default flat blank, mm². */
  blankArea: number;
}

export function standardOf(code: string): StandardId {
  const prefix = code.trim().toUpperCase();
  if (prefix.startsWith("FEFCO")) return "fefco";
  if (prefix.startsWith("ECMA")) return "ecma";
  return "own";
}

export function sizeBandOf(longestSide: number): SizeBand {
  if (longestSide <= 100) return "small";
  if (longestSide <= 300) return "medium";
  return "large";
}

/** Containers that a wrap goes on; cups and cones are paper bodies, not labels. */
const LABEL_CONTAINERS = new Set(["can", "bottle", "jar", "tube", "pouch"]);
const LOCK_STRUCTURE = /\b(crash|snap|auto)-lock\b|lock bottom/i;
const LOCK_PANEL = /bottom lock|crash-lock|lock panel/i;

const cache = new Map<string, StructureFacets>();

export function facetsFor(s: StructureDef): StructureFacets {
  const hit = cache.get(s.id);
  if (hit) return hit;
  const d = defaultDieline(s);
  const roles = new Set(d.panels.map((p) => p.role));
  const isLabel = !!d.container && LABEL_CONTAINERS.has(d.container.kind);
  const features: FeatureId[] = [];
  if (!isLabel && roles.has("lid")) features.push("lid");
  if (LOCK_STRUCTURE.test(s.name) || d.panels.some((p) => LOCK_PANEL.test(p.name))) features.push("lock");
  if (roles.has("tuck")) features.push("tuck");
  if (roles.has("glue")) features.push("glue");
  if (d.cuts.length > 0 || /slot/i.test(s.name)) features.push("slots");
  if (d.panels.some((p) => (p.holes?.length ?? 0) > 0)) features.push("window");
  if (d.marks.some((m) => m.kind === "perforation" || m.kind === "tear")) features.push("perforation");
  if (d.roots.length > 1) features.push("multi-piece");
  const longestSide = Math.max(d.bbox.width, d.bbox.height);
  const facets: StructureFacets = {
    standard: standardOf(s.code),
    material: isLabel ? "label" : d.board.kind,
    features,
    size: sizeBandOf(longestSide),
    industries: [...(INDUSTRIES_BY_STRUCTURE.get(s.id) ?? [])],
    longestSide,
    blankArea: d.stats.blankAreaMm2,
  };
  cache.set(s.id, facets);
  return facets;
}

export interface FacetFilter {
  standard: StandardId | null;
  material: MaterialId | null;
  /** Every listed feature must be present. */
  features: FeatureId[];
  size: SizeBand | null;
  industry: string | null;
}

export const EMPTY_FILTER: FacetFilter = { standard: null, material: null, features: [], size: null, industry: null };

export function isFilterEmpty(f: FacetFilter): boolean {
  return !f.standard && !f.material && f.features.length === 0 && !f.size && !f.industry;
}

/** Does a structure pass the filter? `skip` leaves one facet out (used for per-option counts). */
export function matchesFilter(x: StructureFacets, f: FacetFilter, skip?: keyof FacetFilter): boolean {
  if (skip !== "standard" && f.standard && x.standard !== f.standard) return false;
  if (skip !== "material" && f.material && x.material !== f.material) return false;
  if (skip !== "size" && f.size && x.size !== f.size) return false;
  if (skip !== "industry" && f.industry && !x.industries.includes(f.industry)) return false;
  if (skip !== "features" && !f.features.every((id) => x.features.includes(id))) return false;
  return true;
}

export interface FacetCounts {
  standard: Record<string, number>;
  material: Record<string, number>;
  features: Record<string, number>;
  size: Record<string, number>;
  industry: Record<string, number>;
}

/**
 * How many structures each option would show. For a single-choice facet the other facets apply and the facet itself
 * is swapped for the option; for features (all must match) the option is added to the chosen ones.
 */
export function facetCounts(list: StructureDef[], f: FacetFilter): FacetCounts {
  const counts: FacetCounts = { standard: {}, material: {}, features: {}, size: {}, industry: {} };
  const bump = (rec: Record<string, number>, key: string) => {
    rec[key] = (rec[key] ?? 0) + 1;
  };
  for (const s of list) {
    const x = facetsFor(s);
    if (matchesFilter(x, f, "standard")) bump(counts.standard, x.standard);
    if (matchesFilter(x, f, "material")) bump(counts.material, x.material);
    if (matchesFilter(x, f, "size")) bump(counts.size, x.size);
    if (matchesFilter(x, f, "industry")) for (const id of x.industries) bump(counts.industry, id);
    if (matchesFilter(x, f)) for (const id of x.features) bump(counts.features, id);
  }
  return counts;
}

const CATALOGUE_RANK = new Map(STRUCTURES.map((s, i) => [s.id, i]));

/** Sort a list; "catalogue" keeps the order it was given in. */
export function sortStructures(list: StructureDef[], sort: SortId): StructureDef[] {
  if (sort === "catalogue") return list;
  const out = [...list];
  const tie = (a: StructureDef, b: StructureDef) => (CATALOGUE_RANK.get(a.id) ?? 0) - (CATALOGUE_RANK.get(b.id) ?? 0);
  if (sort === "az") return out.sort((a, b) => a.name.localeCompare(b.name, "en") || tie(a, b));
  const sign = sort === "smallest" ? 1 : -1;
  return out.sort((a, b) => sign * (facetsFor(a).blankArea - facetsFor(b).blankArea) || tie(a, b));
}
