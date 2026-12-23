import { fmt } from "./dieline";
import { flatPaths } from "./svg";
import type { Dieline, Vec2 } from "./types";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function dielineToSvg(d: Dieline): string {
  const g = flatPaths(d);
  const title = escapeXml(
    `${d.styleName} (${d.code}) — ${fmt(d.dims.L)} × ${fmt(d.dims.W)} × ${fmt(d.dims.H)} mm inside · ${d.board.name} ${fmt(d.board.caliper, 2)} mm`,
  );
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${g.width}mm" height="${g.height}mm" viewBox="0 0 ${g.width} ${g.height}">`,
    `<title>${title}</title>`,
    `<desc>Cut lines: red, solid. Crease lines: blue, dashed. Units: mm.</desc>`,
    `<g transform="${g.transform}">`,
    `<path d="${g.cutPath}" fill="#f7f3ff" fill-rule="evenodd" stroke="#dc2626" stroke-width="0.6" stroke-linejoin="round"/>`,
    `<path d="${g.creasePath}" fill="none" stroke="#2563eb" stroke-width="0.45" stroke-dasharray="3 2"/>`,
    `</g>`,
    `</svg>`,
    "",
  ].join("\n");
}

const dxfNum = (v: number) => String(Math.round(v * 1000) / 1000);

export function dielineToDxf(d: Dieline): string {
  const lines: string[] = [];
  const push = (...items: (string | number)[]) => {
    for (const item of items) lines.push(String(item));
  };

  push("0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1009", "9", "$INSUNITS", "70", 4, "0", "ENDSEC");
  push("0", "SECTION", "2", "TABLES", "0", "TABLE", "2", "LAYER", "70", 2);
  push("0", "LAYER", "2", "CUT", "70", 0, "62", 1, "6", "CONTINUOUS");
  push("0", "LAYER", "2", "CREASE", "70", 0, "62", 5, "6", "DASHED");
  push("0", "ENDTAB", "0", "ENDSEC");
  push("0", "SECTION", "2", "ENTITIES");

  const line = (a: Vec2, b: Vec2, layer: "CUT" | "CREASE") => {
    push(
      "0", "LINE", "8", layer,
      "10", dxfNum(a[0]), "20", dxfNum(a[1]), "30", 0,
      "11", dxfNum(b[0]), "21", dxfNum(b[1]), "31", 0,
    );
  };

  for (const ring of d.outline) {
    for (let i = 0; i < ring.length; i++) line(ring[i], ring[(i + 1) % ring.length], "CUT");
  }
  for (const [a, b] of d.creases) line(a, b, "CREASE");

  push("0", "ENDSEC", "0", "EOF");
  return lines.join("\n") + "\n";
}

export async function dielineToPdf(d: Dieline): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mm = 72 / 25.4;
  const margin = 12;
  const header = 18;
  const { bbox } = d;

  const pageW = Math.max(bbox.width + 2 * margin, 60) * mm;
  const pageH = Math.max(bbox.height + header + 2 * margin, 60) * mm;
  const page = doc.addPage([pageW, pageH]);

  const X = (x: number) => (x - bbox.minX + margin) * mm;
  const Y = (y: number) => (y - bbox.minY + margin) * mm;
  const cut = rgb(0.86, 0.15, 0.15);
  const crease = rgb(0.15, 0.39, 0.92);
  const ink = rgb(0.12, 0.1, 0.2);

  for (const ring of d.outline) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      page.drawLine({
        start: { x: X(a[0]), y: Y(a[1]) },
        end: { x: X(b[0]), y: Y(b[1]) },
        thickness: 0.6,
        color: cut,
      });
    }
  }

  for (const [a, b] of d.creases) {
    page.drawLine({
      start: { x: X(a[0]), y: Y(a[1]) },
      end: { x: X(b[0]), y: Y(b[1]) },
      thickness: 0.45,
      color: crease,
      dashArray: [3, 2],
      dashPhase: 0,
    });
  }

  const title = `${d.styleName} (${d.code})`;
  const sub =
    `Blank ${fmt(bbox.width)} x ${fmt(bbox.height)} mm  ·  ` +
    `Inside ${fmt(d.dims.L)} x ${fmt(d.dims.W)} x ${fmt(d.dims.H)} mm  ·  ` +
    `${d.board.name} (${fmt(d.board.caliper, 2)} mm)  ·  units: mm`;
  const labelX = margin * mm;
  const titleY = pageH - 9.5 * mm;
  page.drawText(title, { x: labelX, y: titleY, size: 11, font: bold, color: ink });
  page.drawText(sub, { x: labelX, y: titleY - 4.4 * mm, size: 7.5, font, color: ink });

  return doc.save();
}
