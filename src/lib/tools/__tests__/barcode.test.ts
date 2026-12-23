import { describe, expect, it } from "vitest";
import {
  buildBarcodeDrawing,
  barcodeToSvg,
  defaultBarcodeOptions,
  encodeBarcode,
  gtinCheckDigit,
  SYMBOLOGIES,
} from "../barcode";
import { createZip, crc32 } from "../zip";

describe("ZIP writer", () => {
  it("computes the standard CRC-32 check value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("writes a readable local header and central directory", () => {
    const zip = createZip([
      { name: "a.txt", data: "hello" },
      { name: "b.bin", data: new Uint8Array([1, 2, 3]) },
    ]);
    expect(zip[0]).toBe(0x50);
    expect(zip[1]).toBe(0x4b);
    const text = new TextDecoder("latin1").decode(zip);
    expect(text).toContain("a.txt");
    expect(text).toContain("b.bin");
    expect(text).toContain("hello");
  });
});

describe("barcode encoding", () => {
  it("exports metadata for all six symbologies", () => {
    expect(SYMBOLOGIES.map((s) => s.id)).toEqual(["ean13", "upca", "itf14", "code128", "code39", "itf"]);
  });

  it("computes GTIN check digits", () => {
    expect(gtinCheckDigit("590123412345")).toBe(7);
    expect(gtinCheckDigit("03600029145")).toBe(2);
    expect(gtinCheckDigit("000000000000")).toBe(0);
  });

  it("encodes EAN-13 with parity, guards and added check digit", () => {
    const r = encodeBarcode("ean13", "590123412345");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toBe("5901234123457");
    expect(r.bits).toHaveLength(95);
    expect(r.bits.startsWith("101")).toBe(true);
    expect(r.bits.endsWith("101")).toBe(true);
    expect(r.bits.slice(45, 50)).toBe("01010");
    expect(r.text.left).toBe("5901234");
    expect(r.text.right).toBe("123457");
    expect(r.guard).toBe("111" + "0".repeat(42) + "11111" + "0".repeat(42) + "111");
  });

  it("verifies EAN-13 and UPC-A check digits", () => {
    expect(encodeBarcode("ean13", "5901234123457").ok).toBe(true);
    expect(encodeBarcode("ean13", "5901234123458").ok).toBe(false);
    const upc = encodeBarcode("upca", "03600029145");
    expect(upc.ok).toBe(true);
    if (upc.ok) expect(upc.value).toBe("036000291452");
    expect(encodeBarcode("upca", "036000291452").ok).toBe(true);
    expect(encodeBarcode("upca", "036000291453").ok).toBe(false);
  });

  it("rejects wrong EAN-13 lengths and characters", () => {
    expect(encodeBarcode("ean13", "12345").ok).toBe(false);
    expect(encodeBarcode("ean13", "59012341234A").ok).toBe(false);
  });

  it("encodes ITF-14 and Interleaved 2 of 5", () => {
    const r = encodeBarcode("itf14", "1001234500001");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toHaveLength(14);
      expect(r.bits.startsWith("1010")).toBe(true);
      expect(r.bits.endsWith("11101")).toBe(true);
    }
    expect(encodeBarcode("itf", "1234").ok).toBe(true);
    expect(encodeBarcode("itf", "123").ok).toBe(false);
    expect(encodeBarcode("itf14", "10012345000017").ok).toBe(true);
  });

  it("encodes Code 128 with numeric compression and checksum", () => {
    const r = encodeBarcode("code128", "123456");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Start C (11) + 3 pairs (33) + checksum (11) + stop (13)
    expect(r.bits).toHaveLength(68);
    // Start C is pattern 211232 -> 11010011100
    expect(r.bits.startsWith("11010011100")).toBe(true);
    // Stop pattern 2331112
    expect(r.bits.endsWith("1100011101011")).toBe(true);
    const alpha = encodeBarcode("code128", "ABC-123");
    expect(alpha.ok).toBe(true);
    if (alpha.ok) {
      expect(alpha.bits.startsWith("11010010000")).toBe(true); // Start B
    }
    expect(encodeBarcode("code128", "café").ok).toBe(false);
  });

  it("encodes Code 39 with mod 43 and extended mode", () => {
    const r = encodeBarcode("code39", "CODE39");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.bits).toHaveLength(8 * 15 + 7);
      expect(r.bits.startsWith("100010111011101")).toBe(true); // leading *
    }
    expect(encodeBarcode("code39", "abc").ok).toBe(false);
    const ext = encodeBarcode("code39", "abc", { extended: true });
    expect(ext.ok).toBe(true);
    if (ext.ok) expect(ext.bits).not.toBe(r.ok ? r.bits : "");
    const mod = encodeBarcode("code39", "CODE39", { mod43: true });
    expect(mod.ok).toBe(true);
    if (mod.ok && r.ok) expect(mod.bits.length).toBe(r.bits.length + 16);
  });
});

describe("barcode drawing and exports", () => {
  it("builds a scaled drawing with quiet zone and text", () => {
    const opts = { ...defaultBarcodeOptions("ean13"), value: "590123412345", magnification: 100 };
    const res = buildBarcodeDrawing(opts);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const d = res.drawing;
    // 95 modules * 0.33 + (11 + 7) * 0.33 = 37.29 mm
    expect(d.widthMm).toBeCloseTo(37.29, 2);
    expect(d.rects.length).toBe(30);
    expect(d.texts).toHaveLength(3);
    expect(d.texts[1].text).toBe("901234");
    expect(d.texts[2].text).toBe("123457");
    const guardBar = d.rects[0];
    expect(guardBar.h).toBeCloseTo(d.barsHeightMm + 5 * 0.33, 3);
    const svg = barcodeToSvg(d);
    expect(svg).toContain("<svg");
    expect(svg).toContain('width="37.29mm"');
    expect(svg).toContain(">901234<");
    expect(svg).toContain(">123457<");
  });

  it("applies module width, quiet zone, colours and transparent backgrounds", () => {
    const opts = {
      ...defaultBarcodeOptions("code128"),
      value: "SKU-01",
      moduleWidth: 0.5,
      barHeight: 20,
      quietZone: "custom" as const,
      quietModules: 4,
      transparent: true,
      bgColor: "#000000",
      barsColor: "#ff0000",
    };
    const res = buildBarcodeDrawing(opts);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const svg = barcodeToSvg(res.drawing);
    expect(svg).not.toContain('fill="#000000"');
    expect(svg).toContain('fill="#ff0000"');
    const firstBar = res.drawing.rects[0];
    expect(firstBar.x).toBeCloseTo(4 * 0.5, 3);
  });

  it("adds bearer bars for ITF-14 and shrinks bars with BWR", () => {
    const res = buildBarcodeDrawing({
      ...defaultBarcodeOptions("itf14"),
      value: "1001234500001",
      moduleWidth: 0.635,
      bwr: 0.05,
      bearerBars: true,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.drawing.barsTopMm).toBeGreaterThan(1.5);
    // First two rects are the top and bottom bearer bars spanning the symbol.
    expect(res.drawing.rects[0].w).toBeGreaterThan(res.drawing.widthMm * 0.5);
    expect(res.drawing.rects[0].h).toBeLessThan(3);
  });

  it("returns readable errors for invalid input", () => {
    const res = buildBarcodeDrawing({ ...defaultBarcodeOptions("ean13"), value: "123" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/12 digits/);
  });
});
