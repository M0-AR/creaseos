import type { Dieline, Vec2 } from "../engine/types";
import {
  buildBarcodeDrawing,
  defaultBarcodeOptions,
  type BarcodeOptions,
  type BarcodeSymbology,
} from "./barcode";
import { defaultQrStyle, encodeQr, pickVersion, qrMinWidthMm, type EccLevel, type QrStyle } from "./qr";

export type LayerKind = "image" | "text" | "rect" | "barcode" | "qr";
export type FitMode = "contain" | "cover" | "stretch";
export type BleedMode = "auto" | "mirror" | "stretch" | "soft" | "solid";
export type TextAlign = "left" | "center" | "right";

export const FIT_MODES: { id: FitMode; label: string; note: string }[] = [
  { id: "contain", label: "Contain", note: "Fit the whole image inside the box" },
  { id: "cover", label: "Cover", note: "Fill the box and crop the overflow" },
  { id: "stretch", label: "Stretch", note: "Fill the box, ignoring proportions" },
];

export const BLEED_MODES: { id: BleedMode; label: string; note: string }[] = [
  { id: "auto", label: "Auto", note: "Mirror edges when they reach a trim line" },
  { id: "mirror", label: "Mirror", note: "Reflect the edge pixels outwards" },
  { id: "stretch", label: "Stretch edges", note: "Smear the edge rows and columns" },
  { id: "soft", label: "Soft backdrop", note: "Blur the artwork behind the bleed" },
  { id: "solid", label: "Solid colour", note: "Fill the bleed with one colour" },
];

export const TEXT_FONTS = [
  { id: "Inter, system-ui, sans-serif", label: "Inter" },
  { id: "Georgia, 'Times New Roman', serif", label: "Georgia" },
  { id: "'Courier New', monospace", label: "Courier" },
  { id: "'Arial Black', Impact, sans-serif", label: "Impact" },
  { id: "'Trebuchet MS', sans-serif", label: "Trebuchet" },
];

export interface ArtworkLayerBase {
  id: string;
  name: string;
  kind: LayerKind;
  panelId: string | null;
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  group: string | null;
}

export interface ImageLayer extends ArtworkLayerBase {
  kind: "image";
  src: string;
  naturalW: number;
  naturalH: number;
  fit: FitMode;
  bleed: BleedMode;
  solid: string;
}

export interface TextLayer extends ArtworkLayerBase {
  kind: "text";
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  trackingEm: number;
  leading: number;
  uppercase: boolean;
  align: TextAlign;
}

export interface RectLayer extends ArtworkLayerBase {
  kind: "rect";
  fill: string;
  stroke: string | null;
  strokeWidth: number;
  radius: number;
}

export interface BarcodeLayer extends ArtworkLayerBase {
  kind: "barcode";
  data: string;
  options: BarcodeOptions;
}

export interface QrLayer extends ArtworkLayerBase {
  kind: "qr";
  text: string;
  ecc: EccLevel;
  style: QrStyle;
}

export type ArtworkLayer = ImageLayer | TextLayer | RectLayer | BarcodeLayer | QrLayer;

/** SVG images are vector: they have no pixel resolution to check. */
export function isVectorImage(src: string): boolean {
  return /^data:image\/svg\+xml/i.test(src) || /\.svg(\?|#|$)/i.test(src);
}

let seq = 0;
function layerId(prefix: string): string {
  seq = (seq + 1) % 0xffffff;
  return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}`;
}

function base(kind: LayerKind, name: string, overrides: Partial<ArtworkLayerBase>): ArtworkLayerBase {
  return {
    id: layerId(kind),
    name,
    kind,
    panelId: null,
    x: 0,
    y: 0,
    w: 50,
    h: 30,
    angle: 0,
    opacity: 1,
    visible: true,
    locked: false,
    group: null,
    ...overrides,
  };
}

export function newRectLayer(overrides: Partial<RectLayer> = {}): RectLayer {
  return {
    ...base("rect", "Colour block", {}),
    kind: "rect",
    w: 40,
    h: 30,
    fill: "#4f46e5",
    stroke: null,
    strokeWidth: 0.5,
    radius: 0,
    ...overrides,
  };
}

export function newTextLayer(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    ...base("text", "Text", {}),
    kind: "text",
    w: 60,
    h: 16,
    text: "Your brand",
    fontFamily: TEXT_FONTS[0].id,
    fontSize: 24,
    fontWeight: 700,
    color: "#111827",
    trackingEm: 0,
    leading: 1.2,
    uppercase: true,
    align: "center",
    ...overrides,
  };
}

export function newImageLayer(
  src: string,
  naturalW: number,
  naturalH: number,
  overrides: Partial<ImageLayer> = {},
): ImageLayer {
  const ratio = naturalW > 0 && naturalH > 0 ? naturalH / naturalW : 0.75;
  return {
    ...base("image", "Image", {}),
    kind: "image",
    w: 50,
    h: Math.round(50 * ratio * 10) / 10,
    src,
    naturalW,
    naturalH,
    fit: "cover",
    bleed: "auto",
    solid: "#ffffff",
    ...overrides,
  };
}

export function newBarcodeLayer(
  symbology: BarcodeSymbology,
  data: string,
  overrides: Partial<BarcodeLayer> = {},
): BarcodeLayer {
  const options = { ...defaultBarcodeOptions(symbology), value: data };
  return {
    ...base("barcode", "Barcode", {}),
    kind: "barcode",
    w: 40,
    h: 20,
    data,
    options,
    ...overrides,
  };
}

export function newQrLayer(text: string, overrides: Partial<QrLayer> = {}): QrLayer {
  return {
    ...base("qr", "QR code", {}),
    kind: "qr",
    w: 25,
    h: 25,
    text,
    ecc: "M",
    style: defaultQrStyle(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Layout geometry (page space = blank bbox top-left, millimetres, y down)
// ---------------------------------------------------------------------------

export interface PageBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PageRect extends PageBox {
  cx: number;
  cy: number;
  angle: number;
}

function bboxOfPolygon(poly: Vec2[]): { minX: number; minY: number; maxX: number; maxY: number } | null {
  if (poly.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

export interface TargetBoxes {
  blank: PageBox;
  panels: Map<string, PageBox>;
}

export function targetBoxes(d: Dieline): TargetBoxes {
  const { bbox } = d;
  const blank: PageBox = { x: 0, y: 0, w: bbox.width, h: bbox.height };
  const panels = new Map<string, PageBox>();
  for (const p of d.panels) {
    const bb = bboxOfPolygon(p.polygon);
    if (!bb) {
      panels.set(p.id, { x: 0, y: 0, w: 0, h: 0 });
      continue;
    }
    panels.set(p.id, {
      x: bb.minX - bbox.minX,
      y: bbox.maxY - bb.maxY,
      w: bb.maxX - bb.minX,
      h: bb.maxY - bb.minY,
    });
  }
  return { blank, panels };
}

/**
 * Panel that new artwork goes on when nothing is selected: the panel named "Front",
 * otherwise the largest wall, otherwise the largest panel. Null when there are no panels.
 */
export function defaultPanelId(d: Dieline): string | null {
  const area = (p: Dieline["panels"][number]) => {
    const bb = bboxOfPolygon(p.polygon);
    return bb ? (bb.maxX - bb.minX) * (bb.maxY - bb.minY) : 0;
  };
  const largest = (list: Dieline["panels"]) =>
    list.reduce<Dieline["panels"][number] | null>((best, p) => (!best || area(p) > area(best) ? p : best), null);
  const front = largest(d.panels.filter((p) => /\bfront\b/i.test(p.name) && area(p) > 0));
  const pick = front ?? largest(d.panels.filter((p) => p.role === "wall" && area(p) > 0)) ?? largest(d.panels);
  return pick?.id ?? null;
}

export function targetBox(boxes: TargetBoxes, panelId: string | null): PageBox {
  if (!panelId) return boxes.blank;
  return boxes.panels.get(panelId) ?? boxes.blank;
}

export function layerPageRect(layer: ArtworkLayer, box: PageBox): PageRect {
  const x = box.x + layer.x;
  const y = box.y + layer.y;
  return {
    x,
    y,
    w: layer.w,
    h: layer.h,
    cx: x + layer.w / 2,
    cy: y + layer.h / 2,
    angle: layer.angle,
  };
}

export function clampLayerPosition(layer: ArtworkLayer, box: PageBox): { x: number; y: number } {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const minX = Math.min(0, box.w - layer.w);
  const maxX = Math.max(0, box.w - layer.w);
  const minY = Math.min(0, box.h - layer.h);
  const maxY = Math.max(0, box.h - layer.h);
  return { x: clamp(layer.x, minX, maxX), y: clamp(layer.y, minY, maxY) };
}

export interface FitResult {
  x: number;
  y: number;
  w: number;
  h: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function fitImage(
  naturalW: number,
  naturalH: number,
  boxW: number,
  boxH: number,
  fit: FitMode,
): FitResult {
  if (naturalW <= 0 || naturalH <= 0 || boxW <= 0 || boxH <= 0) {
    return { x: 0, y: 0, w: 0, h: 0, sx: 0, sy: 0, sw: 0, sh: 0 };
  }
  if (fit === "stretch") {
    return { x: 0, y: 0, w: boxW, h: boxH, sx: 0, sy: 0, sw: naturalW, sh: naturalH };
  }
  if (fit === "contain") {
    const scale = Math.min(boxW / naturalW, boxH / naturalH);
    const w = naturalW * scale;
    const h = naturalH * scale;
    return { x: (boxW - w) / 2, y: (boxH - h) / 2, w, h, sx: 0, sy: 0, sw: naturalW, sh: naturalH };
  }
  const boxRatio = boxW / boxH;
  const imgRatio = naturalW / naturalH;
  let sw = naturalW;
  let sh = naturalH;
  let sx = 0;
  let sy = 0;
  if (imgRatio > boxRatio) {
    sw = naturalH * boxRatio;
    sx = (naturalW - sw) / 2;
  } else {
    sh = naturalW / boxRatio;
    sy = (naturalH - sh) / 2;
  }
  return { x: 0, y: 0, w: boxW, h: boxH, sx, sy, sw, sh };
}

export function effectiveDpi(naturalW: number, naturalH: number, boxW: number, boxH: number, fit: FitMode) {
  const placed = fitImage(naturalW, naturalH, boxW, boxH, fit);
  if (placed.w <= 0 || placed.h <= 0) return { dpiX: 0, dpiY: 0, dpi: 0 };
  const dpiX = naturalW / (placed.w / 25.4);
  const dpiY = naturalH / (placed.h / 25.4);
  return { dpiX, dpiY, dpi: Math.min(dpiX, dpiY) };
}

// ---------------------------------------------------------------------------
// Text measurement (approximate, good enough for layout checks)
// ---------------------------------------------------------------------------

export interface TextEstimate {
  lines: string[];
  widthMm: number;
  heightMm: number;
  overflow: boolean;
}

function charEm(ch: string, weight: number): number {
  if (ch === " ") return 0.28;
  if (ch === "\t") return 1;
  if ("ilI.,'!:;|".includes(ch)) return 0.28;
  if ("mwMW@%#&".includes(ch)) return 0.86;
  if (ch >= "A" && ch <= "Z") return weight >= 700 ? 0.68 : 0.64;
  if (ch >= "0" && ch <= "9") return 0.56;
  return weight >= 600 ? 0.56 : 0.51;
}

function lineWidthMm(line: string, em: number, weight: number, trackingEm: number): number {
  if (line.length === 0) return 0;
  let w = 0;
  for (const ch of line) w += charEm(ch, weight) * em;
  return w + trackingEm * em * Math.max(0, line.length - 1);
}

export function estimateText(
  text: string,
  fontSizePt: number,
  weight: number,
  trackingEm: number,
  leading: number,
  maxWidthMm?: number,
): TextEstimate {
  const em = (fontSizePt * 25.4) / 72;
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  let overflow = false;

  for (const para of paragraphs) {
    if (maxWidthMm === undefined || maxWidthMm <= 0) {
      lines.push(para);
      continue;
    }
    const words = para.split(/\s+/).filter((w) => w.length > 0);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (lineWidthMm(candidate, em, weight, trackingEm) <= maxWidthMm) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (lineWidthMm(word, em, weight, trackingEm) > maxWidthMm) overflow = true;
        current = word;
      }
    }
    if (current) lines.push(current);
  }

  let widthMm = 0;
  for (const line of lines) {
    const w = lineWidthMm(line, em, weight, trackingEm);
    if (w > widthMm) widthMm = w;
  }
  const heightMm = Math.max(1, lines.length) * em * Math.max(0.5, leading);
  if (maxWidthMm !== undefined && maxWidthMm > 0 && widthMm > maxWidthMm + 0.05) overflow = true;
  return { lines, widthMm, heightMm, overflow };
}

// ---------------------------------------------------------------------------
// Colours & brand swatches
// ---------------------------------------------------------------------------

export interface Swatch {
  name: string;
  hex: string;
}

export const BRAND_SWATCHES: Swatch[] = [
  { name: "Ink", hex: "#111827" },
  { name: "Paper", hex: "#ffffff" },
  { name: "Kraft", hex: "#c8a06a" },
  { name: "Sand", hex: "#e7d7bd" },
  { name: "Slate", hex: "#64748b" },
  { name: "Coral", hex: "#ef4444" },
  { name: "Tangerine", hex: "#f97316" },
  { name: "Saffron", hex: "#f59e0b" },
  { name: "Leaf", hex: "#16a34a" },
  { name: "Teal", hex: "#0d9488" },
  { name: "Ocean", hex: "#0284c7" },
  { name: "Indigo", hex: "#4f46e5" },
  { name: "Violet", hex: "#7c3aed" },
  { name: "Berry", hex: "#db2777" },
];

export function normalizeHex(input: string): string | null {
  const s = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(s)) return `#${s.toLowerCase()}`;
  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const norm = normalizeHex(hex);
  if (!norm) return null;
  return {
    r: Number.parseInt(norm.slice(1, 3), 16),
    g: Number.parseInt(norm.slice(3, 5), 16),
    b: Number.parseInt(norm.slice(5, 7), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
}

export function isLightColor(hex: string): boolean {
  return relativeLuminance(hex) > 0.45;
}

export function readableTextColor(hex: string): "#111827" | "#ffffff" {
  return isLightColor(hex) ? "#111827" : "#ffffff";
}

export function mixHex(a: string, b: string, t: number): string {
  const ra = hexToRgb(a) ?? { r: 0, g: 0, b: 0 };
  const rb = hexToRgb(b) ?? { r: 0, g: 0, b: 0 };
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(ra.r + (rb.r - ra.r) * k, ra.g + (rb.g - ra.g) * k, ra.b + (rb.b - ra.b) * k);
}

// ---------------------------------------------------------------------------
// Materials & finishes
// ---------------------------------------------------------------------------

export interface FinishOption {
  id: string;
  label: string;
  note?: string;
}

export const PRINT_PROCESSES: FinishOption[] = [
  { id: "none", label: "Not printed (plain board)" },
  { id: "digital", label: "Digital", note: "Short runs, no plates" },
  { id: "offset", label: "Offset litho", note: "Long runs, crisp type" },
  { id: "flexo", label: "Flexo", note: "Corrugated cases" },
  { id: "screen", label: "Screen print", note: "Bold spot colours" },
];

export const LAMINATES: FinishOption[] = [
  { id: "none", label: "None" },
  { id: "gloss", label: "Gloss lamination" },
  { id: "matte", label: "Matte lamination" },
  { id: "soft-touch", label: "Soft-touch lamination" },
  { id: "anti-scuff", label: "Anti-scuff matte" },
];

export const FOIL_COLOURS: FinishOption[] = [
  { id: "none", label: "None" },
  { id: "gold", label: "Gold foil" },
  { id: "silver", label: "Silver foil" },
  { id: "copper", label: "Copper foil" },
  { id: "rose-gold", label: "Rose gold foil" },
  { id: "black", label: "Black foil" },
  { id: "holographic", label: "Holographic foil" },
];

export const SPECIAL_FINISHES: FinishOption[] = [
  { id: "none", label: "None" },
  { id: "spot-uv", label: "Spot UV varnish" },
  { id: "emboss", label: "Emboss" },
  { id: "deboss", label: "Deboss" },
  { id: "soft-touch-varnish", label: "Soft-touch varnish" },
  { id: "window-patch", label: "Window patch" },
];

// ---------------------------------------------------------------------------
// Print checks
// ---------------------------------------------------------------------------

export type CheckLevel = "error" | "warning" | "info" | "pass";

export interface PrintCheck {
  id: string;
  level: CheckLevel;
  title: string;
  detail: string;
  layerId?: string;
  panelId?: string | null;
}

export interface PrintCheckOptions {
  minDpi?: number;
  warnDpi?: number;
  safeMarginMm?: number;
}

export function summarizeChecks(checks: PrintCheck[]): Record<CheckLevel, number> {
  const out: Record<CheckLevel, number> = { error: 0, warning: 0, info: 0, pass: 0 };
  for (const c of checks) out[c.level]++;
  return out;
}

function layerLabel(layer: ArtworkLayer): string {
  return `"${layer.name}"`;
}

export function runPrintChecks(
  dieline: Dieline,
  layers: ArtworkLayer[],
  opts: PrintCheckOptions = {},
): PrintCheck[] {
  const minDpi = opts.minDpi ?? 150;
  const warnDpi = opts.warnDpi ?? 300;
  const safe = opts.safeMarginMm ?? 3;
  const boxes = targetBoxes(dieline);
  const panelNames = new Map(dieline.panels.map((p) => [p.id, p.name]));
  const checks: PrintCheck[] = [];
  const visible = layers.filter((l) => l.visible);

  if (visible.length === 0) {
    checks.push({
      id: "empty",
      level: "info",
      title: "No artwork yet",
      detail: "Add an image, text, colour block, barcode or QR layer to see print checks.",
    });
  }

  for (const layer of visible) {
    const missingPanel = layer.panelId !== null && !panelNames.has(layer.panelId);
    const box = missingPanel ? boxes.blank : targetBox(boxes, layer.panelId);
    const where = missingPanel
      ? "the blank"
      : layer.panelId
        ? `panel "${panelNames.get(layer.panelId)}"`
        : "the whole blank";
    if (missingPanel) {
      checks.push({
        id: `missing-panel-${layer.id}`,
        level: "error",
        title: "Layer target is missing",
        detail: `Layer ${layerLabel(layer)} points at a panel that no longer exists; it will print on the whole blank instead.`,
        layerId: layer.id,
        panelId: layer.panelId,
      });
    }

    // The footprint on the panel: layers are rotated about their centre, so a turned layer (vertical text on a
    // side wall) covers its rotated bounding box, not its unrotated one.
    const rad = ((layer.angle ?? 0) * Math.PI) / 180;
    const halfW = (Math.abs(layer.w * Math.cos(rad)) + Math.abs(layer.h * Math.sin(rad))) / 2;
    const halfH = (Math.abs(layer.w * Math.sin(rad)) + Math.abs(layer.h * Math.cos(rad))) / 2;
    const cx = layer.x + layer.w / 2;
    const cy = layer.y + layer.h / 2;
    const nearEdge = (m: number) =>
      cx - halfW < m - 0.01 || cy - halfH < m - 0.01 || cx + halfW > box.w - m + 0.01 || cy + halfH > box.h - m + 0.01;

    if (layer.kind === "image") {
      if (!layer.src) {
        checks.push({
          id: `missing-image-${layer.id}`,
          level: "error",
          title: "Image is missing",
          detail: `Layer ${layerLabel(layer)} has no image loaded.`,
          layerId: layer.id,
          panelId: layer.panelId,
        });
      } else if (isVectorImage(layer.src)) {
        checks.push({
          id: `vector-ok-${layer.id}`,
          level: "pass",
          title: "Vector image",
          detail: `Layer ${layerLabel(layer)} is vector artwork and prints sharp at any size on ${where}.`,
          layerId: layer.id,
          panelId: layer.panelId,
        });
      } else if (layer.naturalW > 0 && layer.naturalH > 0) {
        const dpi = effectiveDpi(layer.naturalW, layer.naturalH, layer.w, layer.h, layer.fit);
        // round down, so a 299.6 dpi warning never reads "300 dpi"
        const rounded = Math.floor(dpi.dpi);
        if (dpi.dpi < minDpi) {
          checks.push({
            id: `raster-low-${layer.id}`,
            level: "error",
            title: "Raster too low for print",
            detail: `Layer ${layerLabel(layer)} prints at ${rounded} dpi on ${where} (below ${minDpi} dpi). Use a larger image or a smaller box.`,
            layerId: layer.id,
            panelId: layer.panelId,
          });
        } else if (dpi.dpi < warnDpi) {
          checks.push({
            id: `raster-warn-${layer.id}`,
            level: "warning",
            title: "Raster below 300 dpi",
            detail: `Layer ${layerLabel(layer)} prints at ${rounded} dpi on ${where}; ${warnDpi} dpi is recommended.`,
            layerId: layer.id,
            panelId: layer.panelId,
          });
        } else {
          checks.push({
            id: `raster-ok-${layer.id}`,
            level: "pass",
            title: "Image resolution OK",
            detail: `Layer ${layerLabel(layer)} prints at ${rounded} dpi on ${where}.`,
            layerId: layer.id,
            panelId: layer.panelId,
          });
        }
      }
      const touchesEdge = nearEdge(0.5);
      if (touchesEdge) {
        const modeLabel = BLEED_MODES.find((m) => m.id === layer.bleed)?.label ?? layer.bleed;
        checks.push({
          id: `bleed-${layer.id}`,
          level: "info",
          title: "Artwork reaches the trim",
          detail: `Layer ${layerLabel(layer)} touches the edge of ${where}; bleed uses "${modeLabel}"${
            layer.bleed === "solid" ? ` (${layer.solid})` : ""
          }.`,
          layerId: layer.id,
          panelId: layer.panelId,
        });
      }
    } else if (layer.kind === "text") {
      if (!layer.text.trim()) {
        checks.push({
          id: `empty-text-${layer.id}`,
          level: "warning",
          title: "Empty text layer",
          detail: `Layer ${layerLabel(layer)} has no text.`,
          layerId: layer.id,
          panelId: layer.panelId,
        });
      } else {
        const text = layer.uppercase ? layer.text.toUpperCase() : layer.text;
        const est = estimateText(text, layer.fontSize, layer.fontWeight, layer.trackingEm, layer.leading, layer.w);
        if (est.overflow || est.heightMm > layer.h + 0.5) {
          checks.push({
            id: `text-overflow-${layer.id}`,
            level: "warning",
            title: "Text may overflow",
            detail: `Layer ${layerLabel(layer)} needs about ${Math.round(est.widthMm)} x ${Math.round(est.heightMm)} mm on ${where} but its box is ${Math.round(layer.w)} x ${Math.round(layer.h)} mm.`,
            layerId: layer.id,
            panelId: layer.panelId,
          });
        }
        if (nearEdge(safe)) {
          checks.push({
            id: `safe-${layer.id}`,
            level: "warning",
            title: "Text near the trim",
            detail: `Layer ${layerLabel(layer)} sits inside the ${safe} mm safe margin of ${where}.`,
            layerId: layer.id,
            panelId: layer.panelId,
          });
        }
      }
    } else if (layer.kind === "qr") {
      if (!layer.text) {
        checks.push({
          id: `qr-empty-${layer.id}`,
          level: "warning",
          title: "QR code has no data",
          detail: `Layer ${layerLabel(layer)} has no content to encode.`,
          layerId: layer.id,
          panelId: layer.panelId,
        });
      } else {
        const bytes = new TextEncoder().encode(layer.text).length;
        if (pickVersion(bytes, layer.ecc) === null) {
          checks.push({
            id: `qr-long-${layer.id}`,
            level: "error",
            title: "QR data too long",
            detail: `Layer ${layerLabel(layer)} is ${bytes} bytes, which does not fit at ECC ${layer.ecc}. Shorten it or lower the error correction.`,
            layerId: layer.id,
            panelId: layer.panelId,
          });
        } else {
          const matrix = encodeQr(layer.text, layer.ecc);
          const minW = qrMinWidthMm(matrix);
          if (layer.w < minW) {
            checks.push({
              id: `qr-size-${layer.id}`,
              level: "warning",
              title: "QR code below scan size",
              detail: `Layer ${layerLabel(layer)} is ${Math.round(layer.w)} mm wide; version ${matrix.version} needs at least ${minW.toFixed(1)} mm.`,
              layerId: layer.id,
              panelId: layer.panelId,
            });
          }
        }
      }
      if (nearEdge(safe)) {
        checks.push({
          id: `safe-${layer.id}`,
          level: "warning",
          title: "QR code near the trim",
          detail: `Layer ${layerLabel(layer)} sits inside the ${safe} mm safe margin of ${where}.`,
          layerId: layer.id,
          panelId: layer.panelId,
        });
      }
    } else if (layer.kind === "barcode") {
      const options = { ...layer.options, value: layer.data };
      const built = buildBarcodeDrawing(options);
      if (!built.ok) {
        checks.push({
          id: `barcode-invalid-${layer.id}`,
          level: "error",
          title: "Barcode data is not valid",
          detail: `Layer ${layerLabel(layer)}: ${built.error}`,
          layerId: layer.id,
          panelId: layer.panelId,
        });
      } else if (Math.abs(layer.w - built.drawing.widthMm) > 1) {
        checks.push({
          id: `barcode-scale-${layer.id}`,
          level: "warning",
          title: "Barcode will be rescaled",
          detail: `Layer ${layerLabel(layer)} is ${Math.round(layer.w)} mm wide but its ${options.symbology.toUpperCase()} symbol is ${built.drawing.widthMm.toFixed(1)} mm at the chosen X-dimension; it will be scaled to fit.`,
          layerId: layer.id,
          panelId: layer.panelId,
        });
      }
      if (nearEdge(safe)) {
        checks.push({
          id: `safe-${layer.id}`,
          level: "warning",
          title: "Barcode near the trim",
          detail: `Layer ${layerLabel(layer)} sits inside the ${safe} mm safe margin of ${where}.`,
          layerId: layer.id,
          panelId: layer.panelId,
        });
      }
    }
  }

  return checks;
}
