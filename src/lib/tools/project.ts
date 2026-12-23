import { DEFAULT_BOARD_ID, getBoard } from "../engine/boards";
import { STRUCTURES } from "../engine/structures";
import type { Dims } from "../engine/types";
import { defaultHandoff, sanitizeHandoff, type ProjectHandoff } from "./handoff";
import { defaultBarcodeOptions, SYMBOLOGIES, type BarcodeOptions, type BarcodeSymbology } from "./barcode";
import {
  BLEED_MODES,
  FIT_MODES,
  TEXT_FONTS,
  type ArtworkLayer,
  type QrLayer,
  type TextAlign,
} from "./layers";
import { defaultQrStyle, type EccLevel, type QrStyle } from "./qr";

export const PROJECT_SCHEMA = "creaseos.project";
export const SHARE_SCHEMA = "creaseos.share";
export const PROJECT_VERSION = 1;
export const PROJECTS_KEY = "creaseos.projects.v1";
export const TEAM_KEY = "creaseos.team.v1";

export interface ProjectFinishes {
  process: string;
  laminate: string;
  foil: string;
  special: string;
  insidePrint: boolean;
  notes: string;
}

export function defaultFinishes(): ProjectFinishes {
  return { process: "digital", laminate: "none", foil: "none", special: "none", insidePrint: false, notes: "" };
}

export type ApprovalStatus = "draft" | "in-review" | "approved" | "changes-requested";

export const APPROVAL_STATUSES: { id: ApprovalStatus; label: string; tone: "neutral" | "amber" | "green" | "red" }[] = [
  { id: "draft", label: "Draft", tone: "neutral" },
  { id: "in-review", label: "In review", tone: "amber" },
  { id: "approved", label: "Approved", tone: "green" },
  { id: "changes-requested", label: "Changes requested", tone: "red" },
];

export function approvalLabel(status: string): string {
  return APPROVAL_STATUSES.find((s) => s.id === status)?.label ?? "Draft";
}

export interface ProjectApproval {
  status: ApprovalStatus;
  by: string;
  note: string;
  at: string | null;
}

export interface ProjectRevision {
  id: string;
  label: string;
  note: string;
  createdAt: string;
  structureId: string;
  dims: Dims;
  boardId: string;
  layers: ArtworkLayer[];
  finishes: ProjectFinishes;
  handoff: ProjectHandoff;
}

export interface StudioProject {
  schema: typeof PROJECT_SCHEMA;
  version: number;
  id: string;
  name: string;
  customer: string;
  sku: string;
  quantity: number;
  structureId: string;
  dims: Dims;
  boardId: string;
  layers: ArtworkLayer[];
  finishes: ProjectFinishes;
  handoff: ProjectHandoff;
  approval: ProjectApproval;
  revisions: ProjectRevision[];
  tags: string[];
  thumbnail: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeamProfile {
  id: string;
  name: string;
  role: string;
}

export const DEFAULT_TEAM: TeamProfile[] = [
  { id: "team-designer", name: "Designer", role: "Artwork" },
  { id: "team-prepress", name: "Prepress", role: "Print production" },
  { id: "team-client", name: "Client", role: "Brand approval" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function clampNum(v: unknown, fallback: number, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function asBool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memory = new Map<string, string>();
const memoryStore: KeyValueStore = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => {
    memory.set(k, v);
  },
  removeItem: (k) => {
    memory.delete(k);
  },
};

function store(): KeyValueStore {
  try {
    if (typeof localStorage !== "undefined" && localStorage) return localStorage;
  } catch {
    // Storage can be blocked (private mode, sandbox); fall back to memory.
  }
  return memoryStore;
}

export function resetProjectStore(): void {
  memory.clear();
  try {
    if (typeof localStorage !== "undefined" && localStorage) {
      localStorage.removeItem(PROJECTS_KEY);
      localStorage.removeItem(TEAM_KEY);
    }
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Sanitising untrusted input (imports, share links, old local storage)
// ---------------------------------------------------------------------------

const LAYER_KINDS = ["image", "text", "rect", "barcode", "qr"] as const;
const ECC_LEVELS: EccLevel[] = ["L", "M", "Q", "H"];
const QR_SHAPES = ["square", "rounded", "dots"] as const;
const QR_LOGO_MODES = ["centre", "blend"] as const;
const BLEED_IDS = BLEED_MODES.map((m) => m.id);
const FIT_IDS = FIT_MODES.map((m) => m.id);
const ALIGN_IDS: TextAlign[] = ["left", "center", "right"];
const BARCODE_IDS = SYMBOLOGIES.map((s) => s.id);
const DEFAULT_DIMS: Dims = { L: 100, W: 80, H: 50 };

function validStructure(id: string): string {
  return STRUCTURES.some((s) => s.id === id) ? id : STRUCTURES[0].id;
}

function validBoard(id: string): string {
  return getBoard(id).id ?? DEFAULT_BOARD_ID;
}

export function sanitizeDims(input: unknown, fallback: Dims = DEFAULT_DIMS): Dims {
  const d = isRecord(input) ? input : {};
  return {
    L: clampNum(d.L, fallback.L, 1, 10000),
    W: clampNum(d.W, fallback.W, 1, 10000),
    H: clampNum(d.H, fallback.H, 0, 10000),
  };
}

function sanitizeBarcodeOptions(input: unknown, symbology: BarcodeSymbology, data: string): BarcodeOptions {
  const base = defaultBarcodeOptions(symbology);
  const src = isRecord(input) ? input : {};
  const quietZone = src.quietZone === "custom" || src.quietZone === "none" ? src.quietZone : "standard";
  return {
    ...base,
    symbology,
    value: data,
    magnification: clampNum(src.magnification, base.magnification, 10, 1000),
    moduleWidth: clampNum(src.moduleWidth, base.moduleWidth, 0.05, 10),
    barHeight: clampNum(src.barHeight, base.barHeight, 1, 500),
    quietZone,
    quietModules: clampNum(src.quietModules, base.quietModules, 0, 100),
    bwr: clampNum(src.bwr, base.bwr, 0, 5),
    bearerBars: asBool(src.bearerBars, base.bearerBars),
    mod43: asBool(src.mod43, base.mod43),
    extended: asBool(src.extended, base.extended),
    barsColor: asString(src.barsColor, base.barsColor) || base.barsColor,
    bgColor: asString(src.bgColor, base.bgColor) || base.bgColor,
    transparent: asBool(src.transparent, base.transparent),
    showDigits: asBool(src.showDigits, base.showDigits),
    lightMargin: asBool(src.lightMargin, base.lightMargin),
  };
}

function sanitizeQrStyle(input: unknown): QrStyle {
  const base = defaultQrStyle();
  const src = isRecord(input) ? input : {};
  const moduleShape = QR_SHAPES.find((s) => s === src.moduleShape) ?? base.moduleShape;
  const logoMode = QR_LOGO_MODES.find((s) => s === src.logoMode) ?? base.logoMode;
  return {
    ...base,
    fg: asString(src.fg, base.fg) || base.fg,
    bg: asString(src.bg, base.bg) || base.bg,
    moduleShape,
    dotSize: clampNum(src.dotSize, base.dotSize, 0.2, 1),
    quietModules: clampNum(src.quietModules, base.quietModules, 0, 16),
    frame: asBool(src.frame, base.frame),
    caption: asString(src.caption, base.caption),
    frameColor: asString(src.frameColor, base.frameColor) || base.frameColor,
    captionColor: asString(src.captionColor, base.captionColor) || base.captionColor,
    logoDataUrl:
      typeof src.logoDataUrl === "string" && src.logoDataUrl.startsWith("data:image/") ? src.logoDataUrl : null,
    logoMode,
    logoPercent: clampNum(src.logoPercent, base.logoPercent, 5, 35),
    transparent: asBool(src.transparent, base.transparent),
  };
}

export function sanitizeLayer(input: unknown): ArtworkLayer | null {
  if (!isRecord(input)) return null;
  const kind = LAYER_KINDS.find((k) => k === input.kind);
  if (!kind) return null;
  const panelId = typeof input.panelId === "string" && input.panelId ? input.panelId : null;
  const common = {
    id: typeof input.id === "string" && input.id ? input.id : uid(kind),
    name: asString(input.name, kind) || kind,
    panelId,
    x: clampNum(input.x, 0, -10000, 10000),
    y: clampNum(input.y, 0, -10000, 10000),
    w: clampNum(input.w, 50, 0.5, 10000),
    h: clampNum(input.h, 30, 0.5, 10000),
    angle: clampNum(input.angle, 0, -360, 360),
    opacity: clampNum(input.opacity, 1, 0, 1),
    visible: asBool(input.visible, true),
    locked: asBool(input.locked, false),
    group: typeof input.group === "string" && input.group ? input.group : null,
  };
  switch (kind) {
    case "image":
      return {
        ...common,
        kind,
        src: asString(input.src),
        naturalW: clampNum(input.naturalW, 0, 0, 100000),
        naturalH: clampNum(input.naturalH, 0, 0, 100000),
        fit: FIT_IDS.find((f) => f === input.fit) ?? "cover",
        bleed: BLEED_IDS.find((b) => b === input.bleed) ?? "auto",
        solid: asString(input.solid, "#ffffff") || "#ffffff",
      } as ArtworkLayer;
    case "text":
      return {
        ...common,
        kind,
        text: asString(input.text),
        fontFamily: asString(input.fontFamily, TEXT_FONTS[0].id) || TEXT_FONTS[0].id,
        fontSize: clampNum(input.fontSize, 24, 1, 1000),
        fontWeight: clampNum(input.fontWeight, 700, 100, 900),
        color: asString(input.color, "#111827") || "#111827",
        trackingEm: clampNum(input.trackingEm, 0, -0.5, 2),
        leading: clampNum(input.leading, 1.2, 0.5, 5),
        uppercase: asBool(input.uppercase, false),
        align: ALIGN_IDS.find((a) => a === input.align) ?? "left",
      } as ArtworkLayer;
    case "rect":
      return {
        ...common,
        kind,
        fill: asString(input.fill, "#4f46e5") || "#4f46e5",
        stroke: typeof input.stroke === "string" && input.stroke ? input.stroke : null,
        strokeWidth: clampNum(input.strokeWidth, 0.5, 0, 100),
        radius: clampNum(input.radius, 0, 0, 10000),
      } as ArtworkLayer;
    case "barcode": {
      const data = asString(input.data);
      const opts = isRecord(input.options) ? input.options : {};
      const symbology = BARCODE_IDS.find((s) => s === opts.symbology) ?? "code128";
      return {
        ...common,
        kind,
        data,
        options: sanitizeBarcodeOptions(opts, symbology, data),
      } as ArtworkLayer;
    }
    case "qr": {
      const ecc = ECC_LEVELS.find((e) => e === input.ecc) ?? "M";
      return {
        ...common,
        kind,
        text: asString(input.text),
        ecc,
        style: sanitizeQrStyle(input.style),
      } as QrLayer;
    }
  }
}

function sanitizeLayers(input: unknown): ArtworkLayer[] {
  if (!Array.isArray(input)) return [];
  const out: ArtworkLayer[] = [];
  const seen = new Set<string>();
  for (const raw of input) {
    const layer = sanitizeLayer(raw);
    if (!layer) continue;
    if (seen.has(layer.id)) layer.id = uid(layer.kind);
    seen.add(layer.id);
    out.push(layer);
  }
  return out;
}

function sanitizeFinishes(input: unknown): ProjectFinishes {
  const base = defaultFinishes();
  const src = isRecord(input) ? input : {};
  return {
    process: asString(src.process, base.process) || base.process,
    laminate: asString(src.laminate, base.laminate) || base.laminate,
    foil: asString(src.foil, base.foil) || base.foil,
    special: asString(src.special, base.special) || base.special,
    insidePrint: asBool(src.insidePrint, base.insidePrint),
    notes: asString(src.notes, base.notes),
  };
}

function sanitizeApproval(input: unknown): ProjectApproval {
  const src = isRecord(input) ? input : {};
  const status = APPROVAL_STATUSES.find((s) => s.id === src.status)?.id ?? "draft";
  return {
    status,
    by: asString(src.by),
    note: asString(src.note),
    at: typeof src.at === "string" && src.at ? src.at : null,
  };
}

function sanitizeRevision(input: unknown): ProjectRevision | null {
  if (!isRecord(input)) return null;
  return {
    id: asString(input.id) || uid("rev"),
    label: asString(input.label, "Revision") || "Revision",
    note: asString(input.note),
    createdAt: asString(input.createdAt) || nowIso(),
    structureId: validStructure(asString(input.structureId)),
    dims: sanitizeDims(input.dims),
    boardId: validBoard(asString(input.boardId)),
    layers: sanitizeLayers(input.layers),
    finishes: sanitizeFinishes(input.finishes),
    handoff: sanitizeHandoff(input.handoff),
  };
}

function sanitizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of input) {
    if (typeof t !== "string") continue;
    const clean = t.trim().slice(0, 40);
    if (!clean || seen.has(clean.toLowerCase())) continue;
    seen.add(clean.toLowerCase());
    out.push(clean);
    if (out.length >= 20) break;
  }
  return out;
}

export function sanitizeProject(input: unknown): StudioProject | null {
  if (!isRecord(input)) return null;
  const structureId = validStructure(asString(input.structureId));
  const fallbackDims = STRUCTURES.find((s) => s.id === structureId)?.dims;
  const dims = sanitizeDims(input.dims, fallbackDims ? { L: fallbackDims.L.default, W: fallbackDims.W.default, H: fallbackDims.H.default } : DEFAULT_DIMS);
  const created = asString(input.createdAt) || nowIso();
  const revisions: ProjectRevision[] = [];
  if (Array.isArray(input.revisions)) {
    for (const raw of input.revisions) {
      const rev = sanitizeRevision(raw);
      if (rev) revisions.push(rev);
    }
  }
  return {
    schema: PROJECT_SCHEMA,
    version: PROJECT_VERSION,
    id: typeof input.id === "string" && input.id ? input.id : uid("prj"),
    name: (asString(input.name).trim() || "Untitled project").slice(0, 120),
    customer: asString(input.customer).slice(0, 120),
    sku: asString(input.sku).slice(0, 80),
    quantity: Math.round(clampNum(input.quantity, 0, 0, 100_000_000)),
    structureId,
    dims,
    boardId: validBoard(asString(input.boardId)),
    layers: sanitizeLayers(input.layers),
    finishes: sanitizeFinishes(input.finishes),
    handoff: sanitizeHandoff(input.handoff),
    approval: sanitizeApproval(input.approval),
    revisions,
    tags: sanitizeTags(input.tags),
    thumbnail: typeof input.thumbnail === "string" && input.thumbnail.startsWith("data:image/") ? input.thumbnail : null,
    createdAt: created,
    updatedAt: asString(input.updatedAt) || created,
  };
}

// ---------------------------------------------------------------------------
// Project CRUD (localStorage with in-memory fallback)
// ---------------------------------------------------------------------------

export function createProject(partial: Partial<StudioProject> = {}): StudioProject {
  const now = nowIso();
  const structureId = validStructure(partial.structureId ?? STRUCTURES[0].id);
  const structure = STRUCTURES.find((s) => s.id === structureId)!;
  const dims = sanitizeDims(partial.dims, {
    L: structure.dims.L.default,
    W: structure.dims.W.default,
    H: structure.dims.H.default,
  });
  return {
    schema: PROJECT_SCHEMA,
    version: PROJECT_VERSION,
    id: partial.id ?? uid("prj"),
    name: (partial.name ?? "Untitled project").trim() || "Untitled project",
    customer: partial.customer ?? "",
    sku: partial.sku ?? "",
    quantity: partial.quantity ?? 1000,
    structureId,
    dims,
    boardId: validBoard(partial.boardId ?? structure.materials[0] ?? DEFAULT_BOARD_ID),
    layers: partial.layers ? sanitizeLayers(partial.layers) : [],
    finishes: partial.finishes ? sanitizeFinishes(partial.finishes) : defaultFinishes(),
    handoff: partial.handoff ? sanitizeHandoff(partial.handoff) : defaultHandoff(),
    approval: partial.approval ?? { status: "draft", by: "", note: "", at: null },
    revisions: partial.revisions ?? [],
    tags: sanitizeTags(partial.tags),
    thumbnail: partial.thumbnail ?? null,
    createdAt: partial.createdAt ?? now,
    updatedAt: partial.updatedAt ?? now,
  };
}

export function listProjects(): StudioProject[] {
  const raw = store().getItem(PROJECTS_KEY);
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const projects: StudioProject[] = [];
  for (const item of parsed) {
    const p = sanitizeProject(item);
    if (p) projects.push(p);
  }
  return projects.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
}

function persist(projects: StudioProject[]): void {
  store().setItem(PROJECTS_KEY, JSON.stringify(projects));
}

export function getProject(id: string): StudioProject | null {
  return listProjects().find((p) => p.id === id) ?? null;
}

export function saveProject(project: StudioProject): StudioProject {
  const cleaned = sanitizeProject(project);
  if (!cleaned) throw new Error("Cannot save an invalid project.");
  const next: StudioProject = { ...cleaned, schema: PROJECT_SCHEMA, version: PROJECT_VERSION, updatedAt: nowIso() };
  const all = listProjects().filter((p) => p.id !== next.id);
  all.push(next);
  persist(all);
  return next;
}

export function deleteProject(id: string): boolean {
  const all = listProjects();
  const remaining = all.filter((p) => p.id !== id);
  if (remaining.length === all.length) return false;
  persist(remaining);
  return true;
}

export function duplicateProject(id: string, name?: string): StudioProject | null {
  const source = getProject(id);
  if (!source) return null;
  const copy = createProject({
    ...clone(source),
    id: undefined,
    name: name?.trim() || `${source.name} copy`,
    approval: { status: "draft", by: "", note: "", at: null },
    revisions: [],
    createdAt: undefined,
    updatedAt: undefined,
  });
  return saveProject(copy);
}

export function renameProject(id: string, name: string): StudioProject | null {
  const project = getProject(id);
  if (!project) return null;
  const clean = name.trim().slice(0, 120);
  if (!clean) return project;
  return saveProject({ ...project, name: clean });
}

// ---------------------------------------------------------------------------
// Revisions & approval
// ---------------------------------------------------------------------------

export function snapshotRevision(project: StudioProject, label: string, note = ""): StudioProject {
  const rev: ProjectRevision = {
    id: uid("rev"),
    label: label.trim() || `Revision ${project.revisions.length + 1}`,
    note: note.trim(),
    createdAt: nowIso(),
    structureId: project.structureId,
    dims: clone(project.dims),
    boardId: project.boardId,
    layers: clone(project.layers),
    finishes: clone(project.finishes),
    handoff: clone(project.handoff),
  };
  return { ...project, revisions: [...project.revisions, rev] };
}

export function restoreRevision(project: StudioProject, revisionId: string): StudioProject | null {
  const rev = project.revisions.find((r) => r.id === revisionId);
  if (!rev) return null;
  return {
    ...project,
    structureId: rev.structureId,
    dims: clone(rev.dims),
    boardId: rev.boardId,
    layers: clone(rev.layers),
    finishes: clone(rev.finishes),
    handoff: clone(rev.handoff),
  };
}

export function deleteRevision(project: StudioProject, revisionId: string): StudioProject {
  return { ...project, revisions: project.revisions.filter((r) => r.id !== revisionId) };
}

export function setApproval(project: StudioProject, status: ApprovalStatus, by: string, note = ""): StudioProject {
  return { ...project, approval: { status, by, note: note.trim(), at: nowIso() } };
}

// ---------------------------------------------------------------------------
// Team profiles
// ---------------------------------------------------------------------------

export function listTeam(): TeamProfile[] {
  const raw = store().getItem(TEAM_KEY);
  if (!raw) return clone(DEFAULT_TEAM);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return clone(DEFAULT_TEAM);
    const out: TeamProfile[] = [];
    for (const item of parsed) {
      if (!isRecord(item)) continue;
      const name = asString(item.name).trim().slice(0, 60);
      if (!name) continue;
      out.push({
        id: asString(item.id) || uid("team"),
        name,
        role: asString(item.role).trim().slice(0, 60) || "Team",
      });
    }
    return out.length > 0 ? out : clone(DEFAULT_TEAM);
  } catch {
    return clone(DEFAULT_TEAM);
  }
}

export function saveTeam(team: TeamProfile[]): TeamProfile[] {
  const clean = team
    .map((t) => ({ id: t.id || uid("team"), name: t.name.trim().slice(0, 60), role: t.role.trim().slice(0, 60) || "Team" }))
    .filter((t) => t.name.length > 0);
  store().setItem(TEAM_KEY, JSON.stringify(clean));
  return clean;
}

// ---------------------------------------------------------------------------
// Files & share links
// ---------------------------------------------------------------------------

export type ImportOutcome = { ok: true; project: StudioProject } | { ok: false; error: string };

export function exportProject(project: StudioProject): string {
  return JSON.stringify({ ...project, schema: PROJECT_SCHEMA, version: PROJECT_VERSION }, null, 2);
}

export function importProject(text: string): ImportOutcome {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  if (!isRecord(parsed)) return { ok: false, error: "That file does not contain a project." };
  if (parsed.schema !== undefined && parsed.schema !== PROJECT_SCHEMA) {
    return { ok: false, error: "That JSON is not a CreaseOS project file." };
  }
  if (typeof parsed.version === "number" && parsed.version > PROJECT_VERSION) {
    return { ok: false, error: `This project was made with a newer version (v${parsed.version}).` };
  }
  const project = sanitizeProject(parsed);
  if (!project) return { ok: false, error: "That file does not contain a project." };
  return { ok: true, project };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(code: string): Uint8Array {
  const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function encodeShare(project: StudioProject): string {
  const payload = {
    schema: SHARE_SCHEMA,
    version: PROJECT_VERSION,
    name: project.name,
    customer: project.customer,
    sku: project.sku,
    quantity: project.quantity,
    structureId: project.structureId,
    dims: project.dims,
    boardId: project.boardId,
    layers: project.layers,
    finishes: project.finishes,
    handoff: project.handoff,
    tags: project.tags,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return bytesToBase64Url(bytes);
}

export function decodeShare(code: string): StudioProject | null {
  const cleaned = code.replace(/^#/, "").replace(/^p=/, "").trim();
  if (!cleaned) return null;
  let parsed: unknown;
  try {
    const bytes = base64UrlToBytes(cleaned);
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.schema !== SHARE_SCHEMA) return null;
  return createProject({
    ...(parsed as Partial<StudioProject>),
    id: undefined,
    createdAt: undefined,
    updatedAt: undefined,
    approval: { status: "draft", by: "", note: "", at: null },
    revisions: [],
  });
}

export function shareLink(project: StudioProject, origin: string, basePath = ""): string {
  const base = origin.replace(/\/+$/, "");
  const prefix =
    basePath && basePath !== "/" ? `/${basePath.replace(/^\/+|\/+$/g, "")}` : "";
  return `${base}${prefix}/studio?project=${encodeShare(project)}`;
}
