import { MARK_KINDS, MARK_STYLE, fmt, type Dieline } from "@/lib/engine";
import { svgDataUrl } from "@/lib/client/dom";
import {
  estimateText,
  layerPageRect,
  targetBox,
  targetBoxes,
  type ArtworkLayer,
  type BarcodeLayer,
  type ImageLayer,
  type PageRect,
  type QrLayer,
  type RectLayer,
  type TextLayer,
} from "@/lib/tools/layers";
import { buildBarcodeDrawing } from "@/lib/tools/barcode";
import { encodeQr, qrGeometry, qrToSvg } from "@/lib/tools/qr";

export interface PrintSvgOptions {
  dieline: Dieline;
  layers: ArtworkLayer[];
  showDieline?: boolean;
  background?: string | null;
  marginMm?: number;
}

export interface BuiltPrintSvg {
  svg: string;
  widthMm: number;
  heightMm: number;
  marginMm: number;
}

const n = (v: number) => String(Math.round(v * 1000) / 1000);

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function blankTint(dieline: Dieline): string {
  if (dieline.board.kind === "corrugated") {
    return dieline.board.id.includes("kraft") ? "#e7d2b0" : "#f2eee4";
  }
  return "#fbf9ff";
}

function placeholder(rect: PageRect, message: string): string {
  return [
    `<rect x="${n(rect.x)}" y="${n(rect.y)}" width="${n(rect.w)}" height="${n(rect.h)}" fill="#ffffff" fill-opacity="0.7" stroke="#dc2626" stroke-width="0.4" stroke-dasharray="2 1.5"/>`,
    `<text x="${n(rect.cx)}" y="${n(rect.cy)}" font-family="Arial, sans-serif" font-size="${n(Math.max(2.6, Math.min(rect.w, rect.h) * 0.12))}" fill="#b91c1c" text-anchor="middle" dominant-baseline="middle">${esc(message)}</text>`,
  ].join("");
}

function renderText(layer: TextLayer, rect: PageRect): string {
  const text = layer.uppercase ? layer.text.toUpperCase() : layer.text;
  const em = (layer.fontSize * 25.4) / 72;
  const est = estimateText(text, layer.fontSize, layer.fontWeight, layer.trackingEm, layer.leading, layer.w);
  const lineH = em * Math.max(0.5, layer.leading);
  const anchor = layer.align === "left" ? "start" : layer.align === "right" ? "end" : "middle";
  const x = layer.align === "left" ? rect.x : layer.align === "right" ? rect.x + rect.w : rect.cx;
  const first = rect.y + em * 0.82;
  const out: string[] = [];
  est.lines.forEach((line, i) => {
    if (line.length === 0) return;
    out.push(
      `<text x="${n(x)}" y="${n(first + i * lineH)}" font-family="${esc(layer.fontFamily)}" font-size="${n(em)}" font-weight="${layer.fontWeight}" fill="${esc(layer.color)}" text-anchor="${anchor}" letter-spacing="${n(layer.trackingEm * em)}" xml:space="preserve">${esc(line)}</text>`,
    );
  });
  return out.join("");
}

function renderRect(layer: RectLayer, rect: PageRect): string {
  const stroke = layer.stroke
    ? ` stroke="${esc(layer.stroke)}" stroke-width="${n(layer.strokeWidth)}"`
    : "";
  const rx = Math.min(layer.radius, rect.w / 2, rect.h / 2);
  return `<rect x="${n(rect.x)}" y="${n(rect.y)}" width="${n(rect.w)}" height="${n(rect.h)}" rx="${n(rx)}" fill="${esc(layer.fill)}"${stroke}/>`;
}

function renderImage(layer: ImageLayer, rect: PageRect): string {
  if (!layer.src) return placeholder(rect, "Image missing");
  const par =
    layer.fit === "contain" ? "xMidYMid meet" : layer.fit === "stretch" ? "none" : "xMidYMid slice";
  return `<image href="${esc(layer.src)}" x="${n(rect.x)}" y="${n(rect.y)}" width="${n(rect.w)}" height="${n(rect.h)}" preserveAspectRatio="${par}"/>`;
}

function renderBarcode(layer: BarcodeLayer, rect: PageRect): string {
  const built = buildBarcodeDrawing({ ...layer.options, symbology: layer.options.symbology, value: layer.data });
  if (!built.ok) return placeholder(rect, `Barcode: ${built.error}`);
  const d = built.drawing;
  const s = Math.min(rect.w / Math.max(0.01, d.widthMm), rect.h / Math.max(0.01, d.heightMm));
  const ox = rect.x + (rect.w - d.widthMm * s) / 2;
  const oy = rect.y + (rect.h - d.heightMm * s) / 2;
  const out: string[] = [];
  if (!d.transparent) {
    out.push(
      `<rect x="${n(ox)}" y="${n(oy)}" width="${n(d.widthMm * s)}" height="${n(d.heightMm * s)}" fill="${esc(d.bgColor)}"/>`,
    );
  }
  for (const r of d.rects) {
    out.push(
      `<rect x="${n(ox + r.x * s)}" y="${n(oy + r.y * s)}" width="${n(r.w * s)}" height="${n(r.h * s)}" fill="${esc(d.barsColor)}"/>`,
    );
  }
  for (const t of d.texts) {
    out.push(
      `<text x="${n(ox + t.x * s)}" y="${n(oy + t.y * s)}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="${n(t.size * s)}" text-anchor="${t.anchor}" fill="${esc(d.barsColor)}" xml:space="preserve">${esc(t.text)}</text>`,
    );
  }
  return out.join("");
}

function renderQr(layer: QrLayer, rect: PageRect): string {
  let matrix;
  try {
    matrix = encodeQr(layer.text, layer.ecc);
  } catch (err) {
    return placeholder(rect, err instanceof Error ? err.message : "QR error");
  }
  const widthMm = Math.max(4, rect.w);
  const g = qrGeometry(matrix, layer.style, widthMm);
  const svg = qrToSvg(matrix, layer.style, { widthMm, includeBackground: !layer.style.transparent });
  return `<image href="${esc(svgDataUrl(svg))}" x="${n(rect.x)}" y="${n(rect.y)}" width="${n(widthMm)}" height="${n(g.heightMm)}" preserveAspectRatio="none"/>`;
}

function renderLayer(layer: ArtworkLayer, box: ReturnType<typeof targetBox>, clipId: string): string {
  const rect = layerPageRect(layer, box);
  let body: string;
  switch (layer.kind) {
    case "text":
      body = renderText(layer, rect);
      break;
    case "rect":
      body = renderRect(layer, rect);
      break;
    case "image":
      body = renderImage(layer, rect);
      break;
    case "barcode":
      body = renderBarcode(layer, rect);
      break;
    case "qr":
      body = renderQr(layer, rect);
      break;
  }
  const rotated =
    layer.angle !== 0
      ? `<g transform="rotate(${n(layer.angle)} ${n(rect.cx)} ${n(rect.cy)})">${body}</g>`
      : body;
  return `<g clip-path="url(#${clipId})" opacity="${n(layer.opacity)}">${rotated}</g>`;
}

function dielineOverlay(dieline: Dieline): string {
  const { bbox } = dieline;
  const px = (v: number) => n(v - bbox.minX);
  const py = (v: number) => n(bbox.maxY - v);
  const cut = dieline.outline
    .map((ring) => ring.map(([x, y], i) => `${i === 0 ? "M" : "L"}${px(x)} ${py(y)}`).join(" ") + " Z")
    .concat(dieline.cuts.map(([a, b]) => `M${px(a[0])} ${py(a[1])} L${px(b[0])} ${py(b[1])}`))
    .join(" ");
  const crease = dieline.creases
    .map(([a, b]) => `M${px(a[0])} ${py(a[1])} L${px(b[0])} ${py(b[1])}`)
    .join(" ");
  const parts: string[] = [];
  for (const kind of MARK_KINDS) {
    const path = dieline.marks
      .filter((m) => m.kind === kind && m.points.length > 1)
      .map((m) => m.points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${px(x)} ${py(y)}`).join(" "))
      .join(" ");
    if (path) {
      const st = MARK_STYLE[kind];
      parts.push(
        `<path d="${path}" fill="none" stroke="${st.color}" stroke-width="0.3" stroke-dasharray="${st.dash.join(" ")}" vector-effect="non-scaling-stroke"/>`,
      );
    }
  }
  if (cut) {
    parts.push(
      `<path d="${cut}" fill="none" stroke="#dc2626" stroke-width="0.35" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`,
    );
  }
  if (crease) {
    parts.push(
      `<path d="${crease}" fill="none" stroke="#2563eb" stroke-width="0.3" stroke-dasharray="3 2" vector-effect="non-scaling-stroke"/>`,
    );
  }
  return parts.join("");
}

export function buildPrintSvg(opts: PrintSvgOptions): BuiltPrintSvg {
  const { dieline, layers } = opts;
  const { bbox } = dieline;
  const margin = opts.marginMm ?? 0;
  const widthMm = bbox.width + 2 * margin;
  const heightMm = bbox.height + 2 * margin;
  const boxes = targetBoxes(dieline);
  const background = opts.background === undefined ? "#ffffff" : opts.background;

  const clipDefs: string[] = [];
  const body: string[] = [];
  const visible = layers.filter((l) => l.visible && l.opacity > 0);
  visible.forEach((layer, i) => {
    const box = targetBox(boxes, layer.panelId);
    const clipId = `fc${i}`;
    clipDefs.push(
      `<clipPath id="${clipId}"><rect x="${n(box.x)}" y="${n(box.y)}" width="${n(Math.max(0, box.w))}" height="${n(Math.max(0, box.h))}"/></clipPath>`,
    );
    body.push(renderLayer(layer, box, clipId));
  });

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(widthMm)}mm" height="${n(heightMm)}mm" viewBox="${n(-margin)} ${n(-margin)} ${n(widthMm)} ${n(heightMm)}">`,
    `<title>${esc(dieline.styleName)} — ${fmt(dieline.dims.L)} × ${fmt(dieline.dims.W)} × ${fmt(dieline.dims.H)} mm</title>`,
    clipDefs.length ? `<defs>${clipDefs.join("")}</defs>` : "",
    background ? `<rect x="${n(-margin)}" y="${n(-margin)}" width="${n(widthMm)}" height="${n(heightMm)}" fill="${esc(background)}"/>` : "",
    ...body,
    opts.showDieline ? dielineOverlay(dieline) : "",
    "</svg>",
    "",
  ];
  return { svg: parts.join("\n"), widthMm, heightMm, marginMm: margin };
}

export function safeFileName(name: string, fallback = "packaging"): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean || fallback;
}
