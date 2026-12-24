import { describe, expect, it } from "vitest";
import { STRUCTURES, defaultDieline } from "../../engine";
import { foldMatrices } from "../../engine/fold";
import type { Dieline } from "../../engine/types";
import { AR_PHRASES } from "../../i18n/ar";
import { buildBarcodeDrawing } from "../../tools/barcode";
import { TEXT_FONTS, estimateText, targetBoxes, type ArtworkLayer } from "../../tools/layers";
import {
  BRANDS,
  ILLUSTRATION_IDS,
  PATTERN_IDS,
  SAFE_MARGIN_MM,
  analyzeFaces,
  dressDieline,
  getBrand,
  illustrationSvg,
  logoSvg,
  patternSvg,
  pickBrand,
  rectInsideOutline,
  sampleGtin,
} from "..";

/** Checks that an SVG string is well-formed XML: balanced tags, quoted attributes, escaped text. */
function wellFormed(svg: string): boolean {
  const stack: string[] = [];
  const re = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|<!--[\s\S]*?-->|([^<]+)/g;
  let pos = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg))) {
    if (m.index !== pos) return false;
    pos = re.lastIndex;
    if (m[5] !== undefined) {
      if (/&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(m[5])) return false;
      continue;
    }
    if (!m[2]) continue;
    if (m[1]) {
      if (stack.pop() !== m[2]) return false;
    } else if (!m[4]) stack.push(m[2]);
  }
  return pos === svg.length && stack.length === 0 && svg.startsWith("<svg");
}

function decodeSvg(src: string): string {
  const [head, body] = src.split(",");
  expect(head).toBe("data:image/svg+xml;charset=utf-8");
  return decodeURIComponent(body);
}

/** Page-space rectangle a layer covers once rotated (quarter turns only). */
function coveredRect(l: ArtworkLayer) {
  const quarter = Math.round(((((l.angle % 360) + 360) % 360) / 90)) % 4;
  const cx = l.x + l.w / 2;
  const cy = l.y + l.h / 2;
  const w = quarter % 2 ? l.h : l.w;
  const h = quarter % 2 ? l.w : l.h;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

function localOutline(d: Dieline, panelId: string): { poly: [number, number][]; holes: [number, number][][] } {
  const boxes = targetBoxes(d);
  const box = boxes.panels.get(panelId)!;
  const p = d.panels.find((q) => q.id === panelId)!;
  const toLocal = (ring: [number, number][]) =>
    ring.map(([x, y]) => [x - d.bbox.minX - box.x, d.bbox.maxY - y - box.y] as [number, number]);
  return { poly: toLocal(p.polygon), holes: (p.holes ?? []).map(toLocal) };
}

const dressed = STRUCTURES.map((s) => {
  const d = defaultDieline(s);
  const brand = pickBrand(s);
  return { s, d, brand, layers: dressDieline(d, brand) };
});

describe("sample brands", () => {
  it("has at least 12 brands with unique ids and complete fields", () => {
    expect(BRANDS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(BRANDS.map((b) => b.id)).size).toBe(BRANDS.length);
    const fonts = new Set(TEXT_FONTS.map((f) => f.id));
    for (const b of BRANDS) {
      expect(fonts.has(b.font)).toBe(true);
      expect(fonts.has(b.bodyFont)).toBe(true);
      for (const c of Object.values(b.palette)) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      expect(b.patterns.length).toBeGreaterThan(0);
      expect(b.illustrations.length).toBeGreaterThan(0);
      expect(b.url).toMatch(/^https:\/\/[a-z]+\.example(\/|$)/);
      expect(b.gtinBase).toMatch(/^\d{5}$/);
      expect(getBrand(b.id)).toBe(b);
    }
  });

  it("has Arabic for the industries, taglines and layer names shown in the Studio", () => {
    for (const b of BRANDS) {
      expect(AR_PHRASES[b.industry], b.industry).toBeTruthy();
      if (b.dir === "ltr") expect(AR_PHRASES[b.tagline], b.tagline).toBeTruthy();
    }
    const names = new Set(dressed.flatMap((x) => x.layers.map((l) => l.name)));
    for (const n of names) expect(AR_PHRASES[n], n).toBeTruthy();
  });

  it("includes a brand written in Arabic script", () => {
    const ar = BRANDS.filter((b) => /[\u0600-\u06ff]/.test(b.name) && /[\u0600-\u06ff]/.test(b.tagline));
    expect(ar.length).toBeGreaterThan(0);
    expect(ar.every((b) => b.dir === "rtl")).toBe(true);
  });

  it("only names structures that exist", () => {
    const ids = new Set(STRUCTURES.map((s) => s.id));
    for (const b of BRANDS) for (const id of b.structures) expect(ids.has(id), `${b.id}: ${id}`).toBe(true);
  });

  it("picks a suitable brand deterministically", () => {
    for (const s of STRUCTURES) {
      const a = pickBrand(s);
      expect(pickBrand(s)).toBe(a);
      const anyFits = BRANDS.some((b) => b.categories.includes(s.category));
      expect(a.structures.includes(s.id) || a.categories.includes(s.category) || !anyFits, s.id).toBe(true);
    }
    expect(pickBrand({ id: "pizza-box", category: "food" }).id).toBe("crust-comet");
    expect(pickBrand({ id: "burger-clamshell", category: "food" }).id).toBe("bunderbolt");
  });

  it("makes valid restricted-circulation EAN-13 numbers", () => {
    for (const b of BRANDS) {
      const gtin = sampleGtin(b, "reverse-tuck-end");
      expect(gtin).toMatch(/^20\d{11}$/);
      const built = buildBarcodeDrawing({
        symbology: "ean13",
        value: gtin,
        magnification: 100,
        moduleWidth: 0.33,
        barHeight: 22.85,
        quietZone: "standard",
        quietModules: 10,
        bwr: 0,
        bearerBars: false,
        mod43: false,
        extended: false,
        barsColor: "#000",
        bgColor: "#fff",
        transparent: false,
        showDigits: true,
        lightMargin: false,
      });
      expect(built.ok).toBe(true);
    }
  });
});

describe("motifs", () => {
  const pal = BRANDS[0].palette;
  it("draws every pattern as well-formed SVG, the same each time", () => {
    for (const id of PATTERN_IDS) {
      const opts = { seed: "t", tile: 20, offsetX: 13, offsetY: 7 };
      const svg = patternSvg(id, 90, 150, { bg: pal.base, fg: [pal.accent, pal.accent2, pal.accent3] }, opts);
      expect(wellFormed(svg), id).toBe(true);
      expect(patternSvg(id, 90, 150, { bg: pal.base, fg: [pal.accent, pal.accent2, pal.accent3] }, opts)).toBe(svg);
      const clipped = patternSvg(id, 40, 30, { bg: pal.base, fg: [pal.accent] }, { ...opts, outline: [[[0, 0], [40, 0], [20, 30]]] });
      expect(wellFormed(clipped), `${id} outline`).toBe(true);
    }
  });

  it("draws every illustration and logo as well-formed SVG", () => {
    for (const id of ILLUSTRATION_IDS) expect(wellFormed(illustrationSvg(id, pal, "seed")), id).toBe(true);
    for (const b of BRANDS) {
      const svg = logoSvg(b.logo, b.palette, b.font, b.palette.base, b.palette.paper, b.id);
      expect(wellFormed(svg), b.id).toBe(true);
    }
  });
});

describe("dressDieline", () => {
  it("dresses every structure in the catalogue", () => {
    expect(dressed.length).toBe(STRUCTURES.length);
    for (const { s, layers } of dressed) expect(layers.length, s.id).toBeGreaterThan(0);
  });

  it("puts every layer on an existing panel with finite geometry and unique ids", () => {
    for (const { s, d, layers } of dressed) {
      const panelIds = new Set(d.panels.map((p) => p.id));
      expect(new Set(layers.map((l) => l.id)).size, s.id).toBe(layers.length);
      for (const l of layers) {
        expect(l.panelId === null || panelIds.has(l.panelId), `${s.id} ${l.name}`).toBe(true);
        for (const v of [l.x, l.y, l.w, l.h, l.angle, l.opacity]) expect(Number.isFinite(v), `${s.id} ${l.name}`).toBe(true);
        expect(l.w > 0 && l.h > 0, `${s.id} ${l.name}`).toBe(true);
        expect(l.angle % 90, `${s.id} ${l.name}`).toBe(0);
      }
    }
  });

  it("keeps text, barcodes and QR codes inside their panel and its safe margin", () => {
    for (const { s, d, layers } of dressed) {
      const boxes = targetBoxes(d);
      for (const l of layers) {
        if (l.kind !== "text" && l.kind !== "barcode" && l.kind !== "qr") continue;
        const box = boxes.panels.get(l.panelId!)!;
        const r = coveredRect(l);
        const tag = `${s.id} ${l.panelId} ${l.name}`;
        const m = SAFE_MARGIN_MM - 0.05;
        expect(r.x >= m && r.y >= m && r.x + r.w <= box.w - m && r.y + r.h <= box.h - m, tag).toBe(true);
        const { poly, holes } = localOutline(d, l.panelId!);
        expect(rectInsideOutline(r, poly, holes), tag).toBe(true);
      }
    }
  });

  it("sizes text so the Studio's estimate fits its box", () => {
    for (const { s, layers } of dressed) {
      for (const l of layers) {
        if (l.kind !== "text") continue;
        const text = l.uppercase ? l.text.toUpperCase() : l.text;
        const est = estimateText(text, l.fontSize, l.fontWeight, l.trackingEm, l.leading, l.w);
        expect(est.overflow, `${s.id} ${l.name}`).toBe(false);
        expect(est.heightMm, `${s.id} ${l.name}`).toBeLessThanOrEqual(l.h + 0.5);
        expect(l.fontSize, `${s.id} ${l.name}`).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it("covers every wall, lid, top and bottom panel edge to edge", () => {
    for (const { s, d, layers } of dressed) {
      const boxes = targetBoxes(d);
      for (const p of d.panels) {
        if (!["wall", "lid", "top", "bottom"].includes(p.role)) continue;
        const box = boxes.panels.get(p.id)!;
        if (box.w <= 0 || box.h <= 0) continue;
        const cover = layers.some(
          (l) =>
            l.panelId === p.id &&
            (l.kind === "rect" || l.kind === "image") &&
            l.angle === 0 &&
            l.x <= 0.01 &&
            l.y <= 0.01 &&
            l.x + l.w >= box.w - 0.01 &&
            l.y + l.h >= box.h - 0.01,
        );
        expect(cover, `${s.id} ${p.id}`).toBe(true);
      }
    }
  });

  it("gives each pack one main face, and an info face with a valid barcode where there is room", () => {
    let withBarcode = 0;
    for (const { s, d, layers } of dressed) {
      const faces = analyzeFaces(d);
      expect(faces.filter((f) => f.role === "main").length, s.id).toBe(1);
      for (const l of layers) {
        if (l.kind !== "barcode") continue;
        withBarcode++;
        const built = buildBarcodeDrawing({ ...l.options, value: l.data });
        expect(built.ok, s.id).toBe(true);
        if (built.ok) {
          expect(Math.abs(built.drawing.widthMm - l.w), s.id).toBeLessThan(0.05);
          expect(Math.abs(built.drawing.heightMm - l.h), s.id).toBeLessThan(0.05);
        }
      }
    }
    expect(withBarcode).toBeGreaterThan(STRUCTURES.length * 0.7);
  });

  it("embeds well-formed SVG images", () => {
    for (const { s, layers } of dressed.slice(0, 40)) {
      for (const l of layers) if (l.kind === "image") expect(wellFormed(decodeSvg(l.src)), `${s.id} ${l.name}`).toBe(true);
    }
  });

  it("is deterministic", () => {
    for (const { s, d, brand, layers } of dressed.slice(0, 30)) {
      expect(JSON.stringify(dressDieline(d, brand)), s.id).toBe(JSON.stringify(layers));
    }
  });

  it("dresses every structure with every brand without failing", () => {
    for (const b of BRANDS) {
      for (const s of STRUCTURES.filter((_, i) => i % 7 === BRANDS.indexOf(b) % 7)) {
        expect(() => dressDieline(defaultDieline(s), b), `${b.id} ${s.id}`).not.toThrow();
      }
    }
  });

  it("reads upright on the folded walls of a tuck-end carton and a mailer", () => {
    for (const id of ["reverse-tuck-end", "mailer-box"]) {
      const d = defaultDieline(STRUCTURES.find((s) => s.id === id)!);
      const M = foldMatrices(d, 1);
      for (const f of analyzeFaces(d)) {
        if (f.orient !== "vertical") continue;
        const m = M.get(f.panelId)!;
        // The artwork's up direction on the blank, after the face's quarter turns, must point up (+z) once folded.
        const a = (f.quarter * Math.PI) / 2;
        const up = [Math.sin(a), Math.cos(a)];
        expect(m[2] * up[0] + m[6] * up[1], `${id} ${f.panelId}`).toBeGreaterThan(0.9);
      }
    }
  });

  it("dresses a container label as a wrap label", () => {
    const base = defaultDieline(STRUCTURES[0]);
    const label: Dieline = {
      ...base,
      styleId: "test-label",
      category: "container",
      panels: [{ id: "label", name: "Label", parent: null, hinge: null, polygon: [[0, 0], [220, 0], [220, 90], [0, 90]], foldDeg: 0, role: "wall", lift: 0 }],
      roots: [{ panelId: "label", target: null, flip: false }],
      bbox: { minX: 0, minY: 0, maxX: 220, maxY: 90, width: 220, height: 90 },
    };
    const layers = dressDieline(label, BRANDS[4]);
    expect(layers.some((l) => l.kind === "barcode")).toBe(true);
    expect(layers.some((l) => l.kind === "text" && l.name === "Brand name")).toBe(true);
    expect(layers.every((l) => l.panelId === "label")).toBe(true);
  });
});
