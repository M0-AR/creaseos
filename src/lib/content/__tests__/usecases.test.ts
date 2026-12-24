import { describe, expect, it } from "vitest";
import { STRUCTURES } from "../../engine";
import { translateToArabic } from "../../i18n/ar";
import { USE_CASES } from "../usecases";

describe("use-case groups", () => {
  it("only lists structures that exist, once per group", () => {
    const ids = new Set(STRUCTURES.map((s) => s.id));
    for (const u of USE_CASES) {
      expect(new Set(u.ids).size, u.id).toBe(u.ids.length);
      for (const id of u.ids) expect(ids.has(id), `${u.id}: ${id}`).toBe(true);
    }
  });

  it("has Arabic for every title and description", () => {
    for (const u of USE_CASES) {
      expect(translateToArabic(u.title), u.title).toBeTruthy();
      expect(translateToArabic(u.body), u.body).toBeTruthy();
    }
  });
});
