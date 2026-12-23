import { rasterizeSvg } from "@/lib/client/dom";
import type { LayoutResult, SheetSpec } from "@/lib/tools/nesting";

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const body = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bin = atob(body);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function printSvgToPdf(
  svg: string,
  widthMm: number,
  heightMm: number,
  opts: { dpi?: number; title?: string } = {},
): Promise<Uint8Array> {
  const dpi = opts.dpi ?? 300;
  const maxPx = 4600;
  const scale = Math.min(dpi / 25.4, maxPx / Math.max(widthMm, heightMm));
  const pxW = Math.max(1, Math.round(widthMm * scale));
  const pxH = Math.max(1, Math.round(heightMm * scale));
  const dataUrl = await rasterizeSvg(svg, pxW, pxH, "#ffffff");
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const png = await doc.embedPng(dataUrlToBytes(dataUrl));
  const pageW = widthMm * (72 / 25.4);
  const pageH = heightMm * (72 / 25.4);
  const page = doc.addPage([pageW, pageH]);
  page.drawImage(png, { x: 0, y: 0, width: pageW, height: pageH });
  if (opts.title) doc.setTitle(opts.title);
  return doc.save();
}

const num = (v: number) => String(Math.round(v * 100) / 100);

export function buildLayoutSvg(
  layout: LayoutResult,
  sheet: SheetSpec,
  title = "Press sheet layout",
): string {
  const pad = 18;
  const bw = layout.blankWidth;
  const bh = layout.blankHeight;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(sheet.width + 2 * pad)}mm" height="${num(sheet.height + 2 * pad)}mm" viewBox="${-pad} ${-pad} ${num(sheet.width + 2 * pad)} ${num(sheet.height + 2 * pad)}">`,
    `<title>${title}</title>`,
    `<rect x="${-pad}" y="${-pad}" width="${num(sheet.width + 2 * pad)}" height="${num(sheet.height + 2 * pad)}" fill="#ffffff"/>`,
    `<rect x="0" y="0" width="${num(sheet.width)}" height="${num(sheet.height)}" fill="#faf9fe" stroke="#6d28d9" stroke-width="0.8"/>`,
    `<rect x="${num(sheet.sides)}" y="${num(sheet.gripper)}" width="${num(Math.max(0, sheet.width - 2 * sheet.sides))}" height="${num(Math.max(0, sheet.height - sheet.gripper - sheet.tail))}" fill="none" stroke="#a78bfa" stroke-width="0.4" stroke-dasharray="4 3"/>`,
  ];
  layout.placements.forEach((p) => {
    const w = p.rotated ? bh : bw;
    const h = p.rotated ? bw : bh;
    parts.push(
      `<rect x="${num(p.x)}" y="${num(p.y)}" width="${num(w)}" height="${num(h)}" fill="#f1ecff" stroke="#6d28d9" stroke-width="0.5"/>`,
      `<line x1="${num(p.x)}" y1="${num(p.y)}" x2="${num(p.x + w)}" y2="${num(p.y + h)}" stroke="#ddd2fb" stroke-width="0.3"/>`,
      `<line x1="${num(p.x + w)}" y1="${num(p.y)}" x2="${num(p.x)}" y2="${num(p.y + h)}" stroke="#ddd2fb" stroke-width="0.3"/>`,
    );
  });
  parts.push(
    `<text x="0" y="${num(-5)}" font-family="Arial, sans-serif" font-size="6" fill="#17123a">${title} — ${layout.perSheet} up on ${num(sheet.width)} × ${num(sheet.height)} mm sheet, blank ${num(bw)} × ${num(bh)} mm</text>`,
    "</svg>",
    "",
  );
  return parts.join("\n");
}
