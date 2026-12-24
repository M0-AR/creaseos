"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import DielineSvg from "./DielineSvg";
import { AS_ENTERED_HINT, CONVENTIONS, CardDeckHelper, ReferenceDims } from "./DielineGenerator";
import { insideFromConvention, sizesApply, structureSizes } from "@/lib/engine/sizes";
import {
  CATEGORY_LABELS,
  STRUCTURES,
  fmt,
  getBoard,
  getStructure,
  validateDims,
  type CategoryId,
  type Convention,
  type Dims,
} from "@/lib/engine";

const SHEETS: { id: string; label: string; w: number; h: number }[] = [
  { id: "700x1000", label: "700 × 1000 mm", w: 700, h: 1000 },
  { id: "720x1020", label: "720 × 1020 mm (B1)", w: 720, h: 1020 },
  { id: "1000x1400", label: "1000 × 1400 mm", w: 1000, h: 1400 },
  { id: "1250x1600", label: "1250 × 1600 mm", w: 1250, h: 1600 },
  { id: "custom", label: "Custom sheet…", w: 0, h: 0 },
];

const SELECT_CLASS =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const INPUT_CLASS =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";

interface Props {
  initialStyleId?: string;
}

interface CalcText {
  L: string;
  W: string;
  H: string;
}

function num(text: string): number {
  const v = Number.parseFloat(text.replace(",", "."));
  return Number.isFinite(v) ? v : NaN;
}

function perSheet(sheetW: number, sheetH: number, bw: number, bh: number): number {
  if (!(sheetW > 0 && sheetH > 0 && bw > 0 && bh > 0)) return 0;
  const straight = Math.floor(sheetW / bw) * Math.floor(sheetH / bh);
  const rotated = Math.floor(sheetW / bh) * Math.floor(sheetH / bw);
  return Math.max(straight, rotated);
}

export default function BoxSizeCalculator({ initialStyleId }: Props) {
  const first = (initialStyleId && getStructure(initialStyleId)) || getStructure("shipping-box") || STRUCTURES[0];
  const [styleId, setStyleId] = useState(first.id);
  const [boardId, setBoardId] = useState(first.materials[0]);
  const [text, setText] = useState<CalcText>({
    L: String(first.dims.L.default),
    W: String(first.dims.W.default),
    H: String(first.dims.H.default),
  });
  const [sheetId, setSheetId] = useState("1000x1400");
  const [customW, setCustomW] = useState("900");
  const [customH, setCustomH] = useState("1200");
  const [qtyText, setQtyText] = useState("500");
  const [convention, setConvention] = useState<Convention>("inside");

  const structure = getStructure(styleId) ?? STRUCTURES[0];
  const board = getBoard(structure.materials.includes(boardId) ? boardId : structure.materials[0]);
  const applies = sizesApply(structure);
  const conv: Convention = applies ? convention : "inside";

  const result = useMemo(() => {
    const entered: Dims = { L: num(text.L), W: num(text.W), H: num(text.H) };
    if (![entered.L, entered.W, entered.H].every(Number.isFinite)) {
      return { ok: false, error: "Enter Length, Width and Height in millimetres." } as const;
    }
    let dims: Dims;
    try {
      const solved = insideFromConvention(structure, conv, entered, board);
      dims = { L: Math.round(solved.L * 1000) / 1000, W: Math.round(solved.W * 1000) / 1000, H: Math.round(solved.H * 1000) / 1000 };
      const got = structureSizes(structure, dims, board)[conv];
      // The solve clamps to the size range: when it could not reach the entry, report the range.
      if ((["L", "W", "H"] as const).some((k) => Math.abs(got[k] - entered[k]) > 0.05)) {
        const estimate: Dims = { L: entered.L - (got.L - dims.L), W: entered.W - (got.W - dims.W), H: entered.H - (got.H - dims.H) };
        const rangeError = validateDims(structure, estimate);
        if (rangeError) return { ok: false, error: rangeError } as const;
      }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Could not build this dieline." } as const;
    }
    const dimsError = validateDims(structure, dims);
    if (dimsError) return { ok: false, error: dimsError } as const;

    const sheet = SHEETS.find((s) => s.id === sheetId) ?? SHEETS[0];
    const sheetW = sheetId === "custom" ? num(customW) : sheet.w;
    const sheetH = sheetId === "custom" ? num(customH) : sheet.h;
    if (!(sheetW > 0 && sheetH > 0)) {
      return { ok: false, error: "Enter a positive sheet width and height." } as const;
    }

    try {
      const dieline = structure.build({ ...dims, board });
      const sets = structureSizes(structure, dims, board);
      const { width, height } = dieline.bbox;
      const blanks = perSheet(sheetW, sheetH, width, height);
      const util = blanks > 0 ? (blanks * width * height) / (sheetW * sheetH) : 0;
      const qty = Math.max(1, Math.floor(num(qtyText)) || 1);
      const sheets = blanks > 0 ? Math.ceil(qty / blanks) : null;
      return {
        ok: true,
        dieline,
        sets,
        sheetW,
        sheetH,
        blanks,
        util,
        qty,
        sheets,
        boardBuyM2: sheets !== null ? (sheets * sheetW * sheetH) / 1_000_000 : null,
      } as const;
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Could not build this dieline.",
      } as const;
    }
  }, [structure, board, conv, text, sheetId, customW, customH, qtyText]);

  /** Show this inside size in the fields, in the chosen measure. */
  function fillInside(inside: Dims, measure: Convention = conv) {
    let shown = inside;
    try {
      shown = structureSizes(structure, inside, board)[measure];
    } catch {
      // keep the inside size
    }
    const r = (v: number) => String(Math.round(v * 100) / 100);
    setText({ L: r(shown.L), W: r(shown.W), H: r(shown.H) });
  }

  function handleConvention(next: Convention) {
    if (result.ok) fillInside(result.dieline.dims, next);
    setConvention(next);
  }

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
    setStyleId(next.id);
    setBoardId(nextBoardId);
    const defaults: Dims = { L: next.dims.L.default, W: next.dims.W.default, H: next.dims.H.default };
    let shown = defaults;
    try {
      if (sizesApply(next)) shown = structureSizes(next, defaults, getBoard(nextBoardId))[convention];
    } catch {
      // show the inside defaults
    }
    const r = (v: number) => String(Math.round(v * 100) / 100);
    setText({ L: r(shown.L), W: r(shown.W), H: r(shown.H) });
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-sm font-semibold tracking-tight">Box &amp; board</h2>

        <label className="mt-4 block">
          <span className="text-xs font-medium text-muted">Structure</span>
          <select value={structure.id} onChange={(e) => handleStyle(e.target.value)} className={SELECT_CLASS}>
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

        <label className="mt-4 block">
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
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
          {applies ? CONVENTIONS.find((c) => c.id === conv)?.hint : AS_ENTERED_HINT}
        </p>
        <p className="mt-2 text-[11px] text-muted">Sizes in millimetres.</p>
        <div className="mt-2 grid grid-cols-3 gap-3">
          {(["L", "W", "H"] as const).map((key) => (
            <label key={key} className="block">
              <span className="text-xs font-medium text-muted">{structure.dims[key].label}</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                value={text[key]}
                onChange={(e) => setText((prev) => ({ ...prev, [key]: e.target.value }))}
                className={INPUT_CLASS}
              />
            </label>
          ))}
        </div>

        <label className="mt-4 block">
          <span className="text-xs font-medium text-muted">Board</span>
          <select
            value={board.id}
            onChange={(e) => {
              setBoardId(e.target.value);
              // Keep the inside size: the fields follow when they show another measure.
              if (result.ok && conv !== "inside") {
                try {
                  const shown = structureSizes(structure, result.dieline.dims, getBoard(e.target.value))[conv];
                  const r = (v: number) => String(Math.round(v * 100) / 100);
                  setText({ L: r(shown.L), W: r(shown.W), H: r(shown.H) });
                } catch {
                  // leave the fields as typed
                }
              }
            }}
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
        </label>

        <CardDeckHelper structure={structure} board={board} onApply={(inside) => fillInside(inside)} />

        {result.ok && <ReferenceDims sets={result.sets} unit="mm" applies={applies} />}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-medium text-muted">Stock sheet</span>
            <select value={sheetId} onChange={(e) => setSheetId(e.target.value)} className={SELECT_CLASS}>
              {SHEETS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted">Quantity</span>
            <input
              type="number"
              min={1}
              step={1}
              value={qtyText}
              onChange={(e) => setQtyText(e.target.value)}
              className={INPUT_CLASS}
            />
          </label>
        </div>

        {sheetId === "custom" && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-muted">Sheet width (mm)</span>
              <input type="number" step="any" value={customW} onChange={(e) => setCustomW(e.target.value)} className={INPUT_CLASS} />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-muted">Sheet height (mm)</span>
              <input type="number" step="any" value={customH} onChange={(e) => setCustomH(e.target.value)} className={INPUT_CLASS} />
            </label>
          </div>
        )}

        <p className="mt-4 border-t border-line pt-4 text-[11px] leading-relaxed text-muted">
          Grid nesting only: blanks are placed in straight rows, best of portrait and rotated
          orientation. Use it to estimate board buy, not to replace your imposer.
        </p>
      </aside>

      <section className="min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-5">
        {result.ok ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Blank size", `${fmt(result.dieline.bbox.width)} × ${fmt(result.dieline.bbox.height)} mm`],
                ["Board per box", `${fmt(result.dieline.stats.boardAreaM2, 4)} m²`],
                ["Blanks per sheet", result.blanks > 0 ? `${result.blanks}` : "0 — blank is larger than the sheet"],
                ["Sheet utilisation", result.blanks > 0 ? `${Math.round(result.util * 100)}%` : "—"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-line bg-paper px-3 py-3">
                  <p className="text-[11px] font-medium text-muted">{label}</p>
                  <p className="mt-0.5 text-base font-semibold tabular-nums text-ink">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-line bg-paper p-4 text-sm">
              {result.sheets !== null ? (
                <p className="text-ink">
                  For <strong className="tabular-nums">{result.qty.toLocaleString()}</strong> boxes on{" "}
                  <strong className="tabular-nums">
                    {`${fmt(result.sheetW)} × ${fmt(result.sheetH)} mm`}
                  </strong>{" "}
                  sheets you need{" "}
                  <strong className="tabular-nums">{result.sheets.toLocaleString()}</strong>{" "}
                  {result.sheets === 1 ? "sheet" : "sheets"} — about{" "}
                  <strong className="tabular-nums">{`${fmt(result.boardBuyM2 ?? 0, 2)} m²`}</strong> of{" "}
                  {result.dieline.board.name}.
                </p>
              ) : (
                <p className="text-ink">
                  This blank does not fit on the selected sheet. Choose a larger stock sheet or
                  reduce the box size.
                </p>
              )}
            </div>

            <div className="mt-5 grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_260px]">
              <div className="grid h-[300px] place-items-center rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f6f3ff_70%,#efe9ff_100%)] p-4">
                <DielineSvg dieline={result.dieline} className="h-full w-full" />
              </div>
              <div>
                <p className="text-sm font-semibold">{result.dieline.styleName}</p>
                <p className="mt-1 text-xs text-muted">{result.dieline.code}</p>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  {`Inside ${fmt(result.dieline.dims.L)} × ${fmt(result.dieline.dims.W)} × ${fmt(result.dieline.dims.H)} mm on ${result.dieline.board.name} (${fmt(result.dieline.board.caliper, 2)} mm).`}
                </p>
                <Link
                  href={`/tools/dieline-generator?style=${result.dieline.styleId}`}
                  className="mt-4 inline-flex rounded-full bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-dark"
                >
                  Open in generator
                </Link>
              </div>
            </div>
          </>
        ) : (
          <div className="grid h-[300px] place-items-center rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-6 text-center">
            <div>
              <p className="text-sm font-semibold text-amber-900">Check your inputs</p>
              <p className="mt-1 text-sm text-amber-800">{result.error}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
