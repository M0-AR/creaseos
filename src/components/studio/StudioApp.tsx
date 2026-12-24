"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BOARDS,
  CATEGORY_LABELS,
  STRUCTURES,
  boardsFor,
  dielineToCf2,
  dielineToDxf,
  dielineToPdf,
  dielineToSvg,
  fmt,
  getBoard,
  getStructure,
  validateDims,
  type CategoryId,
  type Dims,
} from "@/lib/engine";
import {
  FOIL_COLOURS,
  LAMINATES,
  PRINT_PROCESSES,
  SPECIAL_FINISHES,
  newBarcodeLayer,
  newImageLayer,
  newQrLayer,
  newRectLayer,
  newTextLayer,
  runPrintChecks,
  summarizeChecks,
  defaultPanelId,
  targetBox,
  targetBoxes,
  type ArtworkLayer,
  type PageBox,
  type PrintCheck,
} from "@/lib/tools/layers";
import {
  APPROVAL_STATUSES,
  approvalLabel,
  createProject,
  decodeShare,
  deleteProject,
  deleteRevision,
  duplicateProject,
  exportProject,
  getProject,
  importProject,
  listProjects,
  listTeam,
  restoreRevision,
  saveProject,
  saveTeam,
  setApproval,
  shareLink,
  snapshotRevision,
  type ApprovalStatus,
  type StudioProject,
  type TeamProfile,
} from "@/lib/tools/project";
import {
  PDFX_TARGETS,
  PRESS_CONDITIONS,
  TRAPPING_OWNERS,
  WHITE_INK_MODES,
  buildHandoffReport,
  type HandoffReport,
  type ProjectHandoff,
} from "@/lib/tools/handoff";
import { buildHandoffPdf } from "@/lib/tools/handoffPdf";
import { jdfTicket, xjdfTicket } from "@/lib/tools/jobTicket";
import { PRESS_SHEETS, layoutBlank, sheetsNeeded, type SheetSpec } from "@/lib/tools/nesting";
import { createZip } from "@/lib/tools/zip";
import {
  copyText,
  downloadBytes,
  downloadDataUrl,
  downloadText,
  loadImage,
  rasterizeSvg,
  readFileAsDataUrl,
  readFileAsText,
  svgDataUrl,
} from "@/lib/client/dom";
import { blankTint, buildPrintSvg, safeFileName } from "@/lib/client/printSvg";
import { buildLayoutSvg, printSvgToPdf } from "@/lib/client/printOutputs";
import { APP_BASE_PATH } from "@/lib/client/navigation";
import { exportDielineGlb } from "@/lib/client/glb";
import { BRANDS, dressDieline, getBrand, pickBrand } from "@/lib/art";
import { defaultProjectName } from "@/lib/i18n/ar";
import { readStoredLanguage } from "@/lib/i18n/language";
import LayerInspector from "./LayerInspector";
import StudioPreview3D from "./StudioPreview3D";

const LABEL = "block text-[11px] font-medium text-muted";
const INPUT =
  "mt-0.5 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const BTN =
  "rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark disabled:cursor-not-allowed disabled:opacity-40";
const BTN_DARK =
  "rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-40";
const CARD = "rounded-2xl border border-line bg-white p-4";
const HANDOFF_TONE: Record<HandoffReport["readinessTone"], string> = {
  danger: "bg-red-50 text-red-700",
  warning: "bg-amber-50 text-amber-800",
  info: "bg-brand-soft text-brand-dark",
  success: "bg-emerald-50 text-emerald-700",
};

const KIND_TAG: Record<ArtworkLayer["kind"], string> = {
  text: "TXT",
  rect: "BLK",
  image: "IMG",
  barcode: "BAR",
  qr: "QR",
};

const SAMPLE_BATCH = `sku,quantity,lengthMm,widthMm,heightMm
SKU-001,500,120,80,40
SKU-002,750,160,100,55`;

function localId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function centered(box: PageBox, w: number, h: number): { x: number; y: number } {
  return {
    x: Math.round(Math.max(0, Math.min(box.w - w, (box.w - w) / 2)) * 10) / 10,
    y: Math.round(Math.max(0, Math.min(box.h - h, (box.h - h) / 2)) * 10) / 10,
  };
}

function checkTone(level: PrintCheck["level"]): string {
  switch (level) {
    case "error":
      return "text-red-700";
    case "warning":
      return "text-amber-800";
    case "pass":
      return "text-emerald-700";
    default:
      return "text-muted";
  }
}

interface BootState {
  project: StudioProject | null;
  team: TeamProfile[];
  savedList: StudioProject[];
  notice: string | null;
  approvalBy: string;
}

function bootStudio(queryString: string): BootState {
  if (typeof window === "undefined") {
    return { project: null, team: [], savedList: [], notice: null, approvalBy: "Designer" };
  }
  const sp = new URLSearchParams(queryString);
  const sharedCode = sp.get("project");
  let initial: StudioProject | null = null;
  let notice: string | null = null;
  if (sharedCode) {
    const shared = decodeShare(sharedCode);
    if (shared) {
      initial = shared;
      notice = "Opened a shared project — it is now saved in this browser.";
    } else {
      notice = "That share link could not be read, so your latest project was opened instead.";
    }
  }
  if (!initial) {
    const id = sp.get("id");
    if (id) initial = getProject(id);
  }
  if (!initial) {
    const sid = sp.get("structure");
    const structure = sid ? getStructure(sid) : null;
    if (structure) {
      initial = createProject({
        name: defaultProjectName(readStoredLanguage(), structure.name),
        structureId: structure.id,
        dims: { L: structure.dims.L.default, W: structure.dims.W.default, H: structure.dims.H.default },
        boardId: structure.materials[0],
      });
    }
  }
  if (!initial) {
    const list = listProjects();
    if (list.length > 0) {
      initial = [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    }
  }
  if (!initial) {
    initial = createProject({ name: defaultProjectName(readStoredLanguage()) });
  }
  const loadedTeam = listTeam();
  return {
    project: initial,
    team: loadedTeam,
    savedList: listProjects(),
    notice,
    approvalBy: loadedTeam[0]?.name ?? "Designer",
  };
}

export default function StudioApp() {
  const searchParams = useSearchParams();
  const [boot] = useState<BootState>(() => bootStudio(searchParams.toString()));
  const [project, setProject] = useState<StudioProject | null>(boot.project);
  const [team, setTeam] = useState<TeamProfile[]>(boot.team);
  const [savedList, setSavedList] = useState<StudioProject[]>(boot.savedList);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"design" | "project" | "outputs">("design");
  const [view, setView] = useState<"2d" | "3d">("2d");
  const [showDieline, setShowDieline] = useState(true);
  const [foldT, setFoldT] = useState(1);
  const [spin, setSpin] = useState(false);
  const [notice, setNotice] = useState<string | null>(boot.notice);
  const [storageIssue, setStorageIssue] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [exportOverlay, setExportOverlay] = useState(true);

  const [revLabel, setRevLabel] = useState("");
  const [revNote, setRevNote] = useState("");
  const [approvalBy, setApprovalBy] = useState(boot.approvalBy);
  const [approvalNote, setApprovalNote] = useState("");
  const [teamDraft, setTeamDraft] = useState<TeamProfile[]>(boot.team);

  const [sheetPreset, setSheetPreset] = useState("b2");
  const [batchText, setBatchText] = useState(SAMPLE_BATCH);
  const [batchReport, setBatchReport] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [brandPick, setBrandPick] = useState("");
  const [brandUndo, setBrandUndo] = useState<ArtworkLayer[] | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  // --- Autosave ------------------------------------------------------------
  useEffect(() => {
    if (!project) return;
    const timer = window.setTimeout(() => {
      try {
        saveProject(project);
        setStorageIssue(null);
      } catch {
        setStorageIssue("Browser storage is full — export the project file to keep your work.");
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [project]);

  // --- Derived geometry ----------------------------------------------------
  const structureId = project?.structureId ?? STRUCTURES[0].id;
  const structure = getStructure(structureId) ?? STRUCTURES[0];
  const dimL = project?.dims.L ?? 0;
  const dimW = project?.dims.W ?? 0;
  const dimH = project?.dims.H ?? 0;
  const boardId = project?.boardId ?? structure.materials[0] ?? BOARDS[0].id;
  const dimsError = validateDims(structure, { L: dimL, W: dimW, H: dimH });

  const dieline = useMemo(() => {
    if (dimsError) return null;
    try {
      return structure.build({
        L: dimL,
        W: dimW,
        H: dimH,
        board: getBoard(boardId),
      });
    } catch {
      return null;
    }
  }, [structure, dimL, dimW, dimH, boardId, dimsError]);

  const boxes = useMemo(() => (dieline ? targetBoxes(dieline) : null), [dieline]);
  const layers = useMemo(() => project?.layers ?? [], [project]);
  const selected = layers.find((l) => l.id === selectedId) ?? null;

  const checks = useMemo(() => (dieline ? runPrintChecks(dieline, layers) : []), [dieline, layers]);
  const summary = useMemo(() => summarizeChecks(checks), [checks]);
  const handoffReport = useMemo(
    () => (dieline && project ? buildHandoffReport({ project, dieline, checks }) : null),
    [project, dieline, checks],
  );
  const visibleChecks = checks.filter((c) => c.level !== "pass");
  const passChecks = checks.filter((c) => c.level === "pass");

  const previewSvg = useMemo(() => {
    if (!dieline) return null;
    return buildPrintSvg({
      dieline,
      layers,
      showDieline,
      background: "#ffffff",
      marginMm: 6,
    });
  }, [dieline, layers, showDieline]);

  const sheetPresetDef = PRESS_SHEETS.find((s) => s.id === sheetPreset) ?? PRESS_SHEETS[2];
  const sheetSpec: SheetSpec = {
    width: sheetPresetDef.width,
    height: sheetPresetDef.height,
    gripper: 10,
    tail: 10,
    sides: 5,
    gutter: 6,
    allowRotate: true,
    commonLine: false,
  };
  const layout = dieline ? layoutBlank(dieline.bbox.width, dieline.bbox.height, sheetSpec, "auto") : null;
  const sheetsForRun = layout && project ? sheetsNeeded(project.quantity, layout.perSheet) : null;

  // --- Mutations -----------------------------------------------------------
  function commit(patch: Partial<StudioProject>) {
    setProject((prev) => (prev ? { ...prev, ...patch, updatedAt: new Date().toISOString() } : prev));
  }

  function patchHandoff(patch: Partial<ProjectHandoff>) {
    setProject((prev) =>
      prev ? { ...prev, handoff: { ...prev.handoff, ...patch }, updatedAt: new Date().toISOString() } : prev,
    );
  }

  function patchLayer(id: string, patch: Record<string, unknown>) {
    setProject((prev) =>
      prev
        ? {
            ...prev,
            updatedAt: new Date().toISOString(),
            layers: prev.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as ArtworkLayer) : l)),
          }
        : prev,
    );
  }

  function addLayer(layer: ArtworkLayer) {
    setProject((prev) =>
      prev ? { ...prev, layers: [...prev.layers, layer], updatedAt: new Date().toISOString() } : prev,
    );
  }

  function removeLayer(id: string) {
    setProject((prev) =>
      prev
        ? { ...prev, layers: prev.layers.filter((l) => l.id !== id), updatedAt: new Date().toISOString() }
        : prev,
    );
    if (selectedId === id) setSelectedId(null);
  }

  function duplicateLayer(id: string) {
    if (!project) return;
    const idx = project.layers.findIndex((l) => l.id === id);
    if (idx < 0) return;
    const clone = JSON.parse(JSON.stringify(project.layers[idx])) as ArtworkLayer;
    clone.id = localId("layer");
    clone.name = `${project.layers[idx].name} copy`;
    clone.x += 4;
    clone.y += 4;
    const next = [...project.layers];
    next.splice(idx + 1, 0, clone);
    commit({ layers: next });
    setSelectedId(clone.id);
  }

  function moveLayer(id: string, dir: -1 | 1) {
    if (!project) return;
    const idx = project.layers.findIndex((l) => l.id === id);
    const to = idx + dir;
    if (idx < 0 || to < 0 || to >= project.layers.length) return;
    const next = [...project.layers];
    const [item] = next.splice(idx, 1);
    next.splice(to, 0, item);
    commit({ layers: next });
  }

  // New layers go on the selected layer's target, or on the main front panel when nothing is selected.
  const anchorPanelId: string | null = selected ? selected.panelId : dieline ? defaultPanelId(dieline) : null;

  function anchorBox(): PageBox | null {
    if (!boxes) return null;
    return targetBox(boxes, anchorPanelId);
  }

  function addText() {
    const box = anchorBox();
    if (!box) return;
    const w = Math.min(Math.max(24, box.w * 0.72), 140);
    const h = Math.min(28, Math.max(10, box.h * 0.45));
    const layer = newTextLayer({
      name: "Headline",
      text: "Your brand",
      panelId: anchorPanelId,
      w,
      h,
      ...centered(box, w, h),
    });
    addLayer(layer);
    setSelectedId(layer.id);
  }

  function addRect() {
    const box = anchorBox();
    if (!box) return;
    const w = Math.min(Math.max(20, box.w * 0.6), 90);
    const h = Math.min(Math.max(14, box.h * 0.45), 60);
    const layer = newRectLayer({
      name: "Colour block",
      panelId: anchorPanelId,
      w,
      h,
      fill: "#6d28d9",
      radius: 2,
      ...centered(box, w, h),
    });
    addLayer(layer);
    setSelectedId(layer.id);
  }

  function addBarcode() {
    const box = anchorBox();
    if (!box) return;
    const w = Math.min(48, Math.max(24, box.w * 0.6));
    const h = Math.min(26, Math.max(14, box.h * 0.4));
    const layer = newBarcodeLayer("ean13", "5901234123457", {
      panelId: anchorPanelId,
      w,
      h,
      ...centered(box, w, h),
    });
    addLayer(layer);
    setSelectedId(layer.id);
  }

  function addQr() {
    const box = anchorBox();
    if (!box) return;
    const size = Math.min(32, Math.max(16, Math.min(box.w, box.h) * 0.45));
    const layer = newQrLayer("https://creaseos.example/pack", {
      panelId: anchorPanelId,
      w: size,
      h: size,
      ...centered(box, size, size),
    });
    addLayer(layer);
    setSelectedId(layer.id);
  }

  async function onAddImageFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setNotice("Images must be 8 MB or smaller so projects stay portable.");
      return;
    }
    const box = anchorBox();
    if (!box) return;
    try {
      const src = await readFileAsDataUrl(file);
      const img = await loadImage(src);
      const natW = img.naturalWidth;
      const natH = img.naturalHeight;
      let w = Math.min(box.w * 0.7, 90);
      let h = natW > 0 ? (w * natH) / natW : w * 0.75;
      if (h > box.h * 0.7) {
        h = box.h * 0.7;
        w = natH > 0 ? (h * natW) / natH : h;
      }
      w = Math.max(6, Math.round(w * 10) / 10);
      h = Math.max(6, Math.round(h * 10) / 10);
      const layer = newImageLayer(src, natW, natH, {
        name: file.name.replace(/\.[^.]+$/, "") || "Image",
        panelId: anchorPanelId,
        w,
        h,
        ...centered(box, w, h),
      });
      addLayer(layer);
      setSelectedId(layer.id);
    } catch {
      setNotice("Could not read that image.");
    }
  }

  async function replaceImage(layerId: string, file: File) {
    if (file.size > 8 * 1024 * 1024) {
      setNotice("Images must be 8 MB or smaller.");
      return;
    }
    try {
      const src = await readFileAsDataUrl(file);
      const img = await loadImage(src);
      patchLayer(layerId, { src, naturalW: img.naturalWidth, naturalH: img.naturalHeight });
    } catch {
      setNotice("Could not read that image.");
    }
  }

  function changeStructure(id: string) {
    const next = getStructure(id);
    if (!next) return;
    commit({
      structureId: id,
      dims: { L: next.dims.L.default, W: next.dims.W.default, H: next.dims.H.default },
      boardId: next.materials.includes(boardId) ? boardId : next.materials[0],
    });
    setSelectedId(null);
  }

  // Sample brands: replace the layers with a dressed design; the previous layers can be brought back once.
  const suggestedBrand = pickBrand(structure);
  const chosenBrand = getBrand(brandPick) ?? suggestedBrand;

  function applyBrand() {
    if (!dieline || !project) return;
    setBrandUndo(project.layers);
    commit({ layers: dressDieline(dieline, chosenBrand) });
    setSelectedId(null);
    setNotice("Sample brand applied to every panel.");
  }

  function undoBrand() {
    if (!brandUndo) return;
    commit({ layers: brandUndo });
    setBrandUndo(null);
    setSelectedId(null);
    setNotice("Your previous layers are back.");
  }

  function changeDim(key: keyof Dims, value: string) {
    const v = Number.parseFloat(value);
    if (!Number.isFinite(v)) return;
    commit({ dims: { ...(project?.dims as Dims), [key]: v } });
  }

  // --- Project actions -----------------------------------------------------
  function newProject() {
    const p = createProject({ name: defaultProjectName(readStoredLanguage()) });
    setProject(p);
    setSelectedId(null);
    setShareUrl(null);
    setNotice("Started a fresh project.");
  }

  function openProject(id: string) {
    const found = getProject(id);
    if (!found) {
      setNotice("That project could not be found.");
      return;
    }
    setProject(found);
    setSelectedId(null);
    setShareUrl(null);
    setNotice(`Opened “${found.name}”.`);
  }

  function duplicateCurrent() {
    if (!project) return;
    const copy = duplicateProject(project.id, `${project.name} copy`);
    if (copy) {
      setProject(copy);
      setSavedList(listProjects());
      setNotice(`Duplicated as “${copy.name}”.`);
    }
  }

  function removeSaved(id: string) {
    const ok = deleteProject(id);
    if (!ok) return;
    setSavedList(listProjects());
    if (project?.id === id) {
      setProject(createProject({ name: defaultProjectName(readStoredLanguage()) }));
      setSelectedId(null);
    }
    setNotice("Project deleted from this browser.");
  }

  async function onImportFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setNotice("Project files must be 15 MB or smaller.");
      return;
    }
    const text = await readFileAsText(file);
    const outcome = importProject(text);
    if (!outcome.ok) {
      setNotice(outcome.error);
      return;
    }
    setProject(outcome.project);
    setSelectedId(null);
    setNotice(`Imported “${outcome.project.name}”.`);
  }

  async function saveSnapshot() {
    if (!project) return;
    const next = snapshotRevision(project, revLabel, revNote);
    setProject({ ...next, updatedAt: new Date().toISOString() });
    setRevLabel("");
    setRevNote("");
    setNotice("Revision saved.");
  }

  function doRestore(revId: string) {
    if (!project) return;
    const restored = restoreRevision(project, revId);
    if (!restored) return;
    setProject({ ...restored, updatedAt: new Date().toISOString() });
    setSelectedId(null);
    setNotice("Revision restored — current fields replaced.");
  }

  function doDeleteRevision(revId: string) {
    if (!project) return;
    setProject({ ...deleteRevision(project, revId), updatedAt: new Date().toISOString() });
  }

  function doSetApproval(status: ApprovalStatus) {
    if (!project) return;
    const next = setApproval(project, status, approvalBy, approvalNote);
    setProject({ ...next, updatedAt: new Date().toISOString() });
    setApprovalNote("");
    setNotice(`Approval set to ${approvalLabel(status)}.`);
  }

  async function saveTeamDraft() {
    const saved = saveTeam(teamDraft);
    setTeam(saved);
    setTeamDraft(saved);
    setNotice("Team saved.");
  }

  async function copyShare() {
    if (!project) return;
    const link = shareLink(project, window.location.origin, APP_BASE_PATH);
    setShareUrl(link);
    const ok = await copyText(link);
    setNotice(ok ? "Share link copied to the clipboard." : "Share link ready below — copy it manually.");
  }

  async function exportJson() {
    if (!project) return;
    downloadText(exportProject(project), `${safeFileName(project.name)}.creaseos.json`, "application/json");
  }

  // --- Outputs -------------------------------------------------------------
  async function exportDielinePdf() {
    if (!dieline || !project) return;
    setBusy("dieline-pdf");
    try {
      const bytes = await dielineToPdf(dieline);
      downloadBytes(bytes, `${safeFileName(project.name)}-dieline.pdf`, "application/pdf");
    } finally {
      setBusy(null);
    }
  }

  async function exportArtworkPng() {
    if (!dieline || !project) return;
    setBusy("artwork-png");
    try {
      const built = buildPrintSvg({
        dieline,
        layers: project.layers,
        showDieline: exportOverlay,
        background: "#ffffff",
        marginMm: 6,
      });
      const scale = 2400 / Math.max(built.widthMm, built.heightMm);
      const dataUrl = await rasterizeSvg(
        built.svg,
        Math.max(32, Math.round(built.widthMm * scale)),
        Math.max(32, Math.round(built.heightMm * scale)),
        "#ffffff",
      );
      downloadDataUrl(dataUrl, `${safeFileName(project.name)}-artwork.png`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not render the PNG.");
    } finally {
      setBusy(null);
    }
  }

  function downloadHandoffText() {
    if (!dieline || !project) return;
    const report = buildHandoffReport({ project, dieline, checks });
    downloadText(report.text, `${safeFileName(project.name)}-handoff.txt`, "text/plain;charset=utf-8");
    setNotice("Production handoff report downloaded.");
  }

  function downloadJobTicket(format: "xjdf" | "jdf") {
    if (!dieline || !project) return;
    const base = safeFileName(project.name);
    const input = { project, dieline, dieFile: `${base}-dieline.cf2` };
    if (format === "xjdf") downloadText(xjdfTicket(input), `${base}.xjdf`, "application/vnd.cip4-xjdf+xml");
    else downloadText(jdfTicket(input), `${base}.jdf`, "application/vnd.cip4-jdf+xml");
    setNotice("Job ticket downloaded. Send it with the CF2 die file.");
  }

  async function exportHandoffPdf() {
    if (!dieline || !project) return;
    setBusy("handoff-pdf");
    try {
      const report = buildHandoffReport({ project, dieline, checks });
      const bytes = await buildHandoffPdf(report.text, `${project.name} - production handoff`);
      downloadBytes(bytes, `${safeFileName(project.name)}-handoff.pdf`, "application/pdf");
      setNotice("Production handoff PDF downloaded.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not build the handoff PDF.");
    } finally {
      setBusy(null);
    }
  }

  async function exportProofPdf() {
    if (!dieline || !project) return;
    setBusy("proof-pdf");
    try {
      const built = buildPrintSvg({
        dieline,
        layers: project.layers,
        showDieline: exportOverlay,
        background: "#ffffff",
        marginMm: 6,
      });
      const bytes = await printSvgToPdf(built.svg, built.widthMm, built.heightMm, {
        dpi: 300,
        title: `${project.name} — print proof`,
      });
      downloadBytes(bytes, `${safeFileName(project.name)}-proof.pdf`, "application/pdf");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not build the proof PDF.");
    } finally {
      setBusy(null);
    }
  }

  async function exportProofPack() {
    if (!dieline || !project) return;
    setBusy("proof-pack");
    try {
      const built = buildPrintSvg({
        dieline,
        layers: project.layers,
        showDieline: exportOverlay,
        background: "#ffffff",
        marginMm: 6,
      });
      const scale = 2000 / Math.max(built.widthMm, built.heightMm);
      const dataUrl = await rasterizeSvg(
        built.svg,
        Math.max(32, Math.round(built.widthMm * scale)),
        Math.max(32, Math.round(built.heightMm * scale)),
        "#ffffff",
      );
      const pngBytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (c) => c.charCodeAt(0));
      const pdfBytes = await printSvgToPdf(built.svg, built.widthMm, built.heightMm, {
        dpi: 300,
        title: `${project.name} — print proof`,
      });
      const layoutSvg = layout ? buildLayoutSvg(layout, sheetSpec, `${project.name} — sheet layout`) : null;
      const handoff = buildHandoffReport({ project, dieline, checks });
      const readme = [
        `${project.name}`,
        `Customer: ${project.customer || "—"}   SKU: ${project.sku || "—"}   Quantity: ${project.quantity}`,
        `Structure: ${structure.name} (${structure.code})`,
        `Inside dimensions: ${fmt(project.dims.L)} × ${fmt(project.dims.W)} × ${fmt(project.dims.H)} mm`,
        `Board: ${getBoard(boardId).name}`,
        `Layers: ${project.layers.length}`,
        `Print checks: ${summary.error} errors, ${summary.warning} warnings`,
        `Handoff readiness: ${handoff.readinessLabel}`,
        `Missing handoff details: ${handoff.missing.length > 0 ? handoff.missing.join(", ") : "None"}`,
        "",
        "Files:",
        "- dieline.svg / dieline.dxf — flat dieline (cut red, crease blue)",
        "- dieline.cf2 — CF2 die file for the die maker (1 cut, 2 crease, 3 perforation, 4 partial cut, 41 tear)",
        "- job.xjdf / job.jdf — CIP4 XJDF 2.2 and JDF 1.8 job tickets that point at dieline.cf2",
        "- print.svg / artwork.png / proof.pdf — artwork proof in page order",
        "- handoff.txt — production handoff report (targets, checks, prepress checklist)",
        "- layout.svg — press sheet layout",
        "- project.creaseos.json — editable project file",
        "",
        "Generated locally with CreaseOS.",
      ].join("\n");
      const entries = [
        { name: "dieline.svg", data: dielineToSvg(dieline) },
        { name: "dieline.dxf", data: dielineToDxf(dieline) },
        { name: "dieline.cf2", data: dielineToCf2(dieline) },
        { name: "job.xjdf", data: xjdfTicket({ project, dieline, dieFile: "dieline.cf2" }) },
        { name: "job.jdf", data: jdfTicket({ project, dieline, dieFile: "dieline.cf2" }) },
        { name: "print.svg", data: built.svg },
        { name: "artwork.png", data: pngBytes },
        { name: "proof.pdf", data: pdfBytes },
        { name: "handoff.txt", data: handoff.text },
        ...(layoutSvg ? [{ name: "layout.svg", data: layoutSvg }] : []),
        { name: "project.creaseos.json", data: exportProject(project) },
        { name: "README.txt", data: readme },
      ];
      const zip = createZip(entries);
      downloadBytes(zip, `${safeFileName(project.name)}-proof-pack.zip`, "application/zip");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not build the proof pack.");
    } finally {
      setBusy(null);
    }
  }

  async function exportBatch() {
    if (!project || !dieline) return;
    setBusy("batch");
    try {
      const lines = batchText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith("#"));
      if (lines.length === 0) {
        setNotice("Add at least one CSV row.");
        return;
      }
      if (/^sku\b/i.test(lines[0])) lines.shift();
      const entries: { name: string; data: string }[] = [];
      const report: string[] = ["sku,quantity,lengthMm,widthMm,heightMm,status,note"];
      let okCount = 0;
      lines.slice(0, 60).forEach((line, i) => {
        const cols = line.split(",").map((c) => c.trim());
        const [sku, qtyText, lText, wText, hText, name] = cols;
        const qty = Number.parseFloat(qtyText);
        const L = Number.parseFloat(lText);
        const W = Number.parseFloat(wText);
        const H = Number.parseFloat(hText);
        const dims = { L, W, H };
        const err =
          !sku || cols.length < 5
            ? "expected sku,quantity,lengthMm,widthMm,heightMm"
            : validateDims(structure, dims);
        if (err || !Number.isFinite(qty) || qty <= 0) {
          report.push(`${sku || `row-${i + 1}`},${qtyText ?? ""},${lText ?? ""},${wText ?? ""},${hText ?? ""},error,${err ?? "quantity must be a positive number"}`);
          return;
        }
        try {
          const d = structure.build({ ...dims, board: getBoard(boardId) });
          const base = safeFileName(sku, `sku-${i + 1}`);
          entries.push({ name: `${base}-dieline.svg`, data: dielineToSvg(d) });
          entries.push({ name: `${base}-dieline.dxf`, data: dielineToDxf(d) });
          report.push(`${sku},${qty},${L},${W},${H},ok,${name ?? structure.name}`);
          okCount++;
        } catch (e) {
          report.push(`${sku},${qty},${L},${W},${H},error,${e instanceof Error ? e.message : "build failed"}`);
        }
      });
      const reportText = report.join("\n") + "\n";
      setBatchReport(reportText);
      if (okCount === 0) {
        setNotice("No valid batch rows — check the report below the CSV box.");
        return;
      }
      entries.push({ name: "sku-batch.csv", data: reportText });
      downloadBytes(createZip(entries), `${safeFileName(project.name)}-sku-batch.zip`, "application/zip");
      setNotice(`Batch ZIP built with ${okCount} SKU${okCount === 1 ? "" : "s"}.`);
    } finally {
      setBusy(null);
    }
  }

  async function exportLayoutSvg() {
    if (!layout || !project) return;
    downloadText(
      buildLayoutSvg(layout, sheetSpec, `${project.name} — sheet layout`),
      `${safeFileName(project.name)}-layout.svg`,
      "image/svg+xml",
    );
  }

  async function exportLayoutPdf() {
    if (!layout || !project) return;
    setBusy("layout-pdf");
    try {
      const svg = buildLayoutSvg(layout, sheetSpec, `${project.name} — sheet layout`);
      const bytes = await printSvgToPdf(svg, sheetSpec.width + 36, sheetSpec.height + 36, {
        title: `${project.name} — sheet layout`,
      });
      downloadBytes(bytes, `${safeFileName(project.name)}-layout.pdf`, "application/pdf");
    } finally {
      setBusy(null);
    }
  }

  async function exportGlb() {
    if (!dieline || !project) return;
    setBusy("glb");
    try {
      const bytes = await exportDielineGlb(dieline);
      downloadBytes(bytes, `${safeFileName(project.name)}.glb`, "model/gltf-binary");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not export the 3D model.");
    } finally {
      setBusy(null);
    }
  }

  // --- Render --------------------------------------------------------------
  if (!project) {
    return (
      <div className="grid min-h-[320px] place-items-center rounded-2xl border border-line bg-white p-8 text-sm text-muted">
        Loading studio…
      </div>
    );
  }

  const groups = (Object.keys(CATEGORY_LABELS) as CategoryId[])
    .map((cat) => ({
      cat,
      label: CATEGORY_LABELS[cat],
      items: STRUCTURES.filter((s) => s.category === cat),
    }))
    .filter((g) => g.items.length > 0);

  const boardOptions = boardsFor(structure.materials);
  const teamMembers = team.length > 0 ? team : [{ id: "none", name: "Designer", role: "Artwork" }];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 grow basis-full sm:basis-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">Studio</p>
          <input
            dir="auto"
            value={project.name}
            onChange={(e) => commit({ name: e.target.value })}
            aria-label="Project name"
            className="-ml-1 mt-0.5 w-full max-w-md rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-2xl font-semibold tracking-tight text-ink outline-none transition hover:border-line focus:border-brand focus:bg-white"
          />
          <p className="mt-0.5 text-[11px] text-muted">
            {structure.name} · {`${fmt(project.dims.L)} × ${fmt(project.dims.W)} × ${fmt(project.dims.H)} mm`} ·{" "}
            {`${project.layers.length} ${project.layers.length === 1 ? "layer" : "layers"}`} ·{" "}
            <span className={summary.error > 0 ? "font-medium text-red-700" : "text-emerald-700"}>
              {`${summary.error} ${summary.error === 1 ? "error" : "errors"}`}
            </span>{" "}
            · {`${summary.warning} ${summary.warning === 1 ? "warning" : "warnings"}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
              storageIssue ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {storageIssue ?? "Auto-saved locally"}
          </span>
          <button type="button" onClick={newProject} className={BTN}>
            New project
          </button>
          <button type="button" onClick={duplicateCurrent} className={BTN}>
            Duplicate
          </button>
        </div>
      </div>

      {notice ? (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-brand/20 bg-brand-soft/70 px-4 py-2.5 text-xs text-ink"
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message" className="text-muted hover:text-ink">
            ✕
          </button>
        </div>
      ) : null}
      {storageIssue ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {storageIssue}
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-full border border-line bg-white p-1 text-xs font-semibold">
        {(
          [
            ["design", "Design"],
            ["project", "Project, revisions & team"],
            ["outputs", "Outputs"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              if (id === "project") setSavedList(listProjects());
            }}
            className={`rounded-full px-3.5 py-1.5 transition ${
              tab === id ? "bg-brand text-white" : "text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "design" ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[320px_minmax(0,1fr)_300px]">
          {/* Left: structure + layers */}
          <div className="space-y-4">
            <div className={CARD}>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Structure</h2>
              <label className={`${LABEL} mt-2`} htmlFor="studio-structure">
                Structure
                <select
                  id="studio-structure"
                  value={project.structureId}
                  onChange={(e) => changeStructure(e.target.value)}
                  className={INPUT}
                >
                  {groups.map((g) => (
                    <optgroup key={g.cat} label={g.label}>
                      {g.items.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · {s.code}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(["L", "W", "H"] as const).map((key) => (
                  <label key={key} className={LABEL}>
                    {structure.dims[key].label}
                    <input
                      type="number"
                      step="any"
                      inputMode="decimal"
                      value={project.dims[key]}
                      onChange={(e) => changeDim(key, e.target.value)}
                      className={INPUT}
                    />
                  </label>
                ))}
              </div>
              {dimsError ? <p className="mt-2 text-[11px] text-amber-800">{dimsError}</p> : null}
              <label className={`${LABEL} mt-2`}>
                Board
                <select value={boardId} onChange={(e) => commit({ boardId: e.target.value })} className={INPUT}>
                  {boardOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {`${b.name} · ${fmt(b.caliper, 2)} mm`}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className={CARD}>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Sample brands</h2>
              <label className={`${LABEL} mt-2`} htmlFor="studio-brand">
                Brand
                <select id="studio-brand" value={brandPick} onChange={(e) => setBrandPick(e.target.value)} className={INPUT}>
                  <option value="">{`Best match · ${suggestedBrand.name}`}</option>
                  {BRANDS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {`${b.name} · ${b.industry}`}
                    </option>
                  ))}
                </select>
              </label>
              <p className="mt-2 text-xs font-medium text-ink">{chosenBrand.industry}</p>
              <p className="text-[11px] leading-relaxed text-muted">{chosenBrand.tagline}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" onClick={applyBrand} disabled={!dieline} className={BTN_DARK}>
                  Dress all panels
                </button>
                {brandUndo ? (
                  <button type="button" onClick={undoBrand} className={BTN}>
                    Undo
                  </button>
                ) : null}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Replaces the current layers with artwork for an invented brand. Every piece stays editable.
              </p>
            </div>

            <div className={CARD}>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Layers</h2>
                <span className="text-[11px] text-muted">{`${layers.length} ${layers.length === 1 ? "layer" : "layers"}`}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" onClick={addText} disabled={!dieline} className={BTN}>
                  + Text
                </button>
                <button type="button" onClick={addRect} disabled={!dieline} className={BTN}>
                  + Block
                </button>
                <button type="button" onClick={() => imageInputRef.current?.click()} disabled={!dieline} className={BTN}>
                  + Image
                </button>
                <button type="button" onClick={addBarcode} disabled={!dieline} className={BTN}>
                  + Barcode
                </button>
                <button type="button" onClick={addQr} disabled={!dieline} className={BTN}>
                  + QR
                </button>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  aria-label="Add an image layer"
                  className="sr-only"
                  onChange={(e) => {
                    onAddImageFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                New layers are placed on {selected ? (selected.panelId ? "the selected layer’s panel" : "the whole blank") : "the front panel"} and centered.
              </p>

              {layers.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-line bg-paper px-3 py-4 text-center text-xs text-muted">
                  No artwork yet. Add text, a colour block, an image, a barcode or a QR code.
                </p>
              ) : (
                <ul className="mt-3 space-y-1">
                  {layers.map((layer, index) => (
                    <li key={layer.id}>
                      <div
                        className={`flex items-center gap-1 rounded-xl border px-2 py-1.5 transition ${
                          selectedId === layer.id ? "border-brand bg-brand-soft/60" : "border-line bg-white hover:border-brand/40"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(layer.id)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <span className="w-8 shrink-0 rounded-md bg-paper px-1 py-0.5 text-center font-mono text-[9px] font-semibold uppercase text-muted">
                            {KIND_TAG[layer.kind]}
                          </span>
                          <span className="truncate text-xs font-medium text-ink">{layer.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => patchLayer(layer.id, { visible: !layer.visible })}
                          title={layer.visible ? "Hide layer" : "Show layer"}
                          aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                          className={`rounded px-1 text-[11px] ${layer.visible ? "text-ink" : "text-muted line-through"}`}
                        >
                          {layer.visible ? "On" : "Off"}
                        </button>
                        <button
                          type="button"
                          onClick={() => moveLayer(layer.id, -1)}
                          disabled={index === 0}
                          title="Move down in stacking order"
                          className="rounded px-1 text-xs text-muted hover:text-ink disabled:opacity-25"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveLayer(layer.id, 1)}
                          disabled={index === layers.length - 1}
                          title="Move up in stacking order"
                          className="rounded px-1 text-xs text-muted hover:text-ink disabled:opacity-25"
                        >
                          ↓
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Center: preview */}
          <div className="space-y-4">
            <div className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1 rounded-full border border-line bg-paper p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setView("2d")}
                    aria-pressed={view === "2d"}
                    className={`rounded-full px-3 py-1 transition ${view === "2d" ? "bg-white text-ink shadow-sm" : "text-muted"}`}
                  >
                    2D proof
                  </button>
                  <button
                    type="button"
                    onClick={() => setView("3d")}
                    aria-pressed={view === "3d"}
                    className={`rounded-full px-3 py-1 transition ${view === "3d" ? "bg-white text-ink shadow-sm" : "text-muted"}`}
                  >
                    3D fold
                  </button>
                </div>
                {view === "2d" ? (
                  <label className="flex items-center gap-1.5 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={showDieline}
                      onChange={(e) => setShowDieline(e.target.checked)}
                      className="accent-brand"
                    />
                    Dieline lines
                  </label>
                ) : (
                  <label className="flex items-center gap-1.5 text-xs text-ink">
                    <input type="checkbox" checked={spin} onChange={(e) => setSpin(e.target.checked)} className="accent-brand" />
                    Turntable
                  </label>
                )}
              </div>

              {!dieline ? (
                <div className="mt-3 grid min-h-[280px] place-items-center rounded-xl border border-dashed border-line bg-paper p-6 text-center text-sm text-muted">
                  {dimsError ?? "This structure could not be built with these settings."}
                </div>
              ) : view === "2d" && previewSvg ? (
                <div className="mt-3 grid place-items-center overflow-hidden rounded-xl border border-line bg-[linear-gradient(45deg,#f4f2fa_25%,transparent_25%),linear-gradient(-45deg,#f4f2fa_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f4f2fa_75%),linear-gradient(-45deg,transparent_75%,#f4f2fa_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0px] p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={svgDataUrl(previewSvg.svg)}
                    alt={`Artwork proof for ${project.name}`}
                    className="max-h-[520px] w-auto max-w-full rounded shadow-[0_18px_40px_-30px_rgba(23,18,58,0.55)]"
                  />
                </div>
              ) : dieline ? (
                <div className="relative mt-3 overflow-hidden rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f3efff_70%,#ebe4ff_100%)]">
                  <StudioPreview3D
                    dieline={dieline}
                    layers={layers}
                    boardColor={blankTint(dieline)}
                    fold={foldT}
                    spin={spin}
                    className="h-[420px] w-full"
                  />
                  <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/85 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
                    Drag to orbit · scroll to zoom
                  </span>
                </div>
              ) : null}

              {dieline && view === "3d" ? (
                <label className="mt-3 flex items-center gap-3 text-xs font-medium text-muted">
                  Fold
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={foldT}
                    onChange={(e) => setFoldT(Number(e.target.value))}
                    className="flex-1 accent-brand"
                    aria-label="Fold progress"
                  />
                  <span className="w-9 text-right tabular-nums">{Math.round(foldT * 100)}%</span>
                </label>
              ) : null}
              {selected ? (
                <p className="mt-3 text-[11px] text-muted">
                  Selected: <strong className="text-ink">{selected.name}</strong>{" "}
                  {boxes ? `on ${selected.panelId ? `panel “${dieline?.panels.find((p) => p.id === selected.panelId)?.name ?? selected.panelId}”` : "the whole blank"}` : ""}
                </p>
              ) : null}
            </div>

            {/* Print checks */}
            <div className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Print checks</h2>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
                  <span className={`rounded-full px-2 py-0.5 ${summary.error ? "bg-red-50 text-red-700" : "bg-paper text-muted"}`}>
                    {`${summary.error} errors`}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 ${summary.warning ? "bg-amber-50 text-amber-800" : "bg-paper text-muted"}`}>
                    {`${summary.warning} warnings`}
                  </span>
                  <span className="rounded-full bg-paper px-2 py-0.5 text-muted">{`${summary.pass} passed`}</span>
                </div>
              </div>
              {visibleChecks.length === 0 && passChecks.length === 0 ? (
                <p className="mt-2 text-xs text-muted">Add artwork to run print checks.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {visibleChecks.map((check) => (
                    <li key={check.id}>
                      <button
                        type="button"
                        disabled={!check.layerId}
                        onClick={() => check.layerId && setSelectedId(check.layerId)}
                        className={`block w-full rounded-lg border border-line bg-paper px-3 py-2 text-left text-xs transition ${
                          check.layerId ? "hover:border-brand/40" : "cursor-default"
                        }`}
                      >
                        <span className={`font-semibold ${checkTone(check.level)}`}>
                          {check.level === "error" ? "Error" : check.level === "warning" ? "Warning" : "Note"} · {check.title}
                        </span>
                        <span className="mt-0.5 block leading-relaxed text-muted">{check.detail}</span>
                      </button>
                    </li>
                  ))}
                  {passChecks.length > 0 ? (
                    <li className="pt-1">
                      <details>
                        <summary className="cursor-pointer text-[11px] font-medium text-emerald-700">
                          {`${passChecks.length} passed ${passChecks.length === 1 ? "check" : "checks"}`}
                        </summary>
                        <ul className="mt-1 space-y-1">
                          {passChecks.map((check) => (
                            <li key={check.id} className="text-[11px] leading-relaxed text-muted">
                              <span className="font-medium text-emerald-700">{check.title}</span> — {check.detail}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </li>
                  ) : null}
                </ul>
              )}
            </div>
          </div>

          {/* Right: inspector */}
          <div className={`${CARD} xl:sticky xl:top-20`}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Inspector</h2>
            {selected && boxes && dieline ? (
              <div className="mt-3">
                <LayerInspector
                  layer={selected}
                  dieline={dieline}
                  boxes={boxes}
                  onChange={patchLayer}
                  onReplaceImage={replaceImage}
                  onDelete={removeLayer}
                  onDuplicate={duplicateLayer}
                />
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Select a layer in the Layers list to edit its content, placement and target panel. Every layer is clipped to the
                box it targets, so artwork touching a panel edge stops cleanly at the trim.
              </p>
            )}
          </div>
        </div>
      ) : null}

      {tab === "project" ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
          <div className={CARD}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Project details</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className={LABEL}>
                Project name
                <input value={project.name} onChange={(e) => commit({ name: e.target.value })} className={INPUT} />
              </label>
              <label className={LABEL}>
                Customer
                <input value={project.customer} onChange={(e) => commit({ customer: e.target.value })} className={INPUT} />
              </label>
              <label className={LABEL}>
                SKU / code
                <input value={project.sku} onChange={(e) => commit({ sku: e.target.value })} className={INPUT} />
              </label>
              <label className={LABEL}>
                Quantity
                <input
                  type="number"
                  min={1}
                  value={project.quantity}
                  onChange={(e) => {
                    const v = Number.parseInt(e.target.value, 10);
                    commit({ quantity: Number.isFinite(v) && v > 0 ? v : 1 });
                  }}
                  className={INPUT}
                />
              </label>
              <label className={`${LABEL} sm:col-span-2`}>
                Tags (comma separated)
                <input
                  value={project.tags.join(", ")}
                  onChange={(e) =>
                    commit({
                      tags: e.target.value
                        .split(",")
                        .map((t) => t.trim())
                        .filter((t) => t.length > 0),
                    })
                  }
                  className={INPUT}
                />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={exportJson} className={BTN}>
                Export project JSON
              </button>
              <button type="button" onClick={() => importInputRef.current?.click()} className={BTN}>
                Import project JSON
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => {
                  onImportFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button type="button" onClick={copyShare} className={BTN}>
                Copy share link
              </button>
            </div>
            {shareUrl ? (
              <input
                readOnly
                value={shareUrl}
                onFocus={(e) => e.target.select()}
                aria-label="Share link"
                className={`${INPUT} mt-2 font-mono text-[10px]`}
              />
            ) : null}
          </div>

          <div className={CARD}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Print finishes</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className={LABEL}>
                Print process
                <select
                  value={project.finishes.process}
                  onChange={(e) => commit({ finishes: { ...project.finishes, process: e.target.value } })}
                  className={INPUT}
                >
                  {PRINT_PROCESSES.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                Laminate
                <select
                  value={project.finishes.laminate}
                  onChange={(e) => commit({ finishes: { ...project.finishes, laminate: e.target.value } })}
                  className={INPUT}
                >
                  {LAMINATES.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                Foil
                <select
                  value={project.finishes.foil}
                  onChange={(e) => commit({ finishes: { ...project.finishes, foil: e.target.value } })}
                  className={INPUT}
                >
                  {FOIL_COLOURS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                Special finish
                <select
                  value={project.finishes.special}
                  onChange={(e) => commit({ finishes: { ...project.finishes, special: e.target.value } })}
                  className={INPUT}
                >
                  {SPECIAL_FINISHES.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={project.finishes.insidePrint}
                  onChange={(e) => commit({ finishes: { ...project.finishes, insidePrint: e.target.checked } })}
                  className="accent-brand"
                />
                Inside print
              </label>
              <label className={`${LABEL} sm:col-span-2`}>
                Finishing notes
                <textarea
                  value={project.finishes.notes}
                  onChange={(e) => commit({ finishes: { ...project.finishes, notes: e.target.value } })}
                  rows={2}
                  className={INPUT}
                />
              </label>
            </div>
          </div>

          <div className={`${CARD} lg:col-span-2`}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Production handoff</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Targets for the printer and prepress. Studio does not generate PDF/X, ICC conversions, trapping or
              overprint, white-ink/spot separations, font outlining or transparency flattening — this records the target
              and who owns each step.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className={`${LABEL} sm:col-span-2`}>
                Production route
                <input
                  value={project.handoff.productionRoute}
                  placeholder="e.g. Sheetfed offset + matte lamination"
                  onChange={(e) => patchHandoff({ productionRoute: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Reference print condition
                <select
                  value={project.handoff.pressCondition}
                  onChange={(e) => patchHandoff({ pressCondition: e.target.value as ProjectHandoff["pressCondition"] })}
                  className={INPUT}
                >
                  {PRESS_CONDITIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                PDF/X target
                <select
                  value={project.handoff.pdfxTarget}
                  onChange={(e) => patchHandoff({ pdfxTarget: e.target.value as ProjectHandoff["pdfxTarget"] })}
                  className={INPUT}
                >
                  {PDFX_TARGETS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={`${LABEL} sm:col-span-2`}>
                Output intent / ICC profile
                <input
                  value={project.handoff.outputIntent}
                  placeholder="e.g. FOGRA39L coated, printer-supplied profile"
                  onChange={(e) => patchHandoff({ outputIntent: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Trapping / overprint owner
                <select
                  value={project.handoff.trappingOwner}
                  onChange={(e) => patchHandoff({ trappingOwner: e.target.value as ProjectHandoff["trappingOwner"] })}
                  className={INPUT}
                >
                  {TRAPPING_OWNERS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                White ink
                <select
                  value={project.handoff.whiteInk}
                  onChange={(e) => patchHandoff({ whiteInk: e.target.value as ProjectHandoff["whiteInk"] })}
                  className={INPUT}
                >
                  {WHITE_INK_MODES.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                Total ink limit (%)
                <input
                  value={project.handoff.totalInkLimitPct}
                  inputMode="numeric"
                  placeholder="e.g. 300"
                  onChange={(e) => patchHandoff({ totalInkLimitPct: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className={`${LABEL} sm:col-span-2 lg:col-span-3`}>
                Handoff notes
                <textarea
                  value={project.handoff.notes}
                  placeholder="Press, substrate, finishing, delivery or approval instructions for the printer."
                  onChange={(e) => patchHandoff({ notes: e.target.value })}
                  rows={2}
                  className={INPUT}
                />
              </label>
            </div>
          </div>

          <div className={CARD}>
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Approval</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  project.approval.status === "approved"
                    ? "bg-emerald-50 text-emerald-700"
                    : project.approval.status === "changes-requested"
                      ? "bg-red-50 text-red-700"
                      : project.approval.status === "in-review"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-paper text-muted"
                }`}
              >
                {approvalLabel(project.approval.status)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted">
              {project.approval.at
                ? `Set by ${project.approval.by || "—"}${project.approval.note ? ` — “${project.approval.note}”` : ""}`
                : "No approval decision recorded yet."}
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className={LABEL}>
                Approver
                <select value={approvalBy} onChange={(e) => setApprovalBy(e.target.value)} className={INPUT}>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name} · {m.role}
                    </option>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                Note
                <input value={approvalNote} onChange={(e) => setApprovalNote(e.target.value)} className={INPUT} />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {APPROVAL_STATUSES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => doSetApproval(s.id)}
                  className={`${BTN} ${project.approval.status === s.id ? "border-brand bg-brand-soft/70 text-ink" : ""}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className={CARD}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Team</h2>
            <div className="mt-3 space-y-2">
              {teamDraft.map((member, i) => (
                <div key={member.id} className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
                  <input
                    value={member.name}
                    aria-label="Team member name"
                    onChange={(e) =>
                      setTeamDraft((prev) =>
                        prev.map((m, j) => (j === i ? { ...m, name: e.target.value } : m)),
                      )
                    }
                    className={INPUT}
                  />
                  <input
                    value={member.role}
                    aria-label="Team member role"
                    onChange={(e) =>
                      setTeamDraft((prev) =>
                        prev.map((m, j) => (j === i ? { ...m, role: e.target.value } : m)),
                      )
                    }
                    className={INPUT}
                  />
                  <button
                    type="button"
                    onClick={() => setTeamDraft((prev) => prev.filter((_, j) => j !== i))}
                    aria-label={`Remove ${member.name}`}
                    className="rounded-lg border border-line px-2 text-xs text-muted transition hover:border-red-300 hover:text-red-700"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setTeamDraft((prev) => [...prev, { id: localId("team"), name: "New member", role: "Reviewer" }])
                }
                className={BTN}
              >
                + Add member
              </button>
              <button type="button" onClick={saveTeamDraft} className={BTN_DARK}>
                Save team
              </button>
            </div>
          </div>

          <div className={CARD}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Revisions</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className={LABEL}>
                Label
                <input value={revLabel} onChange={(e) => setRevLabel(e.target.value)} placeholder="Artwork v2" className={INPUT} />
              </label>
              <label className={LABEL}>
                Note
                <input value={revNote} onChange={(e) => setRevNote(e.target.value)} placeholder="What changed?" className={INPUT} />
              </label>
            </div>
            <button type="button" onClick={saveSnapshot} className={`${BTN_DARK} mt-2`}>
              Save revision snapshot
            </button>
            {project.revisions.length === 0 ? (
              <p className="mt-3 text-xs text-muted">No revisions yet — snapshot the artwork before big changes.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {[...project.revisions].reverse().map((rev) => (
                  <li key={rev.id} className="rounded-xl border border-line bg-paper px-3 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink">{rev.label}</p>
                        <p className="text-[11px] text-muted">
                          {`${rev.layers.length} ${rev.layers.length === 1 ? "layer" : "layers"} · ${rev.structureId} ·`}{" "}
                          {new Date(rev.createdAt).toLocaleString()}
                          {rev.note ? ` — ${rev.note}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button type="button" onClick={() => doRestore(rev.id)} className={BTN}>
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => doDeleteRevision(rev.id)}
                          aria-label={`Delete revision ${rev.label}`}
                          className="rounded-full border border-line px-2 py-1 text-xs text-muted transition hover:border-red-300 hover:text-red-700"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={CARD}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Projects in this browser</h2>
            {savedList.length === 0 ? (
              <p className="mt-2 text-xs text-muted">Nothing saved yet.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {[...savedList]
                  .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                  .map((p) => (
                    <li
                      key={p.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                        p.id === project.id ? "border-brand bg-brand-soft/50" : "border-line bg-paper"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">{p.name}</p>
                        <p className="text-[11px] text-muted">
                          {p.customer || "No customer"} · {p.sku || "No SKU"} · {`${p.layers.length} ${p.layers.length === 1 ? "layer" : "layers"}`}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => openProject(p.id)} className={BTN}>
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSaved(p.id)}
                          aria-label={`Delete saved project ${p.name}`}
                          className="rounded-full border border-line px-2 py-1 text-xs text-muted transition hover:border-red-300 hover:text-red-700"
                        >
                          ✕
                        </button>
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}

      {tab === "outputs" ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
          <div className={`${CARD} lg:col-span-2`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Production handoff</h2>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Printer-facing report of the project, artwork, checks and prepress work still required. This is not a
                  PDF/X certificate or a press-ready file.
                </p>
              </div>
              {handoffReport ? (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${HANDOFF_TONE[handoffReport.readinessTone]}`}
                >
                  {handoffReport.readinessLabel}
                </span>
              ) : null}
            </div>
            {handoffReport ? (
              <>
                <div className="mt-3 grid gap-2 sm:grid-cols-4">
                  <div className="rounded-xl border border-line bg-paper px-3 py-2">
                    <span className="block text-[11px] text-muted">Print errors</span>
                    <span className="text-sm font-semibold tabular-nums text-ink">{handoffReport.summary.errors}</span>
                  </div>
                  <div className="rounded-xl border border-line bg-paper px-3 py-2">
                    <span className="block text-[11px] text-muted">Warnings / notes</span>
                    <span className="text-sm font-semibold tabular-nums text-ink">
                      {handoffReport.summary.warnings} / {handoffReport.summary.infos}
                    </span>
                  </div>
                  <div className="rounded-xl border border-line bg-paper px-3 py-2">
                    <span className="block text-[11px] text-muted">Checks passed</span>
                    <span className="text-sm font-semibold tabular-nums text-ink">{handoffReport.summary.passes}</span>
                  </div>
                  <div className="rounded-xl border border-line bg-paper px-3 py-2">
                    <span className="block text-[11px] text-muted">Handoff fields missing</span>
                    <span className="text-sm font-semibold tabular-nums text-ink">{handoffReport.missing.length}</span>
                  </div>
                </div>
                {handoffReport.missing.length > 0 ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-amber-800">
                    Complete in Project → Production handoff or Outputs → Production handoff: {handoffReport.missing.join(", ")}.
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={downloadHandoffText} className={BTN_DARK}>
                    Handoff report (.txt)
                  </button>
                  <button type="button" disabled={busy === "handoff-pdf"} onClick={exportHandoffPdf} className={BTN}>
                    {busy === "handoff-pdf" ? "Building…" : "Handoff report (.pdf)"}
                  </button>
                  <button type="button" onClick={() => downloadJobTicket("xjdf")} className={BTN}>
                    Job ticket (XJDF 2.2)
                  </button>
                  <button type="button" onClick={() => downloadJobTicket("jdf")} className={BTN}>
                    Job ticket (JDF 1.8)
                  </button>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  The job tickets carry the name, quantity, size, structure code, board, print condition and these
                  handoff details for the printer&apos;s workflow, and point at the CF2 die file.
                </p>
                <details className="mt-3 rounded-xl border border-line bg-paper p-3">
                  <summary className="cursor-pointer text-xs font-semibold text-ink">Preview report</summary>
                  <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-ink">
                    {handoffReport.text}
                  </pre>
                </details>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  Studio does not generate PDF/X, ICC conversion, trapping/overprint, transparency flattening, font
                  outlining, white-ink or spot separations, total-ink calculations or ISO 19593-1 processing-step layers.
                  The report records targets and ownership for prepress.
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs text-muted">Set valid dimensions to build the handoff report.</p>
            )}
          </div>

          <div className={CARD}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Dieline files</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              The flat structure with cut and crease layers at true size. DXF uses CUT and CREASE layers; PDF includes the
              specification header.
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              CF2 is the plain-text die file that die makers and sample tables read.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!dieline}
                onClick={() =>
                  dieline &&
                  downloadText(dielineToSvg(dieline), `${safeFileName(project.name)}-dieline.svg`, "image/svg+xml")
                }
                className={BTN}
              >
                Dieline SVG
              </button>
              <button
                type="button"
                disabled={!dieline}
                onClick={() =>
                  dieline &&
                  downloadText(dielineToDxf(dieline), `${safeFileName(project.name)}-dieline.dxf`, "application/dxf")
                }
                className={BTN}
              >
                Dieline DXF
              </button>
              <button
                type="button"
                disabled={!dieline}
                onClick={() =>
                  dieline &&
                  downloadText(dielineToCf2(dieline), `${safeFileName(project.name)}-dieline.cf2`, "application/octet-stream")
                }
                className={BTN}
              >
                Dieline CF2
              </button>
              <button type="button" disabled={!dieline || busy === "dieline-pdf"} onClick={exportDielinePdf} className={BTN}>
                {busy === "dieline-pdf" ? "Building…" : "Dieline PDF"}
              </button>
              <button type="button" disabled={!dieline || busy === "glb"} onClick={exportGlb} className={BTN}>
                {busy === "glb" ? "Exporting…" : "3D model (.glb)"}
              </button>
            </div>
          </div>

          <div className={CARD}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Artwork proof</h2>
            <label className="mt-2 flex items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={exportOverlay}
                onChange={(e) => setExportOverlay(e.target.checked)}
                className="accent-brand"
              />
              Include dieline lines on top
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={!dieline || busy === "proof-pdf"} onClick={exportProofPdf} className={BTN_DARK}>
                {busy === "proof-pdf" ? "Rendering…" : "Print proof PDF (300 dpi)"}
              </button>
              <button type="button" disabled={!dieline || busy === "artwork-png"} onClick={exportArtworkPng} className={BTN}>
                {busy === "artwork-png" ? "Rendering…" : "Artwork PNG"}
              </button>
              <button type="button" disabled={!dieline || busy === "proof-pack"} onClick={exportProofPack} className={BTN}>
                {busy === "proof-pack" ? "Packing…" : "Full proof pack (.zip)"}
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              The proof pack bundles dieline SVG/DXF, print SVG, artwork PNG, proof PDF, handoff.txt, sheet layout, the
              editable project file and a README.
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              It also holds the CF2 die file and the XJDF and JDF job tickets.
            </p>
          </div>

          <div className={CARD}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Press sheet</h2>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label className={LABEL}>
                Sheet
                <select value={sheetPreset} onChange={(e) => setSheetPreset(e.target.value)} className={INPUT}>
                  {PRESS_SHEETS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="rounded-xl border border-line bg-paper px-3 py-2">
                <span className="block text-[11px] text-muted">Best layout</span>
                <span className="text-sm font-semibold tabular-nums text-ink">
                  {layout ? `${layout.perSheet} up${layout.rotated ? " (rotated)" : ""}` : "—"}
                </span>
              </div>
            </div>
            {layout && dieline ? (
              <>
                <div className="mt-3 overflow-hidden rounded-xl border border-line bg-white p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={svgDataUrl(buildLayoutSvg(layout, sheetSpec, `${project.name} — sheet layout`))}
                    alt="Press sheet layout"
                    className="mx-auto h-auto max-h-[260px] w-auto max-w-full"
                  />
                </div>
                <p className="mt-2 text-[11px] text-muted">
                  Blank {`${fmt(dieline.bbox.width, 0)} × ${fmt(dieline.bbox.height, 0)} mm`} · {project.quantity} packs →{" "}
                  {sheetsForRun ?? "—"} sheets at {layout.perSheet} up (no spoilage added).
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={exportLayoutSvg} className={BTN}>
                    Layout SVG
                  </button>
                  <button type="button" disabled={busy === "layout-pdf"} onClick={exportLayoutPdf} className={BTN}>
                    {busy === "layout-pdf" ? "Building…" : "Layout PDF"}
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs text-muted">Fix the dimensions to lay the blank out on a sheet.</p>
            )}
          </div>

          <div className={CARD}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">SKU batch</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              One SKU per line: <code className="font-mono">sku,quantity,lengthMm,widthMm,heightMm[,name]</code>. Every row
              is built with the current structure and board; valid rows produce their own SVG and DXF inside a ZIP.
            </p>
            <label className={`${LABEL} mt-2`} htmlFor="studio-batch">
              CSV rows
              <textarea
                id="studio-batch"
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                rows={5}
                spellCheck={false}
                className={`${INPUT} font-mono text-[11px] leading-relaxed`}
              />
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" disabled={!dieline || busy === "batch"} onClick={exportBatch} className={BTN_DARK}>
                {busy === "batch" ? "Building batch…" : "Build SKU batch ZIP"}
              </button>
            </div>
            {batchReport ? (
              <pre className="mt-3 max-h-40 overflow-auto rounded-xl border border-line bg-paper p-3 font-mono text-[10px] leading-relaxed text-ink">
                {batchReport}
              </pre>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
