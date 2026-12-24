import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STRUCTURES } from "../../engine";
import { isSceneId } from "../../client/scenes";
import { translateToArabic } from "../../i18n/ar";
import {
  FAMILY_OVERRIDES,
  MOCKUP_FAMILIES,
  MOCKUP_ITEMS,
  MOCKUP_SCENES,
  isMockupFamilyId,
  mockupFamilyOf,
} from "../mockupFamilies";

const ids = new Set(STRUCTURES.map((s) => s.id));
const publicDir = join(__dirname, "../../../../public");

describe("mockup families", () => {
  it("puts every structure in exactly one known family", () => {
    for (const s of STRUCTURES) expect(isMockupFamilyId(mockupFamilyOf(s)), s.id).toBe(true);
    const listed = MOCKUP_ITEMS.map((i) => i.structure.id);
    expect(listed).toHaveLength(STRUCTURES.length);
    expect(new Set(listed)).toEqual(ids);
  });

  it("has unique family ids and no empty family", () => {
    expect(new Set(MOCKUP_FAMILIES.map((f) => f.id)).size).toBe(MOCKUP_FAMILIES.length);
    for (const f of MOCKUP_FAMILIES) {
      expect(MOCKUP_ITEMS.some((i) => i.family === f.id), f.id).toBe(true);
    }
  });

  it("only overrides structures that exist", () => {
    for (const id of Object.keys(FAMILY_OVERRIDES)) expect(ids.has(id), id).toBe(true);
  });

  it("reads family ids from the URL safely", () => {
    expect(isMockupFamilyId("bottles")).toBe(true);
    expect(isMockupFamilyId("nope")).toBe(false);
    expect(isMockupFamilyId(null)).toBe(false);
  });

  it("links scenes to real structures, scenes and photos", () => {
    expect(MOCKUP_SCENES).toHaveLength(8);
    for (const shot of MOCKUP_SCENES) {
      expect(ids.has(shot.structure), shot.structure).toBe(true);
      expect(isSceneId(shot.scene), shot.scene).toBe(true);
      expect(existsSync(join(publicDir, "packs/scenes", `${shot.file}.webp`)), shot.file).toBe(true);
    }
  });

  it("has Arabic for every family and scene title", () => {
    for (const f of MOCKUP_FAMILIES) expect(translateToArabic(f.label), f.label).toBeTruthy();
    for (const shot of MOCKUP_SCENES) expect(translateToArabic(shot.title), shot.title).toBeTruthy();
  });

  it("has Arabic for the page and card text", () => {
    const strings = [
      "Mockups",
      "Product mockups",
      "See each pack as a finished product, then put your own artwork on it.",
      "Product photos of every pack in the library, grouped by family. Open any of them in the mockup tool or design it in the Studio.",
      "packs",
      "families",
      "styled scenes",
      "Styled scenes",
      "Lit settings from the mockup tool. Open one to stage your own pack.",
      "Search mockups",
      "Search mockups — try “pouch”, “jar” or “mailer”",
      "Filter by family",
      "All",
      "Clear",
      "Reset filters",
      "Open in mockup tool",
      "Design in Studio",
      "No mockups match that search.",
      "Try a shorter word or show every family.",
      "Show all",
      "Showing 12 structures in Bottles & jars matching “jar”",
    ];
    for (const s of strings) expect(translateToArabic(s), s).toBeTruthy();
    for (const s of STRUCTURES) expect(translateToArabic(s.name), s.name).toBeTruthy();
  });
});
