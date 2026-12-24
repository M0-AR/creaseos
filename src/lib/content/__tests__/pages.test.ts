import { describe, expect, it } from "vitest";
import { STRUCTURES, getPresets } from "../../engine";
import { BRANDS } from "../../art";
import { SCENES } from "../../client/scenes";
import { AR_PAGES } from "../../i18n/ar-phrases-pages";
import { AR_PHRASES } from "../../i18n/ar";
import { STANDARDS, rowStructures, standardsStrings } from "../standards";
import { SEASONAL, seasonalStrings } from "../seasonal";
import { SHOWCASES, SHOWCASE_SHOTS, showcaseStrings } from "../showcases";

const structureIds = new Set(STRUCTURES.map((s) => s.id));
const brandIds = new Set(BRANDS.map((b) => b.id));
const sceneIds = new Set(SCENES.map((s) => s.id));
const name = (id: string) => STRUCTURES.find((s) => s.id === id)!.name;

describe("standards", () => {
  it("has the nine sections with unique ids", () => {
    expect(STANDARDS.map((s) => s.id)).toEqual([
      "fefco",
      "ecma",
      "north-america",
      "rigid",
      "displays",
      "dimensions",
      "testing",
      "pharma",
      "line-types",
    ]);
  });

  it("lists FEFCO series 01–09 and ECMA groups A–F", () => {
    const fefco = STANDARDS.find((s) => s.id === "fefco")!.tables[0].rows.map((r) => r.code);
    expect(fefco).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09"]);
    const ecma = STANDARDS.find((s) => s.id === "ecma")!.tables[0].rows.map((r) => r.code);
    for (const g of ["A", "B", "C", "D", "E", "F"]) expect(ecma).toContain(g);
  });

  it("links every FEFCO- and ECMA-coded structure from its series or group", () => {
    const linked = new Set(
      STANDARDS.filter((s) => s.id === "fefco" || s.id === "ecma").flatMap((s) =>
        s.tables.flatMap((t) => t.rows.flatMap((r) => (r.match ? rowStructures(r).map((x) => x.id) : []))),
      ),
    );
    const coded = STRUCTURES.filter((s) => /^(FEFCO|ECMA) /.test(s.code)).map((s) => s.id);
    expect(coded.length).toBeGreaterThan(5);
    expect(coded.filter((id) => !linked.has(id))).toEqual([]);
  });

  it("maps RSC, HSC and FOL to FEFCO codes", () => {
    const rows = STANDARDS.find((s) => s.id === "north-america")!.tables[0].rows;
    const ref = (code: string) => rows.find((r) => r.code === code)?.ref;
    expect([ref("RSC"), ref("HSC"), ref("FOL")]).toEqual(["FEFCO 0201", "FEFCO 0200", "FEFCO 0203"]);
    expect(STRUCTURES.find((s) => s.id === "shipping-box")!.code).toBe("FEFCO 0201");
  });

  it("only links structures that exist", () => {
    for (const s of STANDARDS) {
      for (const id of s.ids) expect(structureIds, `${s.id} → ${id}`).toContain(id);
      for (const t of s.tables) for (const r of t.rows) for (const id of r.ids ?? []) expect(structureIds, `${s.id} → ${id}`).toContain(id);
    }
  });

  it("names a source for every fact", () => {
    for (const s of STANDARDS) {
      expect(s.facts.length, s.id).toBeGreaterThan(0);
      for (const f of s.facts) expect(f.source.trim(), f.text).not.toBe("");
    }
  });
});

describe("seasonal bundles", () => {
  it("has the eight seasons with unique ids", () => {
    expect(SEASONAL.map((b) => b.name)).toEqual([
      "Ramadan and Eid",
      "Christmas",
      "New Year",
      "Valentine's Day",
      "Mother's Day",
      "Diwali",
      "Back to school",
      "Halloween",
    ]);
    expect(new Set(SEASONAL.map((b) => b.id)).size).toBe(SEASONAL.length);
  });

  it("uses 4–6 existing structures, each with an existing preset, and an existing brand", () => {
    for (const b of SEASONAL) {
      expect(brandIds, b.id).toContain(b.brand);
      expect(b.picks.length, b.id).toBeGreaterThanOrEqual(4);
      expect(b.picks.length, b.id).toBeLessThanOrEqual(6);
      expect(new Set(b.picks.map((p) => p.id)).size, b.id).toBe(b.picks.length);
      for (const p of b.picks) {
        expect(structureIds, `${b.id} → ${p.id}`).toContain(p.id);
        expect(getPresets(p.id).map((x) => x.id), `${b.id} → ${p.id}/${p.preset}`).toContain(p.preset);
      }
    }
  });
});

describe("showcases", () => {
  it("has three launches of 3–4 packs with existing structures, scenes and brands", () => {
    expect(SHOWCASES).toHaveLength(3);
    for (const s of SHOWCASES) {
      expect(brandIds, s.id).toContain(s.brand);
      expect(s.packs.length).toBeGreaterThanOrEqual(3);
      expect(s.packs.length).toBeLessThanOrEqual(4);
      for (const p of s.packs) {
        expect(structureIds, `${s.id} → ${p.structure}`).toContain(p.structure);
        expect(sceneIds, `${s.id} → ${p.scene}`).toContain(p.scene);
      }
    }
  });

  it("exports one render shot per pack with unique file names", () => {
    expect(SHOWCASE_SHOTS).toHaveLength(SHOWCASES.reduce((n, s) => n + s.packs.length, 0));
    expect(new Set(SHOWCASE_SHOTS.map(([file]) => file)).size).toBe(SHOWCASE_SHOTS.length);
    for (const [file, structure, scene, brand] of SHOWCASE_SHOTS) {
      expect(file).toMatch(/^[a-z0-9-]+$/);
      expect(structureIds).toContain(structure);
      expect(sceneIds).toContain(scene);
      expect(brandIds).toContain(brand);
    }
  });
});

describe("Arabic", () => {
  const strings = [...standardsStrings(), ...seasonalStrings(), ...showcaseStrings()];

  it("has Arabic in AR_PAGES for every English string on the pages", () => {
    expect(strings.filter((s) => !AR_PAGES[s])).toEqual([]);
  });

  it("does not change Arabic that other pages already use", () => {
    expect(Object.keys(AR_PAGES).filter((k) => AR_PHRASES[k] !== AR_PAGES[k])).toEqual([]);
  });

  it("has Arabic for the structure, preset and scene names the pages show", () => {
    const shown = [
      ...STANDARDS.flatMap((s) => [...s.ids.map(name), ...s.tables.flatMap((t) => t.rows.flatMap((r) => rowStructures(r).map((x) => x.name)))]),
      ...SEASONAL.flatMap((b) =>
        b.picks.flatMap((p) => [name(p.id), getPresets(p.id).find((x) => x.id === p.preset)!.name]),
      ),
      ...SHOWCASES.flatMap((s) => s.packs.flatMap((p) => [name(p.structure), SCENES.find((x) => x.id === p.scene)!.name])),
    ];
    expect([...new Set(shown)].filter((n) => !AR_PHRASES[n])).toEqual([]);
  });
});
