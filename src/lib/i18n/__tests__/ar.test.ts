import { describe, expect, it } from "vitest";
import { STRUCTURES, defaultDieline } from "../../engine";
import { AR_PHRASES, defaultProjectName, isolateLtrRuns, translateToArabic } from "../ar";

const LRI = "\u2066";
const PDI = "\u2069";

describe("isolateLtrRuns", () => {
  it("wraps sizes with a unit or a joiner", () => {
    expect(isolateLtrRuns("90 × 60 × 150 mm")).toBe(`${LRI}90 × 60 × 150 mm${PDI}`);
    expect(isolateLtrRuns("0.42 mm")).toBe(`${LRI}0.42 mm${PDI}`);
    expect(isolateLtrRuns("20–400 mm")).toBe(`${LRI}20–400 mm${PDI}`);
    expect(isolateLtrRuns("فرخ 315 × 312 mm")).toBe(`فرخ ${LRI}315 × 312 mm${PDI}`);
    expect(isolateLtrRuns("المقاس (707 × 500 mm)")).toBe(`المقاس (${LRI}707 × 500 mm${PDI})`);
    expect(isolateLtrRuns("B2 (707 × 500 mm)")).toBe("B2 (707 × 500 mm)");
  });

  it("leaves plain numbers, codes and words alone", () => {
    expect(isolateLtrRuns("13")).toBe("13");
    expect(isolateLtrRuns("ECMA A20.20.03.01")).toBe("ECMA A20.20.03.01");
    expect(isolateLtrRuns("EAN-13")).toBe("EAN-13");
    expect(isolateLtrRuns("60 inside")).toBe("60 inside");
    expect(isolateLtrRuns("عرض 100 هيكلًا")).toBe("عرض 100 هيكلًا");
    // A run after a Latin word already reads left to right; isolating it would move it.
    expect(isolateLtrRuns("SBS 350 gsm")).toBe("SBS 350 gsm");
    expect(isolateLtrRuns("SBS 350 gsm · 0.42 mm")).toBe("SBS 350 gsm · 0.42 mm");
    expect(isolateLtrRuns("E-flute 1.6 mm ببطانة بيضاء")).toBe("E-flute 1.6 mm ببطانة بيضاء");
    expect(isolateLtrRuns("كرافت 350 gsm")).toBe(`كرافت ${LRI}350 gsm${PDI}`);
  });

  it("does not wrap twice", () => {
    const once = isolateLtrRuns("90 × 60 mm");
    expect(isolateLtrRuns(once)).toBe(once);
  });
});

describe("translateToArabic", () => {
  it("translates each item of a · list instead of swallowing it in one pattern", () => {
    const out = translateToArabic("setup per layout · press cost per sheet · Reverse tuck end stock per sheet");
    expect(out).toBe("ضبط لكل تخطيط · تكلفة الطباعة لكل ورقة · سعر الكرتون لكل ورقة (علبة بطرف مطوي معكوس)");
  });

  it("translates a fragment that starts with a separator", () => {
    expect(translateToArabic(" · 315 × 312 mm blank · Kraft 350 gsm")).toBe(" · فرخ 315 × 312 mm · كرافت 350 gsm");
  });

  it("translates comma lists only when every item is known", () => {
    expect(translateToArabic("Production route, White ink requirement")).toBe(
      `${AR_PHRASES["Production route"]}، متطلب الحبر الأبيض`,
    );
    expect(translateToArabic("Production route, something unknown")).toBeNull();
  });

  it("translates dimension validation messages with their label", () => {
    expect(translateToArabic("Length must be between 20 and 400 mm")).toBe("يجب أن يكون الطول بين 20 و400 mm");
    expect(translateToArabic("Band height must be between 10 and 80 mm")).toBe("يجب أن يكون ارتفاع الشريط بين 10 و80 mm");
  });

  it("uses Arabic plural forms for board counts", () => {
    expect(translateToArabic("1 board")).toBe("نوع كرتون واحد");
    expect(translateToArabic("2 boards")).toBe("نوعان من الكرتون");
    expect(translateToArabic("6 boards")).toBe("6 أنواع كرتون");
    expect(translateToArabic("12 boards")).toBe("12 نوعًا من الكرتون");
  });

  it("translates names inside labels and captions", () => {
    expect(translateToArabic("Front wall")).toBe("الجدار الأمامي");
    expect(translateToArabic("Wall 7")).toBe("الجدار 7");
    expect(translateToArabic("on panel “Front wall”")).toBe("على الوجه «الجدار الأمامي»");
    expect(translateToArabic("matching “pizza”")).toBe("تطابق «pizza»");
    expect(translateToArabic("EAN-13 barcode for 5901234123457")).toBe("باركود EAN-13 للقيمة 5901234123457");
  });

  it("uses تكسير, the print-shop word, for crease", () => {
    expect(translateToArabic("Crease")).toBe("تكسير");
    for (const value of Object.values(AR_PHRASES)) expect(value).not.toContain("تجعيد");
  });

  it("covers every panel name and dimension label in the catalog", () => {
    const missing = new Set<string>();
    for (const s of STRUCTURES) {
      for (const key of ["L", "W", "H"] as const) {
        if (!translateToArabic(s.dims[key].label)) missing.add(s.dims[key].label);
      }
      for (const p of defaultDieline(s).panels) {
        if (!translateToArabic(p.name)) missing.add(p.name);
      }
    }
    expect([...missing]).toEqual([]);
  });
});

describe("defaultProjectName", () => {
  it("names new projects in the interface language", () => {
    expect(defaultProjectName("en")).toBe("New packaging project");
    expect(defaultProjectName("ar")).toBe("مشروع تغليف جديد");
    expect(defaultProjectName("en", "Mailer box")).toBe("Mailer box project");
    expect(defaultProjectName("ar", "Mailer box")).toMatch(/^مشروع /);
  });
  it("translates the catalog result line as one sentence with Arabic plurals", () => {
    expect(translateToArabic("Showing 1 structure")).toBe("عرض هيكل واحد");
    expect(translateToArabic("Showing 6 structures")).toBe("عرض 6 هياكل");
    expect(translateToArabic("Showing 100 structures")).toBe("عرض 100 هيكلًا");
    expect(translateToArabic("Showing 1 structure matching “pizza”")).toBe("عرض هيكل واحد تطابق «pizza»");
  });

  it("translates the structure name inside cost inputs and the handoff ink limit", () => {
    expect(translateToArabic("Reverse tuck end stock per sheet")).toBe(
      `سعر الكرتون لكل ورقة (${AR_PHRASES["Reverse tuck end"]})`,
    );
    expect(translateToArabic("Total ink limit")).toBe("حد الحبر الكلي");
  });
  it("translates a structure page title and keeps its code", () => {
    expect(translateToArabic("Reverse tuck end (ECMA A20.20.03.01)")).toBe(
      `${AR_PHRASES["Reverse tuck end"]} (ECMA A20.20.03.01)`,
    );
    expect(translateToArabic("Unknown thing (ECMA A1)")).toBe("Unknown thing (ECMA A1)");
    // an already translated title is left alone, so translating twice cannot loop
    expect(translateToArabic(`${AR_PHRASES["Reverse tuck end"]} (ECMA A20.20.03.01)`)).toBeNull();
  });
});
