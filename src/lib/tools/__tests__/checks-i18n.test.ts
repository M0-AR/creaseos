import { describe, expect, it } from "vitest";
import { BRANDS, dressDieline, pickBrand } from "../../art";
import { STRUCTURES, defaultDieline, getStructure } from "../../engine";
import { translateToArabic } from "../../i18n/ar";
import { isVectorImage, newTextLayer, runPrintChecks, type ArtworkLayer } from "../layers";

describe("Studio print checks on dressed packs", () => {
  it("never treats vector artwork as a low-resolution raster", () => {
    for (const s of STRUCTURES) {
      const d = defaultDieline(s);
      const checks = runPrintChecks(d, dressDieline(d, pickBrand(s)));
      expect(checks.filter((c) => c.id.startsWith("raster-")), s.id).toEqual([]);
    }
  });

  it("has Arabic for every check title and detail", () => {
    const missing = new Set<string>();
    for (const s of STRUCTURES) {
      const d = defaultDieline(s);
      for (const brand of [pickBrand(s), BRANDS[0]]) {
        for (const c of runPrintChecks(d, dressDieline(d, brand))) {
          if (!translateToArabic(c.title)) missing.add(c.title);
          const ar = translateToArabic(c.detail);
          if (!ar || /\bLayer\b/.test(ar)) missing.add(c.detail);
        }
      }
    }
    expect([...missing].slice(0, 10)).toEqual([]);
  });
});

describe("safe margin of rotated layers", () => {
  const d = defaultDieline(getStructure("reverse-tuck-end")!);
  const front = d.panels.find((p) => p.role === "wall")!;
  const text = (over: Partial<ArtworkLayer>): ArtworkLayer =>
    ({ ...newTextLayer({ panelId: front.id, text: "Name", fontSize: 8 }), ...over }) as ArtworkLayer;

  it("measures a turned text box by its rotated footprint", () => {
    // a 50 × 10 mm box near the left edge: unrotated it crosses the 3 mm margin, turned 90° it does not
    const layer = text({ x: 2, y: 40, w: 50, h: 10, angle: 90 });
    const safe = runPrintChecks(d, [layer]).filter((c) => c.id.startsWith("safe-"));
    expect(safe).toEqual([]);
    const flat = runPrintChecks(d, [{ ...layer, angle: 0 }]).filter((c) => c.id.startsWith("safe-"));
    expect(flat).toHaveLength(1);
  });

  it("recognises SVG images as vector", () => {
    expect(isVectorImage("data:image/svg+xml;utf8,<svg/>")).toBe(true);
    expect(isVectorImage("logo.svg?v=2")).toBe(true);
    expect(isVectorImage("data:image/png;base64,AAA")).toBe(false);
  });
});
