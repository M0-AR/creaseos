import { describe, expect, it } from "vitest";
import { STRUCTURES, getStructure } from "../structures";
import {
  EMPTY_FILTER,
  FEATURE_OPTIONS,
  INDUSTRY_OPTIONS,
  MATERIAL_OPTIONS,
  SIZE_OPTIONS,
  SORT_OPTIONS,
  STANDARD_OPTIONS,
  facetCounts,
  facetsFor,
  matchesFilter,
  sizeBandOf,
  sortStructures,
  standardOf,
} from "../facets";
import { translateToArabic } from "../../i18n/ar";

const facets = (id: string) => facetsFor(getStructure(id)!);

describe("structure facets", () => {
  it("gives every structure a standard, material and size band", () => {
    const standards = new Set(STANDARD_OPTIONS.map((o) => o.id));
    const materials = new Set(MATERIAL_OPTIONS.map((o) => o.id));
    const sizes = new Set(SIZE_OPTIONS.map((o) => o.id));
    for (const s of STRUCTURES) {
      const f = facetsFor(s);
      expect(standards.has(f.standard), s.id).toBe(true);
      expect(materials.has(f.material), s.id).toBe(true);
      expect(sizes.has(f.size), s.id).toBe(true);
      expect(f.longestSide, s.id).toBeGreaterThan(0);
      expect(f.blankArea, s.id).toBeGreaterThan(0);
    }
  });

  it("caches per structure", () => {
    const s = getStructure("shipping-box")!;
    expect(facetsFor(s)).toBe(facetsFor(s));
  });

  it("reads the standard from the code prefix and the band from the longest side", () => {
    expect(standardOf("FEFCO 0201")).toBe("fefco");
    expect(standardOf("ECMA A20.20.03.01")).toBe("ecma");
    expect(standardOf("DM-TUCK-01")).toBe("own");
    expect(sizeBandOf(100)).toBe("small");
    expect(sizeBandOf(100.5)).toBe("medium");
    expect(sizeBandOf(300)).toBe("medium");
    expect(sizeBandOf(301)).toBe("large");
  });

  it("spot checks", () => {
    const ship = facets("shipping-box");
    expect(ship.standard).toBe("fefco");
    expect(ship.material).toBe("corrugated");
    expect(ship.features).toContain("slots");
    expect(ship.size).toBe("large");

    const crash = facets("crash-lock-bottom");
    expect(crash.standard).toBe("ecma");
    expect(crash.features).toContain("lock");
    expect(facets("snap-lock-bottom").features).toContain("lock");
    expect(facets("auto-lock-bottom").features).toContain("lock");
    expect(facets("reverse-tuck-end").features).not.toContain("lock");
    expect(facets("reverse-tuck-end").features).toEqual(expect.arrayContaining(["lid", "tuck", "glue"]));

    expect(facets("window-carton").features).toContain("window");
    expect(facets("can-sleeve").material).toBe("label");
    expect(facets("paper-cup").material).toBe("carton");
    expect(facets("rigid-setup-box").features).toContain("multi-piece");
    expect(facets("rigid-setup-box").material).toBe("rigid");
    expect(facets("tamper-evident-carton").features).toContain("perforation");
    expect(facets("swing-tag").size).toBe("medium");
    expect(facets("coaster").size).toBe("small");
  });

  it("links structures to industries and use-case groups", () => {
    expect(facets("reverse-tuck-end").industries).toContain("cosmetics-skincare");
    expect(facets("blister-card").industries).toContain("pharmacy-health");
    expect(facets("swing-tag").industries).toContain("print");
    expect(facets("counter-display").industries).toContain("retail");
    const ids = new Set(INDUSTRY_OPTIONS.map((o) => o.id));
    expect(ids.size).toBe(INDUSTRY_OPTIONS.length);
    for (const o of INDUSTRY_OPTIONS) {
      expect(STRUCTURES.some((s) => facetsFor(s).industries.includes(o.id)), o.id).toBe(true);
    }
    for (const s of STRUCTURES) for (const id of facetsFor(s).industries) expect(ids.has(id), `${s.id} ${id}`).toBe(true);
  });

  it("every option has at least one structure", () => {
    const counts = facetCounts(STRUCTURES, EMPTY_FILTER);
    for (const o of STANDARD_OPTIONS) expect(counts.standard[o.id], o.id).toBeGreaterThan(0);
    for (const o of MATERIAL_OPTIONS) expect(counts.material[o.id], o.id).toBeGreaterThan(0);
    for (const o of FEATURE_OPTIONS) expect(counts.features[o.id], o.id).toBeGreaterThan(0);
    for (const o of SIZE_OPTIONS) expect(counts.size[o.id], o.id).toBeGreaterThan(0);
  });
});

describe("filtering, counts and sorting", () => {
  it("combines facets and counts per option", () => {
    const filter = { ...EMPTY_FILTER, material: "corrugated" as const, features: ["slots" as const] };
    const shown = STRUCTURES.filter((s) => matchesFilter(facetsFor(s), filter));
    expect(shown.map((s) => s.id)).toContain("shipping-box");
    for (const s of shown) {
      expect(facetsFor(s).material).toBe("corrugated");
      expect(facetsFor(s).features).toContain("slots");
    }
    const counts = facetCounts(STRUCTURES, filter);
    // A chosen feature counts exactly the shown list; the material facet counts as if swapped.
    expect(counts.features.slots).toBe(shown.length);
    expect(counts.material.corrugated).toBe(shown.length);
    const standardTotal = Object.values(counts.standard).reduce((a, b) => a + b, 0);
    expect(standardTotal).toBe(shown.length);
  });

  it("sorts by name and by blank size, keeping catalogue order by default", () => {
    const list = STRUCTURES.slice(0, 20);
    expect(sortStructures(list, "catalogue")).toBe(list);
    const az = sortStructures(list, "az").map((s) => s.name);
    expect(az).toEqual([...az].sort((a, b) => a.localeCompare(b, "en")));
    const small = sortStructures(list, "smallest").map((s) => facetsFor(s).blankArea);
    for (let i = 1; i < small.length; i++) expect(small[i]).toBeGreaterThanOrEqual(small[i - 1]);
    const large = sortStructures(list, "largest").map((s) => facetsFor(s).blankArea);
    for (let i = 1; i < large.length; i++) expect(large[i]).toBeLessThanOrEqual(large[i - 1]);
  });

  it("has Arabic for every option label", () => {
    const labels = [STANDARD_OPTIONS, MATERIAL_OPTIONS, FEATURE_OPTIONS, SIZE_OPTIONS, SORT_OPTIONS, INDUSTRY_OPTIONS]
      .flat()
      .map((o) => o.label)
      .filter((l) => l !== "FEFCO" && l !== "ECMA");
    for (const l of labels) expect(translateToArabic(l), l).not.toBeNull();
  });
});
