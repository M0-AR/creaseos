"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import DielineSvg from "./DielineSvg";
import Scene3D from "./Scene3D";
import { dressDieline, pickBrand } from "@/lib/art";
import { frontPanelOf } from "@/lib/client/front";
import { CAMERA_ANGLES, getScene } from "@/lib/client/scenes";
import { insideFromConvention, sizesApply, structureSizes, type SizeSets } from "@/lib/engine/sizes";
import { DECKS, DEFAULT_CLEARANCE_MM, deckDims, deckFit, deckSpace, type DeckId } from "@/lib/tools/cardDeck";
import {
  CATEGORY_LABELS,
  STRUCTURES,
  getPresets,
  dielineToCf2,
  dielineToDxf,
  dielineToPdf,
  dielineToSvg,
  fmt,
  fromMm,
  getBoard,
  getStructure,
  toMm,
  validateDims,
  type CategoryId,
  type Convention,
  type Dims,
  type DimSpec,
  type Board,
  type StructureDef,
  type Unit,
} from "@/lib/engine";

const UNITS: Unit[] = ["mm", "cm", "in"];
export const CONVENTIONS: { id: Convention; label: string; hint: string }[] = [
  { id: "inside", label: "Inside", hint: "Internal dimensions — what fits inside the box" },
  { id: "mfg", label: "Manufacturer's", hint: "Crease to crease on the flat blank: inside plus this structure's score allowance" },
  { id: "outside", label: "Outside", hint: "Outside of the folded pack: inside plus every board layer at the ends" },
];
/** Shown instead of the choice when L, W and H are not a box's length, width and height. */
export const AS_ENTERED_HINT = "This structure's sizes are not a box's length, width and height, so they are used as entered.";

const SCENE = getScene("porcelain-sweep");
const CAM = CAMERA_ANGLES[SCENE.camera];
const WIDE_QUERY = "(min-width: 1024px)";

/** True on screens wide enough to show the flat blank and the 3D preview side by side. */
function useWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(WIDE_QUERY);
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
}

/** Sizes for this structure, or the entered size three times when the blank cannot be built. */
export function safeSizes(structure: StructureDef, inside: Dims, board: Board): SizeSets {
  try {
    return structureSizes(structure, inside, board);
  } catch {
    return { inside, mfg: inside, outside: inside };
  }
}

interface TextDims {
  L: string;
  W: string;
  H: string;
}

interface GeneratorProps {
  initialStyleId?: string;
  initialBoardId?: string;
  initialDims?: Dims;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function parseNum(text: string): number {
  const v = Number.parseFloat(text.replace(",", "."));
  return Number.isFinite(v) ? v : NaN;
}

function parseDims(text: TextDims): Dims {
  return { L: parseNum(text.L), W: parseNum(text.W), H: parseNum(text.H) };
}

function formatInput(v: number): string {
  return String(Math.round(v * 1000) / 1000);
}

function textFor(structure: StructureDef, inside: Dims, convention: Convention, board: Board, unit: Unit): TextDims {
  const shown = safeSizes(structure, inside, board)[convention];
  return {
    L: formatInput(fromMm(shown.L, unit)),
    W: formatInput(fromMm(shown.W, unit)),
    H: formatInput(fromMm(shown.H, unit)),
  };
}

function clampToSpec(structure: StructureDef, dims: Dims): Dims {
  const fix = (v: number, spec: DimSpec) =>
    Number.isFinite(v) ? Math.min(spec.max, Math.max(spec.min, v)) : spec.default;
  return {
    L: fix(dims.L, structure.dims.L),
    W: fix(dims.W, structure.dims.W),
    H: fix(dims.H, structure.dims.H),
  };
}

function initState(props: GeneratorProps) {
  const structure = (props.initialStyleId && getStructure(props.initialStyleId)) || STRUCTURES[0];
  const boardId =
    props.initialBoardId && structure.materials.includes(props.initialBoardId)
      ? props.initialBoardId
      : structure.materials[0];
  const board = getBoard(boardId);
  const defaults: Dims = {
    L: structure.dims.L.default,
    W: structure.dims.W.default,
    H: structure.dims.H.default,
  };
  const inside = props.initialDims ? clampToSpec(structure, props.initialDims) : defaults;
  return {
    structure,
    boardId,
    text: textFor(structure, inside, "inside", board, "mm"),
  };
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const SELECT_CLASS =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";

const TAB_CLASS = "rounded-full px-3.5 py-1.5 text-sm font-medium transition";

export default function DielineGenerator(props: GeneratorProps) {
  const [init] = useState(() => initState(props));
  const [styleId, setStyleId] = useState(init.structure.id);
  const [boardId, setBoardId] = useState(init.boardId);
  const [unit, setUnit] = useState<Unit>("mm");
  const [convention, setConvention] = useState<Convention>("inside");
  const [text, setText] = useState<TextDims>(init.text);
  const [view, setView] = useState<"flat" | "fold">("flat");
  const [t, setT] = useState(1);
  const [busy, setBusy] = useState(false);
  /** The size preset last picked; cleared when a size is typed or the structure changes. */
  const [presetId, setPresetId] = useState("");

  const structure = getStructure(styleId) ?? STRUCTURES[0];

  // Keep the URL in step with the chosen structure and board so the page heading,
  // the browser title and a copied link always describe what is on screen.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("style") === styleId && params.get("board") === boardId) return;
    // Sizes in the link belong to the structure they came with.
    if (params.get("style") !== styleId) for (const key of ["L", "W", "H"]) params.delete(key);
    params.set("style", styleId);
    params.set("board", boardId);
    // Passing null (not Next.js's own state) lets the router see the change and update useSearchParams.
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [styleId, boardId]);
  const board = getBoard(
    structure.materials.includes(boardId) ? boardId : structure.materials[0],
  );
  const applies = sizesApply(structure);
  /** Where sizes do not apply, the numbers are used as entered. */
  const conv: Convention = applies ? convention : "inside";
  const wide = useWide();
  const [artworkOn, setArtworkOn] = useState(true);
  const [rotationY, setRotationY] = useState(CAM.azimuth);
  const [tiltX, setTiltX] = useState(CAM.elevation);
  const [zoom, setZoom] = useState(CAM.zoom);

  const result = useMemo(() => {
    const raw = parseDims(text);
    if (![raw.L, raw.W, raw.H].every(Number.isFinite)) {
      return { error: "Enter a number for Length, Width and Height." } as const;
    }
    const entered: Dims = {
      L: toMm(raw.L, unit),
      W: toMm(raw.W, unit),
      H: toMm(raw.H, unit),
    };
    try {
      const solved = insideFromConvention(structure, conv, entered, board);
      const inside: Dims = { L: round3(solved.L), W: round3(solved.W), H: round3(solved.H) };
      let dimSets = structureSizes(structure, inside, board);
      // The solve clamps to the size range: when it could not reach the entry, report the range like an inside entry.
      const got = dimSets[conv];
      if ((["L", "W", "H"] as const).some((k) => Math.abs(got[k] - entered[k]) > 0.05)) {
        const estimate: Dims = {
          L: entered.L - (got.L - inside.L),
          W: entered.W - (got.W - inside.W),
          H: entered.H - (got.H - inside.H),
        };
        const err = validateDims(structure, estimate);
        if (err) return { error: err } as const;
      }
      const err = validateDims(structure, inside);
      if (err) return { error: err } as const;
      const dieline = structure.build({ ...inside, board });
      dimSets = structureSizes(structure, inside, board);
      return { dieline, dimSets } as const;
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : "Could not build this dieline.",
      } as const;
    }
  }, [structure, board, text, unit, conv]);

  const dieline = "dieline" in result ? result.dieline : null;
  const dimSets = "dimSets" in result ? result.dimSets : null;
  const error = "error" in result ? result.error : null;

  const artwork = useMemo(
    () => (dieline && artworkOn ? dressDieline(dieline, pickBrand(structure)) : undefined),
    [dieline, artworkOn, structure],
  );
  const front = useMemo(() => (dieline ? frontPanelOf(dieline) : null), [dieline]);

  /** The size range under each field, in the chosen measure. */
  const ranges = useMemo(() => {
    const lo = safeSizes(structure, { L: structure.dims.L.min, W: structure.dims.W.min, H: structure.dims.H.min }, board)[conv];
    const hi = safeSizes(structure, { L: structure.dims.L.max, W: structure.dims.W.max, H: structure.dims.H.max }, board)[conv];
    return { lo, hi };
  }, [structure, board, conv]);

  const groups = (Object.keys(CATEGORY_LABELS) as CategoryId[])
    .map((cat) => ({
      cat,
      label: CATEGORY_LABELS[cat],
      items: STRUCTURES.filter((s) => s.category === cat),
    }))
    .filter((g) => g.items.length > 0);

  function handleStyle(id: string) {
    const next = getStructure(id);
    if (!next) return;
    const nextBoardId = next.materials.includes(boardId) ? boardId : next.materials[0];
    const defaults: Dims = {
      L: next.dims.L.default,
      W: next.dims.W.default,
      H: next.dims.H.default,
    };
    setPresetId("");
    setStyleId(next.id);
    setBoardId(nextBoardId);
    setText(textFor(next, defaults, sizesApply(next) ? convention : "inside", getBoard(nextBoardId), unit));
  }

  function handleUnit(nextUnit: Unit) {
    if (nextUnit === unit) return;
    const raw = parseDims(text);
    if ([raw.L, raw.W, raw.H].every(Number.isFinite)) {
      setText({
        L: formatInput(fromMm(toMm(raw.L, unit), nextUnit)),
        W: formatInput(fromMm(toMm(raw.W, unit), nextUnit)),
        H: formatInput(fromMm(toMm(raw.H, unit), nextUnit)),
      });
    }
    setUnit(nextUnit);
  }

  /** Switching the measure keeps the same box: the fields show its size in the new measure. */
  function handleConvention(next: Convention) {
    if (dimSets) setText(textFor(structure, dimSets.inside, next, board, unit));
    setConvention(next);
  }

  /** Changing the board keeps the inside size; the fields follow when they show another measure. */
  function handleBoard(id: string) {
    setBoardId(id);
    if (dimSets && conv !== "inside") setText(textFor(structure, dimSets.inside, conv, getBoard(id), unit));
  }

  function fillInside(inside: Dims) {
    setPresetId("");
    setText(textFor(structure, inside, conv, board, unit));
  }

  function setDim(key: keyof TextDims, value: string) {
    setPresetId("");
    setText((prev) => ({ ...prev, [key]: value }));
  }

  function handleReset() {
    fillInside({ L: structure.dims.L.default, W: structure.dims.W.default, H: structure.dims.H.default });
  }

  async function handleExport(kind: "svg" | "dxf" | "cf2" | "pdf") {
    if (!dieline || busy) return;
    const base = `${dieline.styleId}-${fmt(dieline.dims.L)}x${fmt(dieline.dims.W)}x${fmt(dieline.dims.H)}mm`;
    setBusy(true);
    try {
      if (kind === "svg") {
        download(new Blob([dielineToSvg(dieline)], { type: "image/svg+xml" }), `${base}.svg`);
      } else if (kind === "dxf") {
        download(new Blob([dielineToDxf(dieline)], { type: "text/plain" }), `${base}.dxf`);
      } else if (kind === "cf2") {
        download(new Blob([dielineToCf2(dieline)], { type: "text/plain" }), `${base}.cf2`);
      } else {
        const bytes = await dielineToPdf(dieline);
        const buffer = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(buffer).set(bytes);
        download(new Blob([buffer], { type: "application/pdf" }), `${base}.pdf`);
      }
    } finally {
      setBusy(false);
    }
  }

  const displayValue = (v: number) => Math.round(fromMm(v, unit) * 100) / 100;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="rounded-2xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(23,18,58,0.04)]">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight">Specification</h2>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-brand transition hover:text-brand-dark"
          >
            Reset dims
          </button>
        </div>

        <label className="mt-4 block">
          <span className="text-xs font-medium text-muted">Structure</span>
          <select
            value={structure.id}
            onChange={(e) => handleStyle(e.target.value)}
            className={SELECT_CLASS}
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

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-medium text-muted">Units</span>
            <select
              value={unit}
              onChange={(e) => handleUnit(e.target.value as Unit)}
              className={SELECT_CLASS}
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u === "in" ? "inches" : u === "cm" ? "centimetres" : "millimetres"}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted">Measure</span>
            <select
              value={conv}
              disabled={!applies}
              onChange={(e) => handleConvention(e.target.value as Convention)}
              className={`${SELECT_CLASS} disabled:cursor-not-allowed disabled:bg-paper disabled:text-muted`}
            >
              {applies ? (
                CONVENTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))
              ) : (
                <option value="inside">As entered</option>
              )}
            </select>
          </label>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
          {applies ? CONVENTIONS.find((c) => c.id === conv)?.hint : AS_ENTERED_HINT}
        </p>

        {getPresets(structure.id).length > 0 ? (
          <label className="mt-4 block">
            <span className="text-xs font-medium text-muted">Size preset</span>
            <select
              value={getPresets(structure.id).some((x) => x.id === presetId) ? presetId : ""}
              onChange={(e) => {
                const p = getPresets(structure.id).find((x) => x.id === e.target.value);
                setPresetId(p?.id ?? "");
                if (p) setText(textFor(structure, { L: p.L, W: p.W, H: p.H }, conv, board, unit));
              }}
              className={SELECT_CLASS}
            >
              <option value="">Choose a product size…</option>
              {getPresets(structure.id).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="mt-4 grid grid-cols-3 gap-3">
          {(["L", "W", "H"] as const).map((key) => {
            const spec = structure.dims[key];
            return (
              <label key={key} className="block">
                <span className="flex items-baseline justify-between gap-1 text-xs font-medium text-muted">
                  <span>{spec.label}</span>
                </span>
                <div className="mt-1 flex items-center rounded-lg border border-line bg-white transition focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={text[key]}
                    onChange={(e) => setDim(key, e.target.value)}
                    className="w-full min-w-0 bg-transparent px-2.5 py-2 text-sm outline-none"
                    aria-label={`${spec.label} in ${unit}`}
                  />
                  <span className="pr-2 text-[11px] text-muted">{unit}</span>
                </div>
                <span className="mt-1 block text-[11px] text-muted">
                  {`${displayValue(ranges.lo[key])}–${displayValue(ranges.hi[key])}`}
                </span>
              </label>
            );
          })}
        </div>

        <label className="mt-4 block">
          <span className="text-xs font-medium text-muted">Board</span>
          <select
            value={board.id}
            onChange={(e) => handleBoard(e.target.value)}
            className={SELECT_CLASS}
          >
            {structure.materials.map((id) => {
              const b = getBoard(id);
              return (
                <option key={b.id} value={b.id}>
                  {`${b.name} — ${fmt(b.caliper, 2)} mm`}
                </option>
              );
            })}
          </select>
          <span className="mt-1.5 block text-[11px] leading-relaxed text-muted">
            {board.note}
          </span>
        </label>

        <CardDeckHelper structure={structure} board={board} onApply={fillInside} />

        {dimSets && <ReferenceDims sets={dimSets} unit={unit} applies={applies} />}

        <div className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          <p className="font-medium text-ink">{structure.code}</p>
          <p className="mt-1">{structure.blurb}</p>
        </div>
      </aside>

      <section className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-[0_1px_0_rgba(23,18,58,0.04)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {wide ? (
            <p className="text-sm font-semibold tracking-tight text-ink">
              <span>Flat dieline</span> <span className="text-muted">·</span> <span>3D preview</span>
            </p>
          ) : (
            <div className="flex gap-1 rounded-full border border-line bg-paper p-1">
              <button
                type="button"
                onClick={() => setView("flat")}
                aria-pressed={view === "flat"}
                className={`${TAB_CLASS} ${
                  view === "flat" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                Flat dieline
              </button>
              <button
                type="button"
                onClick={() => setView("fold")}
                aria-pressed={view === "fold"}
                className={`${TAB_CLASS} ${
                  view === "fold" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                3D fold
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {(wide || view === "fold") && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted">
                <input
                  type="checkbox"
                  role="switch"
                  checked={artworkOn}
                  onChange={(e) => setArtworkOn(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                Sample artwork
              </label>
            )}
            <span className="text-xs text-muted">
              {`${fmt(dieline?.bbox.width ?? 0)} × ${fmt(dieline?.bbox.height ?? 0)} mm blank`}
            </span>
          </div>
        </div>

        <div className="mt-4">
          {error || !dieline ? (
            <div className="grid h-[360px] place-items-center rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-6 text-center sm:h-[440px]">
              <div>
                <p className="text-sm font-semibold text-amber-900">
                  These dimensions can&apos;t build this structure
                </p>
                <p className="mt-1 text-sm text-amber-800">{error}</p>
                <p className="mt-2 text-xs text-amber-700">
                  Adjust the size within the ranges shown under each field.
                </p>
              </div>
            </div>
          ) : (
            <div className={wide ? "grid grid-cols-2 gap-4" : ""}>
              {(wide || view === "flat") && (
                <div className="grid h-[360px] place-items-center rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f6f3ff_70%,#efe9ff_100%)] p-5 sm:h-[440px]">
                  <DielineSvg dieline={dieline} className="h-full w-full" />
                </div>
              )}
              {(wide || view === "fold") && (
                <div className="relative h-[360px] overflow-hidden rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f3efff_70%,#ebe4ff_100%)] sm:h-[440px]">
                  <Scene3D
                    dieline={dieline}
                    scene={SCENE.id}
                    motion="none"
                    artwork={artwork}
                    front={front}
                    material="auto"
                    exposure={SCENE.lighting.exposure}
                    shadow={SCENE.floor.shadow}
                    rotationY={rotationY}
                    tiltX={tiltX}
                    zoom={zoom}
                    restFold={t}
                    onOrbit={(dAz, dEl) => {
                      setRotationY((prev) => ((prev + dAz + 180) % 360 + 360) % 360 - 180);
                      setTiltX((prev) => Math.min(80, Math.max(0, prev + dEl)));
                    }}
                    onZoom={(d) => setZoom((prev) => Math.min(2.6, Math.max(0.8, prev + d)))}
                    className="h-full w-full cursor-grab active:cursor-grabbing"
                  />
                  <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/80 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
                    Drag to orbit · scroll to zoom
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {(wide || view === "fold") && dieline && (
          <label className="mt-3 flex items-center gap-3 text-xs font-medium text-muted">
            Fold
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={t}
              onChange={(e) => setT(Number(e.target.value))}
              className="flex-1 accent-brand"
              aria-label="Fold progress"
            />
            <span className="w-9 text-right tabular-nums">{Math.round(t * 100)}%</span>
          </label>
        )}

        {dieline && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Blank", `${fmt(dieline.bbox.width)} × ${fmt(dieline.bbox.height)} mm`],
              ["Board area", `${fmt(dieline.stats.boardAreaM2, 3)} m²`],
              ["Knife", `${fmt(dieline.stats.knifeMm / 1000, 2)} m`],
              ["Crease", `${fmt(dieline.stats.creaseMm / 1000, 2)} m`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-line bg-paper px-3 py-2.5">
                <p className="text-[11px] font-medium text-muted">{label}</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{value}</p>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <span className="mr-1 text-xs font-medium text-muted">Export</span>
          {(
            [
              ["svg", "SVG", "Cut & crease vectors for Illustrator, Inkscape, Figma"],
              ["dxf", "DXF", "CAD-friendly lines on CUT and CREASE layers"],
              ["cf2", "CF2", "Die-maker file with cut, crease and perforation rules"],
              ["pdf", "PDF", "True-scale sheet for printing and proofing"],
            ] as const
          ).map(([kind, label, hint]) => (
            <button
              key={kind}
              type="button"
              title={hint}
              disabled={!dieline || busy}
              onClick={() => handleExport(kind)}
              className="rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40"
            >
              {label}
            </button>
          ))}
          <span className="ml-auto text-[11px] text-muted">
            All exports are to scale in mm
          </span>
        </div>
      </section>
    </div>
  );
}

/** Inside, manufacturer's and outside sizes of the built pack, with how much each adds to the inside. */
export function ReferenceDims({ sets, unit, applies }: { sets: SizeSets; unit: Unit; applies: boolean }) {
  const size = (d: Dims) => `${fmt(fromMm(d.L, unit), 2)} × ${fmt(fromMm(d.W, unit), 2)} × ${fmt(fromMm(d.H, unit), 2)} ${unit}`;
  const plus = (v: number) => `+${fmt(fromMm(v, unit), 2)}`;
  const rows: [string, Dims][] = applies
    ? [
        ["Inside", sets.inside],
        ["Manufacturer's", sets.mfg],
        ["Outside", sets.outside],
      ]
    : [["As entered", sets.inside]];
  return (
    <div className="mt-5 rounded-xl border border-line bg-paper p-3">
      <p className="text-xs font-semibold text-ink">Reference dimensions</p>
      <dl className="mt-2 space-y-1.5 text-xs">
        {rows.map(([label, d]) => (
          <div key={label}>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-muted">{label}</dt>
              <dd className="tabular-nums text-ink">{size(d)}</dd>
            </div>
            {d !== sets.inside && (
              <p className="text-end text-[11px] tabular-nums text-muted">
                <span dir="ltr">{`${plus(d.L - sets.inside.L)} / ${plus(d.W - sets.inside.W)} / ${plus(d.H - sets.inside.H)} ${unit}`}</span>{" "}
                <span>vs inside</span>
              </p>
            )}
          </div>
        ))}
      </dl>
      {!applies && <p className="mt-2 text-[11px] leading-relaxed text-muted">{AS_ENTERED_HINT}</p>}
    </div>
  );
}

const FIELD_CLASS =
  "mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";

/** "Size from a card deck": fills the inside size of a tuck carton or a two-piece box from a deck of cards. */
export function CardDeckHelper({
  structure,
  board,
  onApply,
}: {
  structure: StructureDef;
  board: Board;
  onApply: (inside: Dims) => void;
}) {
  const [deck, setDeck] = useState<DeckId>("poker");
  const [customW, setCustomW] = useState("63.5");
  const [customH, setCustomH] = useState("88.9");
  const [sleeved, setSleeved] = useState(false);
  const [count, setCount] = useState("54");
  const [stack, setStack] = useState("");
  const [clearance, setClearance] = useState(String(DEFAULT_CLEARANCE_MM));
  /** What the last fill did, for the structure it was made for. */
  const [note, setNote] = useState<{ id: string; kind: "filled" | "clamped" } | null>(null);
  const noteKind = note?.id === structure.id ? note.kind : null;

  const fit = deckFit(structure);
  const space = deckSpace({
    deck,
    customW: parseNum(customW),
    customH: parseNum(customH),
    sleeved,
    count: parseNum(count),
    stackMm: parseNum(stack),
    clearance: parseNum(clearance),
  });

  function apply() {
    if (!space) return;
    const got = deckDims(structure, space, board);
    if (!got) return;
    onApply(got.dims);
    setNote({ id: structure.id, kind: got.clamped ? "clamped" : "filled" });
  }

  return (
    <details className="group mt-4 rounded-xl border border-line bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-semibold text-ink">
        <span>Size from a card deck</span>
        <span aria-hidden="true" className="text-muted transition group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="border-t border-line px-3 pb-3 pt-2">
        {!fit ? (
          <p className="text-[11px] leading-relaxed text-muted">Pick a tuck carton or a two-piece box to size it from a card deck.</p>
        ) : (
          <>
            <label className="block">
              <span className="text-[11px] font-medium text-muted">Deck</span>
              <select value={deck} onChange={(e) => setDeck(e.target.value as DeckId)} className={FIELD_CLASS}>
                {DECKS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            {deck === "custom" && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] font-medium text-muted">Card width (mm)</span>
                  <input type="number" inputMode="decimal" step="any" value={customW} onChange={(e) => setCustomW(e.target.value)} className={FIELD_CLASS} />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-muted">Card height (mm)</span>
                  <input type="number" inputMode="decimal" step="any" value={customH} onChange={(e) => setCustomH(e.target.value)} className={FIELD_CLASS} />
                </label>
              </div>
            )}
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-ink">
              <input type="checkbox" checked={sleeved} onChange={(e) => setSleeved(e.target.checked)} className="h-4 w-4 accent-brand" />
              Sleeved cards
            </label>
            <div className="mt-2 grid grid-cols-3 items-end gap-2">
              <label className="block">
                <span className="text-[11px] font-medium text-muted">Cards</span>
                <input type="number" inputMode="numeric" min={1} step={1} value={count} onChange={(e) => setCount(e.target.value)} className={FIELD_CLASS} />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-muted">Or stack (mm)</span>
                <input type="number" inputMode="decimal" min={0} step="any" value={stack} placeholder="—" onChange={(e) => setStack(e.target.value)} className={FIELD_CLASS} />
              </label>
              <label className="block">
                <span className="text-[11px] font-medium text-muted">Clearance (mm)</span>
                <input type="number" inputMode="decimal" min={0} step="any" value={clearance} onChange={(e) => setClearance(e.target.value)} className={FIELD_CLASS} />
              </label>
            </div>
            <p className="mt-2 text-[11px] text-muted">
              <span>{fit === "standing" ? "Cards stand on end; the deck needs" : "Cards lie flat; the deck needs"}</span>{" "}
              <span dir="ltr" className="tabular-nums text-ink">
                {space ? `${fmt(space.width)} × ${fmt(space.height)} × ${fmt(space.stack)} mm` : "—"}
              </span>
            </p>
            <button
              type="button"
              disabled={!space}
              onClick={apply}
              className="mt-2 rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-40"
            >
              Fill the size
            </button>
            {noteKind === "filled" && <p className="mt-1.5 text-[11px] text-muted">Inside size filled from the deck.</p>}
            {noteKind === "clamped" && (
              <p className="mt-1.5 text-[11px] text-amber-800">The deck is outside this structure&apos;s size range, so the size was clamped.</p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              About 0.30 mm a card, 0.38 mm sleeved. Measure your stack for an exact fit.
            </p>
          </>
        )}
      </div>
    </details>
  );
}
