"use client";

import { useEffect, useMemo, useState } from "react";
import DielineSvg from "./DielineSvg";
import FoldPreview from "./FoldPreview";
import {
  CATEGORY_LABELS,
  STRUCTURES,
  convertDims,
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
  type StructureDef,
  type Unit,
} from "@/lib/engine";

const UNITS: Unit[] = ["mm", "cm", "in"];
const CONVENTIONS: { id: Convention; label: string; hint: string }[] = [
  { id: "inside", label: "Inside", hint: "Internal dimensions — what fits inside the box" },
  { id: "mfg", label: "Manufacturer's", hint: "Inside + one board caliper" },
  { id: "outside", label: "Outside", hint: "Outside dimensions — inside + two board calipers" },
];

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

function textFor(inside: Dims, convention: Convention, caliper: number, unit: Unit): TextDims {
  const shown = convertDims("inside", inside, caliper)[convention];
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
    text: textFor(inside, "inside", board.caliper, "mm"),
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
  const [t, setT] = useState(0.65);
  const [busy, setBusy] = useState(false);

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
    const sets = convertDims(convention, entered, board.caliper);
    const inside: Dims = {
      L: round3(sets.inside.L),
      W: round3(sets.inside.W),
      H: round3(sets.inside.H),
    };
    const err = validateDims(structure, inside);
    if (err) return { error: err } as const;
    try {
      const dieline = structure.build({ ...inside, board });
      return { dieline, dimSets: convertDims("inside", inside, board.caliper) } as const;
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : "Could not build this dieline.",
      } as const;
    }
  }, [structure, board, text, unit, convention]);

  const dieline = "dieline" in result ? result.dieline : null;
  const dimSets = "dimSets" in result ? result.dimSets : null;
  const error = "error" in result ? result.error : null;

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
    const caliper = getBoard(nextBoardId).caliper;
    const defaults: Dims = {
      L: next.dims.L.default,
      W: next.dims.W.default,
      H: next.dims.H.default,
    };
    setStyleId(next.id);
    setBoardId(nextBoardId);
    setText(textFor(defaults, convention, caliper, unit));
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

  function handleConvention(next: Convention) {
    setConvention(next);
  }

  function setDim(key: keyof TextDims, value: string) {
    setText((prev) => ({ ...prev, [key]: value }));
  }

  function handleReset() {
    const caliper = board.caliper;
    const defaults: Dims = {
      L: structure.dims.L.default,
      W: structure.dims.W.default,
      H: structure.dims.H.default,
    };
    setText(textFor(defaults, convention, caliper, unit));
  }

  async function handleExport(kind: "svg" | "dxf" | "pdf") {
    if (!dieline || busy) return;
    const base = `${dieline.styleId}-${fmt(dieline.dims.L)}x${fmt(dieline.dims.W)}x${fmt(dieline.dims.H)}mm`;
    setBusy(true);
    try {
      if (kind === "svg") {
        download(new Blob([dielineToSvg(dieline)], { type: "image/svg+xml" }), `${base}.svg`);
      } else if (kind === "dxf") {
        download(new Blob([dielineToDxf(dieline)], { type: "text/plain" }), `${base}.dxf`);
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

  const displayValue = (v: number) => {
    if (convention !== "inside") {
      const d = convertDims("inside", { L: v, W: v, H: v }, board.caliper)[convention].L;
      return Math.round(fromMm(d, unit) * 100) / 100;
    }
    return Math.round(fromMm(v, unit) * 100) / 100;
  };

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
              value={convention}
              onChange={(e) => handleConvention(e.target.value as Convention)}
              className={SELECT_CLASS}
            >
              {CONVENTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
          {CONVENTIONS.find((c) => c.id === convention)?.hint}
        </p>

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
                  {`${displayValue(spec.min)}–${displayValue(spec.max)}`}
                </span>
              </label>
            );
          })}
        </div>

        <label className="mt-4 block">
          <span className="text-xs font-medium text-muted">Board</span>
          <select
            value={board.id}
            onChange={(e) => setBoardId(e.target.value)}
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

        {dimSets && (
          <div className="mt-5 rounded-xl border border-line bg-paper p-3">
            <p className="text-xs font-semibold text-ink">Reference dimensions</p>
            <dl className="mt-2 space-y-1.5 text-xs">
              {(
                [
                  ["Inside", dimSets.inside],
                  ["Manufacturer's", dimSets.mfg],
                  ["Outside", dimSets.outside],
                ] as const
              ).map(([label, d]) => (
                <div key={label} className="flex items-baseline justify-between gap-2">
                  <dt className="text-muted">{label}</dt>
                  <dd className="tabular-nums text-ink">
                    {`${fmt(fromMm(d.L, unit), 2)} × ${fmt(fromMm(d.W, unit), 2)} × ${fmt(fromMm(d.H, unit), 2)} ${unit}`}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          <p className="font-medium text-ink">{structure.code}</p>
          <p className="mt-1">{structure.blurb}</p>
        </div>
      </aside>

      <section className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-[0_1px_0_rgba(23,18,58,0.04)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
          <span className="text-xs text-muted">
            {`${fmt(dieline?.bbox.width ?? 0)} × ${fmt(dieline?.bbox.height ?? 0)} mm blank`}
          </span>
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
          ) : view === "flat" ? (
            <div className="grid h-[360px] place-items-center rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f6f3ff_70%,#efe9ff_100%)] p-5 sm:h-[440px]">
              <DielineSvg dieline={dieline} className="h-full w-full" />
            </div>
          ) : (
            <div className="relative h-[360px] overflow-hidden rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f3efff_70%,#ebe4ff_100%)] sm:h-[440px]">
              <FoldPreview dieline={dieline} t={t} className="h-full w-full" />
              <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/80 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
                Drag to orbit · scroll to zoom
              </span>
            </div>
          )}
        </div>

        {view === "fold" && dieline && (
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
