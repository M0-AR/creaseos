import { describe, expect, it } from "vitest";
import { buildBarcodeDrawing, defaultBarcodeOptions } from "../barcode";
import { importDieline, importedToDieline } from "../import";
import { STRUCTURES, defaultDieline, getStructure } from "../../engine";
import {
  BLEED_MODES,
  BRAND_SWATCHES,
  FIT_MODES,
  PRINT_PROCESSES,
  clampLayerPosition,
  defaultPanelId,
  effectiveDpi,
  estimateText,
  fitImage,
  hexToRgb,
  isLightColor,
  layerPageRect,
  mixHex,
  newBarcodeLayer,
  newImageLayer,
  newQrLayer,
  newRectLayer,
  newTextLayer,
  normalizeHex,
  readableTextColor,
  relativeLuminance,
  rgbToHex,
  runPrintChecks,
  summarizeChecks,
  targetBox,
  targetBoxes,
  type ArtworkLayer,
  type ImageLayer,
} from "../layers";

const TWO_PANEL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
  <rect x="0" y="0" width="200" height="100" fill="none" stroke="#e11d48" stroke-width="0.5"/>
  <line data-layer="CREASE" x1="100" y1="0" x2="100" y2="100" stroke="#2563eb" stroke-width="0.5"/>
</svg>`;

function makeDieline() {
  const res = importDieline("two.svg", TWO_PANEL_SVG, { units: "auto" });
  expect(res.issues.filter((i) => i.level === "error")).toHaveLength(0);
  expect(res.foldPlan?.panels).toHaveLength(2);
  return importedToDieline(res);
}

function close(actual: number, expected: number, tol = 0.01) {
  expect(Math.abs(actual - expected), `expected ${expected} ± ${tol}, got ${actual}`).toBeLessThanOrEqual(tol);
}

describe("layer factories", () => {
  it("gives every layer a unique id, prefix and a whole-blank target", () => {
    const ids = new Set<string>();
    const layers: ArtworkLayer[] = [
      newRectLayer(),
      newTextLayer(),
      newImageLayer("data:image/png;base64,AAAA", 800, 600),
      newBarcodeLayer("code128", "SKU-1"),
      newQrLayer("https://example.com"),
    ];
    for (const l of layers) {
      expect(ids.has(l.id)).toBe(false);
      ids.add(l.id);
      expect(l.id.startsWith(l.kind)).toBe(true);
      expect(l.panelId).toBeNull();
      expect(l.visible).toBe(true);
      expect(l.locked).toBe(false);
    }
    expect(ids.size).toBe(5);
    expect(newTextLayer().id).not.toBe(newTextLayer().id);
  });

  it("keeps image aspect ratio for the default box and syncs barcode options", () => {
    const image = newImageLayer("data:image/png;base64,AAAA", 800, 600);
    expect(image.w).toBe(50);
    close(image.h, 37.5);
    expect(image.fit).toBe("cover");
    expect(image.bleed).toBe("auto");

    const barcode = newBarcodeLayer("ean13", "4006381333931");
    expect(barcode.data).toBe("4006381333931");
    expect(barcode.options.value).toBe("4006381333931");
    expect(barcode.options.symbology).toBe("ean13");

    const qr = newQrLayer("hello");
    expect(qr.ecc).toBe("M");
    expect(qr.style.quietModules).toBe(4);
    expect(qr.w).toBe(25);
  });
});

describe("layout geometry", () => {
  it("builds page boxes for the whole blank and each panel", () => {
    const d = makeDieline();
    close(d.bbox.width, 200);
    close(d.bbox.height, 100);
    const boxes = targetBoxes(d);
    expect(boxes.blank).toEqual({ x: 0, y: 0, w: 200, h: 100 });
    expect(boxes.panels.size).toBe(2);
    const xs = [...boxes.panels.values()].map((b) => b.x).sort((a, b) => a - b);
    expect(xs).toEqual([0, 100]);
    for (const b of boxes.panels.values()) {
      close(b.w, 100);
      close(b.h, 100);
      close(b.y, 0);
    }
    expect(targetBox(boxes, null)).toEqual(boxes.blank);
    expect(targetBox(boxes, "missing")).toEqual(boxes.blank);
    const [firstId, firstBox] = [...boxes.panels.entries()][0];
    expect(targetBox(boxes, firstId)).toEqual(firstBox);
  });

  it("places layer rects in page space and adds the target origin", () => {
    const layer = newRectLayer({ x: 10, y: 5, w: 30, h: 20, angle: 15 });
    expect(layerPageRect(layer, { x: 0, y: 0, w: 200, h: 100 })).toEqual({
      x: 10,
      y: 5,
      w: 30,
      h: 20,
      cx: 25,
      cy: 15,
      angle: 15,
    });
    const onPanel = layerPageRect(layer, { x: 100, y: 0, w: 100, h: 100 });
    expect(onPanel.x).toBe(110);
    expect(onPanel.cx).toBe(125);
  });

  it("clamps positions inside the target box without shrinking oversize layers", () => {
    const box = { x: 0, y: 0, w: 100, h: 100 };
    expect(clampLayerPosition(newRectLayer({ x: 90, y: -5, w: 40, h: 30 }), box)).toEqual({ x: 60, y: 0 });
    expect(clampLayerPosition(newRectLayer({ x: -20, y: 200, w: 40, h: 30 }), box)).toEqual({ x: 0, y: 70 });
    expect(clampLayerPosition(newRectLayer({ x: 10, y: 10, w: 150, h: 30 }), box)).toEqual({ x: 0, y: 10 });
    expect(clampLayerPosition(newRectLayer({ x: -999, y: 10, w: 150, h: 30 }), box)).toEqual({ x: -50, y: 10 });
  });
});

describe("image fitting and dpi", () => {
  it("contains inside the box and centres the leftover space", () => {
    const wide = fitImage(200, 100, 100, 100, "contain");
    expect(wide).toEqual({ x: 0, y: 25, w: 100, h: 50, sx: 0, sy: 0, sw: 200, sh: 100 });
    const tall = fitImage(100, 200, 100, 100, "contain");
    expect(tall).toEqual({ x: 25, y: 0, w: 50, h: 100, sx: 0, sy: 0, sw: 100, sh: 200 });
  });

  it("covers the box and crops the longer side from the centre", () => {
    const wide = fitImage(200, 100, 100, 100, "cover");
    expect(wide).toEqual({ x: 0, y: 0, w: 100, h: 100, sx: 50, sy: 0, sw: 100, sh: 100 });
    const tall = fitImage(100, 200, 100, 100, "cover");
    expect(tall).toEqual({ x: 0, y: 0, w: 100, h: 100, sx: 0, sy: 50, sw: 100, sh: 100 });
    const matching = fitImage(400, 200, 100, 50, "cover");
    expect(matching.sw).toBe(400);
    expect(matching.sh).toBe(200);
    expect(matching.sx).toBe(0);
  });

  it("stretches to the box without cropping and survives empty inputs", () => {
    expect(fitImage(200, 100, 50, 80, "stretch")).toEqual({
      x: 0,
      y: 0,
      w: 50,
      h: 80,
      sx: 0,
      sy: 0,
      sw: 200,
      sh: 100,
    });
    expect(fitImage(0, 100, 50, 80, "cover")).toEqual({ x: 0, y: 0, w: 0, h: 0, sx: 0, sy: 0, sw: 0, sh: 0 });
    expect(fitImage(200, 100, 0, 80, "contain").w).toBe(0);
  });

  it("computes effective dpi from the placed size", () => {
    close(effectiveDpi(3000, 3000, 100, 100, "cover").dpi, 762, 0.5);
    const mixed = effectiveDpi(1000, 500, 100, 100, "cover");
    close(mixed.dpiX, 254, 0.5);
    close(mixed.dpiY, 127, 0.5);
    expect(mixed.dpi).toBe(mixed.dpiY);
    expect(effectiveDpi(100, 100, 0, 0, "cover").dpi).toBe(0);
  });
});

describe("text estimation", () => {
  it("measures a single line from character widths", () => {
    const em = (12 * 25.4) / 72;
    const est = estimateText("HELLO", 12, 700, 0, 1.2);
    expect(est.lines).toEqual(["HELLO"]);
    close(est.widthMm, 5 * 0.68 * em);
    close(est.heightMm, em * 1.2);
    expect(est.overflow).toBe(false);
  });

  it("adds tracking between characters and respects newlines", () => {
    const em = (12 * 25.4) / 72;
    const tracked = estimateText("AB", 12, 400, 0.1, 1);
    close(tracked.widthMm, (2 * 0.64 + 0.1) * em);
    const multi = estimateText("ONE\nTWO\nTHREE", 12, 700, 0, 1.5);
    expect(multi.lines).toEqual(["ONE", "TWO", "THREE"]);
    close(multi.heightMm, 3 * em * 1.5);
    const blank = estimateText("", 12, 400, 0, 1.2);
    expect(blank.lines).toEqual([""]);
    expect(blank.widthMm).toBe(0);
  });

  it("wraps words at the max width and flags overflow", () => {
    const em = (12 * 25.4) / 72;
    const wrapped = estimateText("hello world", 12, 400, 0, 1.2, 15);
    expect(wrapped.lines).toEqual(["hello", "world"]);
    expect(wrapped.overflow).toBe(false);
    close(wrapped.widthMm, (0.86 + 0.51 + 0.51 + 0.28 + 0.51) * em);
    close(wrapped.heightMm, 2 * em * 1.2);

    const cramped = estimateText("hello world", 12, 400, 0, 1.2, 5);
    expect(cramped.overflow).toBe(true);
    expect(cramped.lines).toEqual(["hello", "world"]);

    const tight = estimateText("hi all", 12, 400, 0, 1.2, 16);
    expect(tight.lines).toEqual(["hi all"]);
    expect(tight.overflow).toBe(false);
  });
});

describe("colours", () => {
  it("normalises hex values and converts to rgb", () => {
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
    expect(normalizeHex("4F46E5")).toBe("#4f46e5");
    expect(normalizeHex("  #fff ")).toBe("#ffffff");
    expect(normalizeHex("#12")).toBeNull();
    expect(normalizeHex("#gggggg")).toBeNull();
    expect(hexToRgb("#ffffff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexToRgb("nope")).toBeNull();
    expect(rgbToHex(255, 0, 128)).toBe("#ff0080");
    expect(rgbToHex(300, -5, 16.6)).toBe("#ff0011");
  });

  it("computes luminance, contrast picks and mixes", () => {
    close(relativeLuminance("#ffffff"), 1, 0.001);
    close(relativeLuminance("#000000"), 0, 0.001);
    expect(isLightColor("#ffffff")).toBe(true);
    expect(isLightColor("#111827")).toBe(false);
    expect(readableTextColor("#ffffff")).toBe("#111827");
    expect(readableTextColor("#000000")).toBe("#ffffff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mixHex("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixHex("#ffffff", "#000000", 9)).toBe("#000000");
  });

  it("ships valid brand swatches and finish lists", () => {
    expect(BRAND_SWATCHES.length).toBeGreaterThan(8);
    for (const s of BRAND_SWATCHES) expect(normalizeHex(s.hex)).toBe(s.hex);
    expect(FIT_MODES.map((m) => m.id)).toEqual(["contain", "cover", "stretch"]);
    expect(BLEED_MODES.map((m) => m.id)).toEqual(["auto", "mirror", "stretch", "soft", "solid"]);
    expect(PRINT_PROCESSES.some((p) => p.id === "offset")).toBe(true);
  });
});

describe("print checks", () => {
  const d = makeDieline();
  const boxes = targetBoxes(d);
  const panelIds = [...boxes.panels.keys()];
  const rightId = panelIds.find((id) => (boxes.panels.get(id)?.x ?? 0) > 50)!;
  const levels = (layers: ArtworkLayer[]) => runPrintChecks(d, layers).map((c) => `${c.level}:${c.id.split("-")[0]}`);
  const ids = (layers: ArtworkLayer[]) => runPrintChecks(d, layers).map((c) => c.id.split("-")[0]);

  it("reports an empty studio and ignores hidden layers", () => {
    const checks = runPrintChecks(d, []);
    expect(checks).toHaveLength(1);
    expect(checks[0].level).toBe("info");
    expect(checks[0].id).toBe("empty");
    expect(levels([newRectLayer({ visible: false })])).toEqual(["info:empty"]);
    expect(summarizeChecks(checks)).toEqual({ error: 0, warning: 0, info: 1, pass: 0 });
  });

  it("passes a well-placed text layer and warns about trim and overflow", () => {
    const good = newTextLayer({ x: 10, y: 10, w: 80, h: 20 });
    expect(runPrintChecks(d, [good])).toHaveLength(0);

    const early = newTextLayer({ x: 1, y: 10, w: 80, h: 20 });
    expect(ids([early])).toEqual(["safe"]);

    const overflowing = newTextLayer({
      x: 10,
      y: 10,
      w: 20,
      h: 10,
      text: "A considerably longer headline that cannot fit",
      fontSize: 30,
    });
    const checks = runPrintChecks(d, [overflowing]);
    expect(checks.some((c) => c.id.startsWith("text-overflow") && c.level === "warning")).toBe(true);

    const empty = newTextLayer({ x: 10, y: 10, w: 80, h: 20, text: "   " });
    expect(ids([empty])).toEqual(["empty"]);
  });

  it("targets a single panel for geometry checks", () => {
    const layer = newTextLayer({
      panelId: rightId,
      x: 10,
      y: 10,
      w: 60,
      h: 20,
      text: "Hi",
    });
    expect(runPrintChecks(d, [layer])).toHaveLength(0);
    const nearEdge = newTextLayer({ panelId: rightId, x: 1, y: 10, w: 60, h: 20, text: "Hi" });
    const checks = runPrintChecks(d, [nearEdge]);
    expect(checks).toHaveLength(1);
    expect(checks[0].id.startsWith("safe")).toBe(true);
    expect(checks[0].panelId).toBe(rightId);
    expect(checks[0].detail).toContain("Panel");
  });

  it("flags layers aimed at a panel that no longer exists", () => {
    const layer = newTextLayer({ panelId: "ghost", x: 10, y: 10, w: 60, h: 20, text: "Hi" });
    const checks = runPrintChecks(d, [layer]);
    expect(checks).toHaveLength(1);
    expect(checks[0].level).toBe("error");
    expect(checks[0].id).toMatch(/^missing-panel/);
    expect(checks[0].detail).toContain("whole blank");
  });

  it("checks image dpi, missing sources and bleed mode", () => {
    const low = newImageLayer("data:image/png;base64,AAAA", 500, 500, { w: 100, h: 100 });
    const lowChecks = runPrintChecks(d, [low]);
    expect(levels([low])).toContain("error:raster");
    expect(lowChecks.find((c) => c.id.startsWith("raster"))?.detail).toContain("127 dpi");

    const mid = newImageLayer("data:image/png;base64,AAAA", 1000, 1000, { x: 10, y: 10, w: 100, h: 80 });
    const midChecks = runPrintChecks(d, [mid]);
    expect(levels([mid])).toEqual(["warning:raster"]);
    expect(midChecks[0].detail).toContain("254 dpi");
    expect(midChecks[0].panelId).toBeNull();

    const good = newImageLayer("data:image/png;base64,AAAA", 4000, 4000, {
      x: 10,
      y: 10,
      w: 100,
      h: 80,
      bleed: "solid",
      solid: "#ff0000",
    });
    expect(levels([good])).toEqual(["pass:raster"]);

    const fullBleed: ImageLayer = newImageLayer("data:image/png;base64,AAAA", 4000, 4000, {
      x: 0,
      y: 0,
      w: 200,
      h: 100,
      bleed: "solid",
      solid: "#ff0000",
    });
    const bleedChecks = runPrintChecks(d, [fullBleed]);
    expect(ids([fullBleed])).toEqual(["raster", "bleed"]);
    expect(bleedChecks[1].detail).toContain("Solid colour");
    expect(bleedChecks[1].detail).toContain("#ff0000");
    expect(bleedChecks[1].detail).toContain("whole blank");

    const autoBleed = newImageLayer("data:image/png;base64,AAAA", 4000, 4000, { x: 100, y: 0, w: 100, h: 100 });
    expect(runPrintChecks(d, [autoBleed]).some((c) => c.id.startsWith("bleed") && c.detail.includes("Auto"))).toBe(true);

    const missing = newImageLayer("", 0, 0, { x: 10, y: 10, w: 50, h: 50 });
    const missingChecks = runPrintChecks(d, [missing]);
    expect(missingChecks).toHaveLength(1);
    expect(missingChecks[0].level).toBe("error");
    expect(missingChecks[0].id).toMatch(/^missing-image/);
  });

  it("checks QR data, scan size and safe margin", () => {
    const ok = newQrLayer("https://example.com", { x: 10, y: 10, w: 25, h: 25 });
    expect(runPrintChecks(d, [ok])).toHaveLength(0);

    const tiny = newQrLayer("https://example.com", { x: 10, y: 10, w: 10, h: 10 });
    const tinyChecks = runPrintChecks(d, [tiny]);
    expect(tinyChecks).toHaveLength(1);
    expect(tinyChecks[0].id).toMatch(/^qr-size/);
    expect(tinyChecks[0].detail).toContain("needs at least");

    const edge = newQrLayer("https://example.com", { x: 1, y: 10, w: 25, h: 25 });
    expect(ids([edge])).toEqual(["safe"]);

    const empty = newQrLayer("", { x: 10, y: 10, w: 25, h: 25 });
    expect(ids([empty])).toEqual(["qr"]);

    const long = newQrLayer("x".repeat(3000), { ecc: "H", x: 10, y: 10, w: 25, h: 25 });
    const longChecks = runPrintChecks(d, [long]);
    expect(longChecks).toHaveLength(1);
    expect(longChecks[0].level).toBe("error");
    expect(longChecks[0].id).toMatch(/^qr-long/);
    expect(longChecks[0].detail).toContain("3000 bytes");
  });

  it("validates barcodes and warns when the layer rescales them", () => {
    const built = buildBarcodeDrawing({ ...defaultBarcodeOptions("code128"), value: "SKU-1234" });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const naturalWidth = built.drawing.widthMm;
    expect(naturalWidth).toBeGreaterThan(20);

    const scaled = newBarcodeLayer("code128", "SKU-1234", { x: 10, y: 10, w: 40, h: 20 });
    expect(Math.abs(40 - naturalWidth)).toBeGreaterThan(1);
    const scaledChecks = runPrintChecks(d, [scaled]);
    expect(scaledChecks).toHaveLength(1);
    expect(scaledChecks[0].level).toBe("warning");
    expect(scaledChecks[0].id).toMatch(/^barcode-scale/);
    expect(scaledChecks[0].detail).toContain("CODE128");
    expect(scaledChecks[0].detail).toContain(`${naturalWidth.toFixed(1)} mm`);

    const natural = newBarcodeLayer("code128", "SKU-1234", { x: 10, y: 10, w: naturalWidth, h: 20 });
    expect(runPrintChecks(d, [natural])).toHaveLength(0);

    const invalid = newBarcodeLayer("ean13", "12345", { x: 10, y: 10, w: 40, h: 20 });
    const invalidChecks = runPrintChecks(d, [invalid]);
    expect(invalidChecks).toHaveLength(1);
    expect(invalidChecks[0].level).toBe("error");
    expect(invalidChecks[0].id).toMatch(/^barcode-invalid/);

    const stale = newBarcodeLayer("ean13", "4006381333931", { x: 10, y: 10, w: 40, h: 20 });
    stale.data = "12345";
    expect(runPrintChecks(d, [stale])[0].level).toBe("error");

    const edge = newBarcodeLayer("code128", "SKU-1234", { x: 1, y: 10, w: naturalWidth, h: 20 });
    expect(ids([edge])).toEqual(["safe"]);
  });

  it("sorts checks per layer and summarises counts", () => {
    const layers: ArtworkLayer[] = [
      newImageLayer("data:image/png;base64,AAAA", 4000, 4000, { x: 0, y: 0, w: 100, h: 100 }),
      newTextLayer({ x: 1, y: 10, w: 60, h: 20, text: "Hi" }),
      newBarcodeLayer("code39", "", { x: 10, y: 10, w: 40, h: 20 }),
    ];
    const checks = runPrintChecks(d, layers);
    expect(summarizeChecks(checks)).toEqual({
      error: 1,
      warning: 1,
      info: 1,
      pass: 1,
    });
  });
});

describe("default target panel for new layers", () => {
  it("picks the front wall of a reverse tuck end", () => {
    const d = defaultDieline(getStructure("reverse-tuck-end")!);
    const id = defaultPanelId(d);
    const panel = d.panels.find((p) => p.id === id)!;
    expect(panel.role).toBe("wall");
    // The chosen panel is as large as any wall on the blank.
    const box = targetBox(targetBoxes(d), id);
    for (const p of d.panels.filter((q) => q.role === "wall")) {
      const other = targetBox(targetBoxes(d), p.id);
      expect(box.w * box.h).toBeGreaterThanOrEqual(other.w * other.h - 1e-6);
    }
  });

  it("returns a real panel for every catalog structure", () => {
    for (const s of STRUCTURES) {
      const d = defaultDieline(s);
      const id = defaultPanelId(d);
      expect(id, s.id).not.toBeNull();
      expect(d.panels.some((p) => p.id === id), s.id).toBe(true);
    }
  });

  it("falls back to the largest panel on an imported blank without walls", () => {
    const d = makeDieline();
    expect(defaultPanelId(d)).not.toBeNull();
  });
});
