import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  dataCodewords,
  encodeQr,
  maxByteCapacity,
  pickVersion,
  qrPayload,
  qrToSvg,
  defaultQrStyle,
  type QrMatrix,
} from "../qr";

function toPgm(m: QrMatrix, scale = 6, quiet = 4): Buffer {
  const n = (m.size + quiet * 2) * scale;
  const header = Buffer.from(`P5\n${n} ${n}\n255\n`, "ascii");
  const body = Buffer.alloc(n * n, 255);
  for (let y = 0; y < m.size; y++) {
    for (let x = 0; x < m.size; x++) {
      if (!m.modules[y][x]) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = (quiet + x) * scale + dx;
          const py = (quiet + y) * scale + dy;
          body[py * n + px] = 0;
        }
      }
    }
  }
  return Buffer.concat([header, body]);
}

function hasCv2(): boolean {
  try {
    execFileSync("python3", ["-c", "import cv2"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const cv = hasCv2();

describe("QR encoder", () => {
  it("matches known version capacities", () => {
    expect(dataCodewords(1, "L")).toBe(19);
    expect(dataCodewords(1, "M")).toBe(16);
    expect(dataCodewords(1, "Q")).toBe(13);
    expect(dataCodewords(1, "H")).toBe(9);
    expect(dataCodewords(10, "M")).toBe(216);
    expect(pickVersion(213, "M")).toBe(10);
    expect(pickVersion(214, "M")).toBe(11);
    expect(maxByteCapacity("L").bytes).toBe(2953);
    expect(pickVersion(17, "L")).toBe(1);
    expect(pickVersion(18, "L")).toBe(2);
  });

  it("grows version and size with payload", () => {
    const a = encodeQr("HELLO", "M");
    const b = encodeQr("x".repeat(500), "M");
    expect(a.version).toBe(1);
    expect(a.size).toBe(21);
    expect(b.version).toBeGreaterThan(10);
    expect(b.size).toBe(b.version * 4 + 17);
  });

  it("throws when data exceeds capacity", () => {
    expect(() => encodeQr("x".repeat(3000), "L")).toThrow(/too long/i);
  });

  it("builds payloads for every content type", () => {
    expect(qrPayload("link", { link: "example.com/a" })).toBe("https://example.com/a");
    expect(qrPayload("text", { text: "hi" })).toBe("hi");
    expect(qrPayload("wifi", { ssid: "Cafe", security: "WPA", password: "pw" })).toBe("WIFI:T:WPA;S:Cafe;P:pw;;");
    expect(qrPayload("contact", { name: "Ada Lovelace", email: "ada@example.com" })).toContain("FN:Ada Lovelace");
    expect(qrPayload("email", { email: "a@b.c", subject: "Hi" })).toBe("mailto:a@b.c?subject=Hi");
    expect(qrPayload("phone", { phone: "+1 555 0100" })).toBe("tel:+15550100");
    expect(qrPayload("gs1", { gtin: "9520123456788", lot: "ABC123" })).toBe(
      "https://id.gs1.org/01/09520123456788/10/ABC123",
    );
  });

  it("renders valid SVG with quiet zone", () => {
    const m = encodeQr("https://example.com", "M");
    const svg = qrToSvg(m, defaultQrStyle(), { widthMm: 40 });
    expect(svg).toContain("<svg");
    expect(svg).toContain('width="40mm"');
    expect(svg).toContain('fill="#111111"');
  });

  it.skipIf(!cv)("decodes with OpenCV across payloads and ECC levels", () => {
    const cases: { text: string; ecc: "L" | "M" | "Q" | "H" }[] = [
      { text: "HELLO WORLD", ecc: "M" },
      { text: "https://example.com/recipe?ref=pack", ecc: "M" },
      { text: "WIFI:T:WPA;S:CafeGuest;P:password123;;", ecc: "Q" },
      { text: "x".repeat(300), ecc: "H" },
      { text: "https://example.com/learn/qr-code-generator", ecc: "L" },
    ];
    for (const c of cases) {
      const m = encodeQr(c.text, c.ecc);
      const file = `/tmp/opencode/qr-test-${c.ecc}-${c.text.length}.pgm`;
      writeFileSync(file, toPgm(m));
      const out = execFileSync(
        "python3",
        [
          "-c",
          "import cv2,sys; img=cv2.imread(sys.argv[1],0); D=getattr(cv2,'QRCodeDetectorAruco',cv2.QRCodeDetector); d=D(); v,_,_=d.detectAndDecode(img); sys.stdout.write(v)",
          file,
        ],
        { encoding: "utf8" },
      );
      expect(out, `decode ${c.text.slice(0, 24)}`).toBe(c.text);
    }
  });
});
