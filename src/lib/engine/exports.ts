import { fmt } from "./dieline";
import { MARK_STYLE, flatPaths } from "./svg";
import { MARK_KINDS, type Dieline, type MarkKind, type Vec2 } from "./types";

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
    `<desc>Cut lines: red, solid. Crease lines: blue, dashed.${MARK_KINDS.filter((k) => g.markPaths[k])
      .map((k) => ` ${MARK_STYLE[k].label}: ${MARK_STYLE[k].dash.join(" ")} dash.`)
      .join("")} Units: mm.</desc>`,
    `<g transform="${g.transform}">`,
    `<path id="Cutting" d="${g.cutPath}" fill="#f7f3ff" fill-rule="evenodd" stroke="#dc2626" stroke-width="0.6" stroke-linejoin="round"/>`,
    `<path id="Creasing" d="${g.creasePath}" fill="none" stroke="#2563eb" stroke-width="0.45" stroke-dasharray="3 2"/>`,
    ...MARK_KINDS.filter((k) => g.markPaths[k]).map(
      (k) =>
        `<path id="${MARK_STYLE[k].layer}" data-iso19593="${MARK_STYLE[k].iso}" d="${g.markPaths[k]}" fill="none" stroke="${MARK_STYLE[k].color}" stroke-width="0.5" stroke-dasharray="${MARK_STYLE[k].dash.join(" ")}"/>`,
    ),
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
  push("0", "SECTION", "2", "TABLES", "0", "TABLE", "2", "LAYER", "70", 2 + MARK_KINDS.filter((k) => d.marks.some((m) => m.kind === k)).length);
  push("0", "LAYER", "2", "CUT", "70", 0, "62", 1, "6", "CONTINUOUS");
  push("0", "LAYER", "2", "CREASE", "70", 0, "62", 5, "6", "DASHED");
  const markLayers = MARK_KINDS.filter((k) => d.marks.some((m) => m.kind === k));
  for (const k of markLayers) push("0", "LAYER", "2", MARK_STYLE[k].layer, "70", 0, "62", k === "reverse-crease" ? 4 : k === "partial-cut" ? 2 : 1, "6", "DASHED");
  push("0", "ENDTAB", "0", "ENDSEC");
  push("0", "SECTION", "2", "ENTITIES");

  const line = (a: Vec2, b: Vec2, layer: string) => {
    push(
      "0", "LINE", "8", layer,
      "10", dxfNum(a[0]), "20", dxfNum(a[1]), "30", 0,
      "11", dxfNum(b[0]), "21", dxfNum(b[1]), "31", 0,
    );
  };

  for (const ring of d.outline) {
    for (let i = 0; i < ring.length; i++) line(ring[i], ring[(i + 1) % ring.length], "CUT");
  }
  for (const [a, b] of d.cuts) line(a, b, "CUT");
  for (const [a, b] of d.creases) line(a, b, "CREASE");
  for (const m of d.marks) {
    for (let i = 1; i < m.points.length; i++) line(m.points[i - 1], m.points[i], MARK_STYLE[m.kind].layer);
  }

  push("0", "ENDSEC", "0", "EOF");
  return lines.join("\n") + "\n";
}

// ---------------------------------------------------------------------------
// CF2 (CFF2, "Common File Format" version 2): the plain-text die file that die makers, laser burners and sample
// tables read.
//
// Layout follows real CF2 files, e.g. the WineBottle_Die.cf2 sample in Aspose.CAD's examples
// (https://github.com/aspose-cad/Aspose.CAD-for-.NET/blob/master/Examples/Data/CFF/WineBottle_Die.cf2):
//   $BOF / V2 / ORDER ... END / MAIN,<name> / UM (mm) / LL,x,y / UR,x,y / SCALE,1,1 / records / END / SUB ... END / $EOF
// A line record is  L,<pointage>,<line type>,<aux>,<x1>,<y1>,<x2>,<y2>,<bridges>,<bridge width>
// (pointage = rule thickness in points; 2 pt is the usual cutting rule). Bridges are left to the die maker (0,0).
// A subroutine is drawn with  C,<name>,<x>,<y>,<angle>,<scale x>,<scale y>.
//
// Line type numbers: Kodak Prinergy "CFF2 line types" (https://workflowhelp.kodak.com/x/cYZaEg):
//   1 Cut, 2 Crease, 3 Perforation, 4 Score, 41 Zipper, ... The same page notes CAD tools can remap them, so the
//   mapping used here is the default one:
//   - outline rings and inside cuts -> 1 (cut)
//   - creases                       -> 2 (crease)
//   - perforations                  -> 3 (perforation)
//   - tear lines                    -> 41 (zipper, the perforated tear strip)
//   - partial cuts                  -> 4 (score: a rule that cuts part way into the board)
//   - reverse creases               -> 2 (crease) inside a subroutine named REVERSE_CREASE, because CF2 has no
//     separate reverse-crease number; the die maker sees them as their own group and sets the rule side.
// Geometry is moved so the lower-left corner of the blank is at 0,0 (CreaseOS is y-up, like CF2).
// ---------------------------------------------------------------------------

export const CF2_LINE_TYPES = { cut: 1, crease: 2, perforation: 3, score: 4, zipper: 41 } as const;

const CF2_MARK_TYPE: Record<Exclude<MarkKind, "reverse-crease">, number> = {
  perforation: CF2_LINE_TYPES.perforation,
  tear: CF2_LINE_TYPES.zipper,
  "partial-cut": CF2_LINE_TYPES.score,
};

const cf2Num = (v: number) => {
  const r = Math.round(v * 10000) / 10000;
  return String(Object.is(r, -0) ? 0 : r);
};

/** A CF2 name: letters, digits and underscores only, so it cannot break the comma-separated records. */
function cf2Name(value: string): string {
  return value.replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "DIELINE";
}

export function dielineToCf2(d: Dieline): string {
  const ox = d.bbox.minX;
  const oy = d.bbox.minY;
  const main: string[] = [];
  const reverse: string[] = [];
  const line = (out: string[], type: number, a: Vec2, b: Vec2) => {
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) return;
    out.push(
      `L,2,${type},0,${cf2Num(a[0] - ox)},${cf2Num(a[1] - oy)},${cf2Num(b[0] - ox)},${cf2Num(b[1] - oy)},0,0`,
    );
  };

  for (const ring of d.outline) {
    for (let i = 0; i < ring.length; i++) line(main, CF2_LINE_TYPES.cut, ring[i], ring[(i + 1) % ring.length]);
  }
  for (const [a, b] of d.cuts) line(main, CF2_LINE_TYPES.cut, a, b);
  for (const [a, b] of d.creases) line(main, CF2_LINE_TYPES.crease, a, b);
  for (const m of d.marks) {
    for (let i = 1; i < m.points.length; i++) {
      if (m.kind === "reverse-crease") line(reverse, CF2_LINE_TYPES.crease, m.points[i - 1], m.points[i]);
      else line(main, CF2_MARK_TYPE[m.kind], m.points[i - 1], m.points[i]);
    }
  }

  const name = cf2Name(`${d.code}_${d.styleId}`);
  const out = [
    "$BOF",
    "V2",
    "ORDER",
    "END",
    `MAIN,${name}`,
    "UM",
    "LL,0,0",
    `UR,${cf2Num(d.bbox.width)},${cf2Num(d.bbox.height)}`,
    "SCALE,1,1",
    ...main,
    ...(reverse.length > 0 ? ["C,REVERSE_CREASE,0,0,0,1,1"] : []),
    "END",
    ...(reverse.length > 0 ? ["SUB,REVERSE_CREASE", ...reverse, "END"] : []),
    "$EOF",
  ];
  return out.join("\r\n") + "\r\n";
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

  for (const [a, b] of d.cuts) {
    page.drawLine({ start: { x: X(a[0]), y: Y(a[1]) }, end: { x: X(b[0]), y: Y(b[1]) }, thickness: 0.6, color: cut });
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

  const hex = (c: string) => rgb(parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255);
  for (const m of d.marks) {
    const st = MARK_STYLE[m.kind];
    for (let i = 1; i < m.points.length; i++) {
      const a = m.points[i - 1];
      const b = m.points[i];
      page.drawLine({
        start: { x: X(a[0]), y: Y(a[1]) },
        end: { x: X(b[0]), y: Y(b[1]) },
        thickness: 0.5,
        color: hex(st.color),
        dashArray: st.dash.map((v) => v * mm * 0.5),
        dashPhase: 0,
      });
    }
  }

  const title = `${d.styleName} (${d.code})`;
  const sub =
    `Blank ${fmt(bbox.width)} x ${fmt(bbox.height)} mm  ·  ` +
    `Inside ${fmt(d.dims.L)} x ${fmt(d.dims.W)} x ${fmt(d.dims.H)} mm  ·  ` +
    `${d.board.name} (${fmt(d.board.caliper, 2)} mm)  ·  units: mm` +
    MARK_KINDS.filter((k) => d.marks.some((m) => m.kind === k))
      .map((k) => `  ·  ${MARK_STYLE[k].label}: dashed ${MARK_STYLE[k].color}`)
      .join("");
  const labelX = margin * mm;
  const titleY = pageH - 9.5 * mm;
  page.drawText(title, { x: labelX, y: titleY, size: 11, font: bold, color: ink });
  page.drawText(sub, { x: labelX, y: titleY - 4.4 * mm, size: 7.5, font, color: ink });

  return doc.save();
}
