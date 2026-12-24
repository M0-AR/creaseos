import { describe, expect, it } from "vitest";
import { BOARDS, STRUCTURES } from "../../engine";
import { AR_CONTENT } from "../../i18n/ar-phrases-content";
import { AR_PHRASES } from "../../i18n/ar";
import { INDUSTRIES, industryStrings } from "../industries";
import { GLOSSARY, compareTerms, glossaryPageLabel, glossaryStrings } from "../glossary";

const structureIds = new Set(STRUCTURES.map((s) => s.id));
const boardIds = new Set(BOARDS.map((b) => b.id));

describe("industry guides", () => {
  it("has eight guides with unique ids", () => {
    expect(INDUSTRIES).toHaveLength(8);
    expect(new Set(INDUSTRIES.map((g) => g.id)).size).toBe(INDUSTRIES.length);
  });

  it("only links structures and boards that exist", () => {
    for (const g of INDUSTRIES) {
      for (const s of g.structures) expect(structureIds, `${g.id} → ${s.id}`).toContain(s.id);
      for (const b of g.boards) expect(boardIds, `${g.id} → ${b.id}`).toContain(b.id);
    }
  });

  it("uses the new structures from the brief", () => {
    const used = new Set(INDUSTRIES.flatMap((g) => g.structures.map((s) => s.id)));
    for (const id of [
      "gable-top-carton",
      "crash-lock-bottom",
      "tamper-evident-carton",
      "perfume-carton",
      "pillow-box",
      "fefco-0711",
      "shelf-ready-tear-tray",
    ]) {
      expect(used, id).toContain(id);
    }
  });

  it("names a source for every rule", () => {
    for (const g of INDUSTRIES) {
      expect(g.rules.length).toBeGreaterThan(0);
      for (const r of g.rules) expect(r.source.trim()).not.toBe("");
    }
  });
});

describe("glossary", () => {
  it("has 70–100 terms with unique ids and terms", () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(70);
    expect(GLOSSARY.length).toBeLessThanOrEqual(100);
    expect(new Set(GLOSSARY.map((t) => t.id)).size).toBe(GLOSSARY.length);
    expect(new Set(GLOSSARY.map((t) => t.term.toLowerCase())).size).toBe(GLOSSARY.length);
  });

  it("is sorted alphabetically", () => {
    const terms = GLOSSARY.map((t) => t.term);
    expect(terms).toEqual([...terms].sort(compareTerms));
  });

  it("uses anchor-safe ids", () => {
    for (const t of GLOSSARY) expect(t.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  it("only links structures, terms and pages that exist", () => {
    const termIds = new Set(GLOSSARY.map((t) => t.id));
    for (const t of GLOSSARY) {
      for (const id of t.structures ?? []) expect(structureIds, `${t.id} → ${id}`).toContain(id);
      for (const id of t.related ?? []) {
        expect(termIds, `${t.id} → ${id}`).toContain(id);
        expect(id).not.toBe(t.id);
      }
      for (const href of t.pages ?? []) expect(glossaryPageLabel(href), `${t.id} → ${href}`).toBeDefined();
    }
  });

  it("keeps each definition to one to three sentences", () => {
    for (const t of GLOSSARY) {
      const sentences = t.definition.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).length;
      expect(sentences, t.term).toBeGreaterThanOrEqual(1);
      expect(sentences, t.term).toBeLessThanOrEqual(3);
    }
  });
});

describe("Arabic", () => {
  it("has Arabic in AR_CONTENT for every English string in the content data", () => {
    const missing = [...industryStrings(), ...glossaryStrings()].filter((s) => !AR_CONTENT[s]);
    expect(missing).toEqual([]);
  });

  it("has Arabic for every structure and board name the pages show", () => {
    const names = [
      ...INDUSTRIES.flatMap((g) => g.structures.map((s) => STRUCTURES.find((x) => x.id === s.id)!.name)),
      ...INDUSTRIES.flatMap((g) => g.boards.map((b) => BOARDS.find((x) => x.id === b.id)!.name)),
      ...GLOSSARY.flatMap((t) => (t.structures ?? []).map((id) => STRUCTURES.find((x) => x.id === id)!.name)),
    ];
    expect(names.filter((n) => !AR_PHRASES[n])).toEqual([]);
  });

  it("does not change Arabic that other pages already use", () => {
    const changed = Object.keys(AR_CONTENT).filter((k) => AR_PHRASES[k] !== AR_CONTENT[k]);
    expect(changed).toEqual([]);
  });
});
