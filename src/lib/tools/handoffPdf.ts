import type { PDFFont } from "pdf-lib";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const BODY = 8.8;

const CHAR_MAP: Record<string, string> = {
  "\u00a0": " ",
  "\u2013": "-",
  "\u2014": "-",
  "\u2018": "'",
  "\u2019": "'",
  "\u201c": '"',
  "\u201d": '"',
  "\u2022": "*",
  "\u2026": "...",
  "\u2192": "->",
};

function pdfSafe(value: string): string {
  let out = "";
  for (const ch of value) {
    if (CHAR_MAP[ch] !== undefined) {
      out += CHAR_MAP[ch];
      continue;
    }
    const code = ch.codePointAt(0) ?? 0;
    if (code === 9) out += "    ";
    else if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) out += ch;
    else out += "?";
  }
  return out;
}

function wrapLine(line: string, font: PDFFont, size: number, maxWidth: number): string[] {
  if (!line.trim()) return [""];
  const words = line.trim().split(/\s+/);
  const out: string[] = [];
  let current = "";
  const fits = (value: string) => font.widthOfTextAtSize(value, size) <= maxWidth;
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (fits(candidate)) {
      current = candidate;
      continue;
    }
    if (current) {
      out.push(current);
      current = "";
    }
    if (fits(word)) {
      current = word;
      continue;
    }
    let rest = word;
    while (rest && !fits(rest)) {
      let cut = rest.length;
      while (cut > 1 && !fits(rest.slice(0, cut))) cut--;
      out.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    current = rest;
  }
  if (current || out.length === 0) out.push(current);
  return out;
}

export async function buildHandoffPdf(text: string, title = "Production handoff report"): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.1, 0.16);
  const brand = rgb(0.24, 0.16, 0.6);
  const muted = rgb(0.42, 0.44, 0.52);
  const danger = rgb(0.65, 0.15, 0.13);
  const warning = rgb(0.6, 0.36, 0.05);

  let page = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;
  const maxWidth = PAGE_W - MARGIN * 2;
  const lines = text.split("\n");
  const firstText = lines.findIndex((line) => line.trim().length > 0);

  const ensure = (needed: number) => {
    if (y - needed >= MARGIN + 18) return;
    page = doc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
  };

  for (let index = 0; index < lines.length; index++) {
    const safe = pdfSafe(lines[index]);
    if (!safe.trim()) {
      y -= 6;
      continue;
    }
    let font: PDFFont = regular;
    let size = BODY;
    let color = ink;
    let gap = 1.6;
    if (index === firstText) {
      font = bold;
      size = 13.5;
      color = brand;
      gap = 7;
    } else if (/^\[\d+\]/.test(safe)) {
      font = bold;
      size = 10.2;
      color = brand;
      gap = 4;
    } else if (/^={5,}$/.test(safe)) {
      size = 7.5;
      color = muted;
      gap = 5;
    } else if (safe.startsWith("[NOT GENERATED]") || safe.startsWith("[NOT CALCULATED]") || safe.startsWith("[ERROR]")) {
      color = danger;
    } else if (safe.startsWith("[WARNING]") || safe.startsWith("[PARTIAL]") || safe.startsWith("[REVIEW]")) {
      color = warning;
    } else if (safe.startsWith("[REQUIRED]") || safe.startsWith("Readiness:")) {
      font = bold;
      color = brand;
    }
    const leading = size * 1.38;
    const wrapped = wrapLine(safe, font, size, maxWidth);
    for (let part = 0; part < wrapped.length; part++) {
      ensure(leading);
      page.drawText(wrapped[part], { x: MARGIN, y: y - size, size, font, color });
      y -= leading;
    }
    y -= gap;
  }

  const pages = doc.getPages();
  pages.forEach((p, index) => {
    const label = `CreaseOS - production handoff - page ${index + 1} of ${pages.length}`;
    const width = regular.widthOfTextAtSize(label, 7);
    p.drawText(label, { x: (PAGE_W - width) / 2, y: 24, size: 7, font: regular, color: muted });
  });

  doc.setTitle(title);
  doc.setSubject("Production handoff report - not a PDF/X or press-ready file");
  doc.setCreator("CreaseOS");
  return doc.save();
}
