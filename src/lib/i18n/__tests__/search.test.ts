import { describe, expect, it } from "vitest";
import { STRUCTURES, getStructure } from "../../engine";
import { normalizeSearch, structureSearchText } from "../search";

const find = (query: string) =>
  STRUCTURES.filter((s) => structureSearchText(s).includes(normalizeSearch(query))).map((s) => s.id);

describe("catalog search", () => {
  it("still finds structures by English name, code and id", () => {
    expect(find("tuck")).toContain("reverse-tuck-end");
    expect(find("PIZZA")).toContain("pizza-box");
  });

  it("finds structures by their Arabic name and family", () => {
    expect(find("مطوي")).toContain("reverse-tuck-end");
    expect(find("بيتزا")).toContain("pizza-box");
  });

  it("ignores vowel marks and alef / taa marbuta spelling", () => {
    expect(normalizeSearch("عُلْبَة")).toBe(normalizeSearch("علبه"));
    expect(normalizeSearch("أكياس")).toBe("اكياس");
    expect(find("عُلْبَة بيتزا")).toContain("pizza-box");
  });

  it("indexes every structure in both languages", () => {
    const s = getStructure("reverse-tuck-end")!;
    expect(structureSearchText(s)).toMatch(/[a-z]/);
    expect(structureSearchText(s)).toMatch(/[\u0600-\u06FF]/);
  });
});
