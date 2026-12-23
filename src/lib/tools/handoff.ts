import {
  FOIL_COLOURS,
  LAMINATES,
  PRINT_PROCESSES,
  SPECIAL_FINISHES,
  summarizeChecks,
  type PrintCheck,
} from "./layers";
import type { ArtworkLayer } from "./layers";
import type { Dieline } from "../engine/types";
import type { StudioProject } from "./project";

export type HandoffOwner = "unassigned" | "printer" | "prepress";
export type WhiteInkMode = "unassigned" | "none" | "required";
export type PressConditionId = "unspecified" | "fogra39" | "fogra51" | "gracol2013" | "swop" | "other";
export type PdfxTargetId = "unspecified" | "pdfx4" | "pdfx1a" | "pdfx3" | "none";

export interface ProjectHandoff {
  productionRoute: string;
  pressCondition: PressConditionId;
  outputIntent: string;
  pdfxTarget: PdfxTargetId;
  trappingOwner: HandoffOwner;
  whiteInk: WhiteInkMode;
  totalInkLimitPct: string;
  notes: string;
}

export const PRESS_CONDITIONS: { id: PressConditionId; label: string }[] = [
  { id: "unspecified", label: "Not specified - printer to confirm" },
  { id: "fogra39", label: "FOGRA39 (coated offset)" },
  { id: "fogra51", label: "FOGRA51 (premium coated)" },
  { id: "gracol2013", label: "GRACoL 2013" },
  { id: "swop", label: "SWOP" },
  { id: "other", label: "Other / printer-specific condition" },
];

export const PDFX_TARGETS: { id: PdfxTargetId; label: string }[] = [
  { id: "unspecified", label: "Not specified - printer to confirm" },
  { id: "pdfx4", label: "PDF/X-4" },
  { id: "pdfx1a", label: "PDF/X-1a" },
  { id: "pdfx3", label: "PDF/X-3" },
  { id: "none", label: "None required" },
];

export const TRAPPING_OWNERS: { id: HandoffOwner; label: string }[] = [
  { id: "unassigned", label: "Unassigned" },
  { id: "printer", label: "Printer / prepress" },
  { id: "prepress", label: "Internal prepress" },
];

export const WHITE_INK_MODES: { id: WhiteInkMode; label: string }[] = [
  { id: "unassigned", label: "Unassigned" },
  { id: "none", label: "None / not required" },
  { id: "required", label: "Required - printer to specify" },
];

export function defaultHandoff(): ProjectHandoff {
  return {
    productionRoute: "",
    pressCondition: "unspecified",
    outputIntent: "",
    pdfxTarget: "unspecified",
    trappingOwner: "unassigned",
    whiteInk: "unassigned",
    totalInkLimitPct: "",
    notes: "",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function pickId<T extends string>(value: unknown, options: { id: T }[], fallback: T): T {
  return options.find((option) => option.id === value)?.id ?? fallback;
}

export function sanitizeHandoff(input: unknown): ProjectHandoff {
  const base = defaultHandoff();
  const src = isRecord(input) ? input : {};
  return {
    productionRoute: asString(src.productionRoute, base.productionRoute).trim().slice(0, 160),
    pressCondition: pickId(src.pressCondition, PRESS_CONDITIONS, base.pressCondition),
    outputIntent: asString(src.outputIntent, base.outputIntent).trim().slice(0, 120),
    pdfxTarget: pickId(src.pdfxTarget, PDFX_TARGETS, base.pdfxTarget),
    trappingOwner: pickId(src.trappingOwner, TRAPPING_OWNERS, base.trappingOwner),
    whiteInk: pickId(src.whiteInk, WHITE_INK_MODES, base.whiteInk),
    totalInkLimitPct: asString(src.totalInkLimitPct, base.totalInkLimitPct).trim().slice(0, 12),
    notes: asString(src.notes, base.notes).slice(0, 1000),
  };
}

export function handoffMissing(handoff: ProjectHandoff): string[] {
  const missing: string[] = [];
  if (!handoff.productionRoute.trim()) missing.push("Production route");
  if (handoff.pressCondition === "unspecified") missing.push("Reference print condition");
  if (!handoff.outputIntent.trim()) missing.push("Output intent / ICC profile");
  if (handoff.pdfxTarget === "unspecified") missing.push("PDF/X target");
  if (handoff.trappingOwner === "unassigned") missing.push("Trapping / overprint owner");
  if (handoff.whiteInk === "unassigned") missing.push("White ink requirement");
  if (!handoff.totalInkLimitPct.trim()) missing.push("Total ink limit");
  return missing;
}

export type HandoffReadiness = "blocked" | "needs-details" | "prepress-review" | "printer-review";

export interface HandoffReport {
  readiness: HandoffReadiness;
  readinessLabel: string;
  readinessTone: "danger" | "warning" | "info" | "success";
  missing: string[];
  summary: { errors: number; warnings: number; passes: number; infos: number };
  generatedAt: string;
  text: string;
}

export interface HandoffInput {
  project: StudioProject;
  dieline: Dieline;
  checks: PrintCheck[];
  generatedAt?: string;
}

const KIND_LABELS: Record<ArtworkLayer["kind"], string> = {
  image: "IMG",
  text: "TXT",
  rect: "BLK",
  barcode: "BAR",
  qr: "QR",
};

function optionLabel(options: { id: string; label: string }[], id: string): string {
  return options.find((option) => option.id === id)?.label ?? id;
}

function num(value: number, digits = 2): string {
  return String(Math.round(value * 10 ** digits) / 10 ** digits);
}

function clip(value: string, max = 180): string {
  const single = value.replace(/\s+/g, " ").trim();
  return single.length > max ? `${single.slice(0, max - 3)}...` : single;
}

export function looksLikeGs1DigitalLink(value: string): boolean {
  return /\/01\/\d{14}(?:\/|$|\?)/.test(value.trim());
}

function codeLines(layers: ArtworkLayer[]): string[] {
  const lines: string[] = [];
  for (const layer of layers) {
    if (!layer.visible) continue;
    if (layer.kind === "barcode") {
      lines.push(`- [BAR] ${layer.name} - ${layer.options.symbology.toUpperCase()}: ${clip(layer.data)}`);
    } else if (layer.kind === "qr") {
      const family = looksLikeGs1DigitalLink(layer.text) ? "GS1 Digital Link QR" : "QR";
      lines.push(`- [QR] ${layer.name} - ${family}: ${clip(layer.text)}`);
    }
  }
  return lines.length > 0 ? lines : ["- None. No barcode or QR layers are visible."];
}

function layerLines(layers: ArtworkLayer[], dieline: Dieline): string[] {
  const visible = layers.filter((layer) => layer.visible);
  const hidden = layers.length - visible.length;
  const panelNames = new Map(dieline.panels.map((panel) => [panel.id, panel.name]));
  const counts: Record<string, number> = {};
  for (const layer of layers) counts[layer.kind] = (counts[layer.kind] ?? 0) + 1;
  const summary = Object.entries(counts)
    .map(([kind, count]) => `${count} ${kind}`)
    .join(", ");
  const lines = [
    `- Layers: ${layers.length} total (${visible.length} visible, ${hidden} hidden)${summary ? ` - ${summary}` : ""}`,
    `- Panels: ${dieline.panels.length} | Blank area: ${num(dieline.stats.boardAreaM2, 4)} m2 | Knife: ${num(dieline.stats.knifeMm, 1)} mm | Crease: ${num(dieline.stats.creaseMm, 1)} mm`,
  ];
  if (layers.length === 0) {
    lines.push("- No artwork layers in this project.");
    return lines;
  }
  for (const layer of layers) {
    const panel = layer.panelId ? panelNames.get(layer.panelId) ?? layer.panelId : "whole blank";
    const state = layer.visible ? "visible" : "hidden";
    const base = `- [${KIND_LABELS[layer.kind]}] ${layer.name} - ${num(layer.w, 1)} x ${num(layer.h, 1)} mm at ${num(layer.x, 1)}, ${num(layer.y, 1)} on ${panel} (${state})`;
    if (layer.kind === "text") lines.push(`${base} - "${clip(layer.text, 70) || "(empty)"}"`);
    else if (layer.kind === "barcode") lines.push(`${base} - ${layer.options.symbology.toUpperCase()} ${clip(layer.data, 70)}`);
    else if (layer.kind === "qr") lines.push(`${base} - ${looksLikeGs1DigitalLink(layer.text) ? "GS1 Digital Link" : "QR"} ${clip(layer.text, 70)}`);
    else lines.push(base);
  }
  return lines;
}

function checklistLines(handoff: ProjectHandoff): string[] {
  const pdfx = optionLabel(PDFX_TARGETS, handoff.pdfxTarget);
  const condition = optionLabel(PRESS_CONDITIONS, handoff.pressCondition);
  const owner = optionLabel(TRAPPING_OWNERS, handoff.trappingOwner);
  const white = optionLabel(WHITE_INK_MODES, handoff.whiteInk);
  const ink = handoff.totalInkLimitPct.trim() ? `${handoff.totalInkLimitPct.trim()}%` : "not set";
  return [
    `[NOT GENERATED] PDF/X output - Studio does not export PDF/X. Target: ${pdfx}. The proof PDF is rasterized at a 300 dpi target; build and validate the final PDF/X file in prepress.`,
    `[NOT GENERATED] ICC / colour conversion - Artwork colours are RGB/hex and pass through unchanged. Output intent: ${handoff.outputIntent.trim() || "not set"}. No ICC conversion or CMYK/spot separation is performed; reference condition: ${condition}.`,
    `[NOT GENERATED] Trapping / overprint - No trapping or overprint is generated. Owner: ${owner}. Confirm trap widths and overprint for the destination press, substrate and registration.`,
    "[NOT GENERATED] Transparency flattening - Raster images, layer opacity and logo artwork may contain transparency. Flatten or composite for the destination workflow and have the printer confirm the result.",
    "[NOT GENERATED] Font outlining - Text layers stay live in SVG and are rasterized in the proof PDF. Outline all fonts in the final production file.",
    `[NOT GENERATED] White ink / spot separations - Studio exports no white-ink or spot-colour plates. White ink: ${white}.`,
    `[NOT CALCULATED] Total ink coverage - Studio does not calculate or enforce ink limits. Project limit: ${ink}. Verify total area coverage in prepress.`,
    "[PARTIAL] Dieline / processing-step layers - Dieline SVG and DXF carry CUT and CREASE layers. The proof PDF is artwork only and does not embed ISO 19593-1 processing-step metadata or separate cut, crease, glue, white and varnish layers.",
    "[REVIEW] Codes and labels - Test every barcode and QR code at final printed size. During the 2D transition keep a linear barcode for checkout and place a 2D code within 50 mm of its centre; avoid folds, seams, cut lines, edges and reflective glare.",
    "[REQUIRED] Printer / prepress approval - A person at the printer or prepress must approve artwork, dieline, colour and finishing before plates, cutting or production.",
  ];
}

function nonPassLines(checks: PrintCheck[]): string[] {
  const visible = checks.filter((check) => check.level !== "pass");
  if (visible.length === 0) return ["- No open print-check findings."];
  return visible.map((check) => {
    const tag = check.level === "error" ? "ERROR" : check.level === "warning" ? "WARNING" : "NOTE";
    return `- [${tag}] ${check.title} - ${check.detail}`;
  });
}

function formatGeneratedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function finishLines(project: StudioProject): string[] {
  const f = project.finishes;
  return [
    `- Print process: ${optionLabel(PRINT_PROCESSES, f.process)}`,
    `- Laminate: ${optionLabel(LAMINATES, f.laminate)}`,
    `- Foil: ${optionLabel(FOIL_COLOURS, f.foil)}`,
    `- Special finish: ${optionLabel(SPECIAL_FINISHES, f.special)}`,
    `- Inside print: ${f.insidePrint ? "Yes" : "No"}`,
    `- Finishing notes: ${f.notes.trim() || "None"}`,
  ];
}

export function buildHandoffReport(input: HandoffInput): HandoffReport {
  const { project, dieline, checks } = input;
  const handoff = sanitizeHandoff(project.handoff);
  const summary = summarizeChecks(checks);
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const missing = handoffMissing(handoff);

  let readiness: HandoffReadiness;
  if (summary.error > 0) readiness = "blocked";
  else if (missing.length > 0) readiness = "needs-details";
  else if (summary.warning > 0) readiness = "prepress-review";
  else readiness = "printer-review";

  const readinessMeta: Record<HandoffReadiness, { label: string; tone: HandoffReport["readinessTone"] }> = {
    blocked: { label: "Blocked - fix print errors", tone: "danger" },
    "needs-details": { label: "Needs handoff details", tone: "warning" },
    "prepress-review": { label: "Ready for prepress review - warnings open", tone: "info" },
    "printer-review": { label: "Ready for printer review - prepress items remain", tone: "success" },
  };
  const meta = readinessMeta[readiness];
  const lines: string[] = [
    "PRODUCTION HANDOFF REPORT - NOT A PDF/X OR PRESS-READY FILE",
    "===========================================================",
    `Project: ${project.name}`,
    `Customer: ${project.customer || "Not set"}`,
    `SKU / code: ${project.sku || "Not set"}`,
    `Quantity: ${project.quantity}`,
    `Generated: ${formatGeneratedAt(generatedAt)}`,
    `Readiness: ${meta.label}`,
    `Missing handoff details: ${missing.length > 0 ? missing.join(", ") : "None"}`,
    "",
    "[1] PROJECT & STRUCTURE",
    `- Structure: ${dieline.styleName} (${dieline.code})`,
    `- Inside dimensions: ${num(dieline.dims.L)} x ${num(dieline.dims.W)} x ${num(dieline.dims.H)} mm`,
    `- Flat blank: ${num(dieline.bbox.width)} x ${num(dieline.bbox.height)} mm`,
    `- Board / substrate: ${dieline.board.name} (${dieline.board.kind}, ${num(dieline.board.caliper)} mm)`,
    `- Board note: ${dieline.board.note}`,
    "",
    "[2] PRODUCTION SETTINGS",
    ...finishLines(project),
    `- Production route: ${handoff.productionRoute || "Not specified"}`,
    `- Reference print condition: ${optionLabel(PRESS_CONDITIONS, handoff.pressCondition)}`,
    `- Output intent / ICC profile: ${handoff.outputIntent || "Not specified"}`,
    `- PDF/X target: ${optionLabel(PDFX_TARGETS, handoff.pdfxTarget)}`,
    `- Trapping / overprint owner: ${optionLabel(TRAPPING_OWNERS, handoff.trappingOwner)}`,
    `- White ink: ${optionLabel(WHITE_INK_MODES, handoff.whiteInk)}`,
    `- Total ink limit: ${handoff.totalInkLimitPct.trim() ? `${handoff.totalInkLimitPct.trim()}%` : "Not set"}`,
    `- Handoff notes: ${handoff.notes.trim() || "None"}`,
    "",
    "[3] PRINT CHECKS SUMMARY",
    `- Errors: ${summary.error} | Warnings: ${summary.warning} | Passed: ${summary.pass} | Notes: ${summary.info}`,
    ...nonPassLines(checks),
    "",
    "[4] LAYER INVENTORY",
    ...layerLines(project.layers, dieline),
    "",
    "[5] CODES & LABELS",
    ...codeLines(project.layers),
    "",
    "[6] PREPRESS HANDOFF CHECKLIST",
    ...checklistLines(handoff),
    "",
    "[7] APPROVAL & REVISIONS",
    `- Approval status: ${project.approval.status}${project.approval.by ? ` by ${project.approval.by}` : ""}${project.approval.at ? ` at ${formatGeneratedAt(project.approval.at)}` : ""}`,
    `- Approval note: ${project.approval.note.trim() || "None"}`,
    `- Saved revisions: ${project.revisions.length}`,
    `- Last revision: ${project.revisions.length > 0 ? `${project.revisions[project.revisions.length - 1].label} (${formatGeneratedAt(project.revisions[project.revisions.length - 1].createdAt)})` : "None"}`,
    "",
    "END OF HANDOFF REPORT",
    "Generated locally with CreaseOS. This report records project facts and open prepress items; it is not a certification.",
  ];

  return {
    readiness,
    readinessLabel: meta.label,
    readinessTone: meta.tone,
    missing,
    summary: { errors: summary.error, warnings: summary.warning, passes: summary.pass, infos: summary.info },
    generatedAt,
    text: lines.join("\n") + "\n",
  };
}
