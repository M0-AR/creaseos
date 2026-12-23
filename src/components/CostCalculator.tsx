"use client";

import { useMemo, useState } from "react";
import {
  CATEGORY_LABELS,
  STRUCTURES,
  defaultDieline,
  fmt,
  getBoard,
  getStructure,
  validateDims,
  type CategoryId,
  type Dieline,
} from "@/lib/engine";
import {
  PRESS_SHEETS,
  type LayoutResult,
  type SheetSpec,
} from "@/lib/tools/nesting";
import { calculateCost, formatMoney, formatNumber, requiredBlanks, type CostInput } from "@/lib/tools/cost";

const INPUT =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const LABEL = "block text-xs font-medium text-muted";
const BTN =
  "rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark";

interface PartRow {
  id: string;
  name: string;
  w: string;
  h: string;
  stock: string;
}

function parseNum(text: string): number {
  const v = Number.parseFloat(text.replace(",", "."));
  return Number.isFinite(v) ? v : NaN;
}

function rate(text: string): number | null {
  if (text.trim() === "") return null;
  const v = Number.parseFloat(text.replace(",", "."));
  return Number.isFinite(v) && v >= 0 ? v : null;
}

function blankFor(structureId: string, dimsText: { L: string; W: string; H: string }): Dieline | null {
  const structure = getStructure(structureId);
  if (!structure) return null;
  const dims = { L: parseNum(dimsText.L), W: parseNum(dimsText.W), H: parseNum(dimsText.H) };
  if (validateDims(structure, dims) !== null) return null;
  try {
    return structure.build({ ...dims, board: getBoard(structure.materials[0]) });
  } catch {
    return null;
  }
}

function LayoutDrawing({
  layout,
  sheet,
  blankW,
  blankH,
}: {
  layout: LayoutResult;
  sheet: SheetSpec;
  blankW: number;
  blankH: number;
}) {
  const pad = 12;
  const stroke = layout.fits ? "#6d28d9" : "#dc2626";
  return (
    <svg
      viewBox={`${-pad} ${-pad} ${sheet.width + 2 * pad} ${sheet.height + 2 * pad}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Press sheet layout: ${layout.perSheet} blanks per sheet`}
    >
      <rect x={0} y={0} width={sheet.width} height={sheet.height} fill="#fff" stroke="#c4b5fd" strokeWidth={1.5} />
      <rect
        x={sheet.sides}
        y={sheet.gripper}
        width={Math.max(0, sheet.width - 2 * sheet.sides)}
        height={Math.max(0, sheet.height - sheet.gripper - sheet.tail)}
        fill="none"
        stroke="#a78bfa"
        strokeDasharray="6 4"
        strokeWidth={1}
      />
      {layout.placements.map((p, i) => {
        const w = p.rotated ? blankH : blankW;
        const h = p.rotated ? blankW : blankH;
        return (
          <g key={i}>
            <rect x={p.x} y={p.y} width={w} height={h} fill="#f1ecff" stroke={stroke} strokeWidth={0.8} />
            <line x1={p.x} y1={p.y} x2={p.x + w} y2={p.y + h} stroke="#ddd2fb" strokeWidth={0.5} />
            <line x1={p.x + w} y1={p.y} x2={p.x} y2={p.y + h} stroke="#ddd2fb" strokeWidth={0.5} />
          </g>
        );
      })}
      <text x={2} y={-3} fontSize={7} fill="#5d5980">
        {`${fmt(sheet.width, 0)} × ${fmt(sheet.height, 0)} mm · gripper ${fmt(sheet.gripper, 0)} mm (top)`}
      </text>
    </svg>
  );
}

export default function CostCalculator() {
  const initial = useMemo(() => {
    const structure = getStructure("reverse-tuck-end")!;
    const d = defaultDieline(structure);
    const L = structure.dims.L.default;
    const W = structure.dims.W.default;
    const H = structure.dims.H.default;
    return { structure, d, L, W, H };
  }, []);

  const [structureId, setStructureId] = useState(initial.structure.id);
  const [dimsText, setDimsText] = useState({
    L: String(initial.L),
    W: String(initial.W),
    H: String(initial.H),
  });
  const [parts, setParts] = useState<PartRow[]>([
    {
      id: "part-1",
      name: initial.structure.name,
      w: String(Math.ceil(initial.d.bbox.width)),
      h: String(Math.ceil(initial.d.bbox.height)),
      stock: "",
    },
  ]);

  const [sheet, setSheet] = useState<SheetSpec>({
    width: 707,
    height: 500,
    gripper: 10,
    tail: 10,
    sides: 5,
    gutter: 6,
    allowRotate: true,
    commonLine: false,
  });
  const [preset, setPreset] = useState("b2");
  const [quantity, setQuantity] = useState("437");
  const [overs, setOvers] = useState("7.5");
  const [setupRate, setSetupRate] = useState("");
  const [pressRate, setPressRate] = useState("");
  const [toolingRate, setToolingRate] = useState("");
  const [previewPart, setPreviewPart] = useState(0);

  const structure = getStructure(structureId) ?? initial.structure;
  const blank = useMemo(() => blankFor(structureId, dimsText), [structureId, dimsText]);

  const groups = (Object.keys(CATEGORY_LABELS) as CategoryId[])
    .map((cat) => ({
      cat,
      label: CATEGORY_LABELS[cat],
      items: STRUCTURES.filter((s) => s.category === cat),
    }))
    .filter((g) => g.items.length > 0);

  const qty = Math.max(0, Math.floor(parseNum(quantity) || 0));
  const oversPct = Number.isFinite(parseNum(overs)) ? Math.max(0, parseNum(overs)) : 0;

  const input: CostInput = useMemo(
    () => ({
      sheet,
      quantity: qty,
      oversPercent: oversPct,
      parts: parts.map((p) => ({
        name: p.name || "Part",
        width: parseNum(p.w) || 0,
        height: parseNum(p.h) || 0,
        stockPerSheet: rate(p.stock),
      })),
      setupPerLayout: rate(setupRate),
      pressPerSheet: rate(pressRate),
      toolingPerMetre: rate(toolingRate),
    }),
    [sheet, qty, oversPct, parts, setupRate, pressRate, toolingRate],
  );

  const result = useMemo(() => calculateCost(input), [input]);
  const layout = result.parts[Math.min(previewPart, result.parts.length - 1)]?.layout ?? null;
  const layoutBlankW = result.parts[Math.min(previewPart, result.parts.length - 1)]?.layout.blankWidth ?? 0;
  const layoutBlankH = result.parts[Math.min(previewPart, result.parts.length - 1)]?.layout.blankHeight ?? 0;

  function chooseStructure(id: string) {
    const next = getStructure(id);
    if (!next) return;
    setStructureId(id);
    const nextDims = {
      L: String(next.dims.L.default),
      W: String(next.dims.W.default),
      H: String(next.dims.H.default),
    };
    setDimsText(nextDims);
    const d = blankFor(id, nextDims);
    if (d) {
      setParts((prev) => {
        const first = prev[0] ?? { id: "part-1", name: "", w: "", h: "", stock: "" };
        return [
          {
            ...first,
            name: next.name,
            w: String(Math.ceil(d.bbox.width)),
            h: String(Math.ceil(d.bbox.height)),
          },
          ...prev.slice(1),
        ];
      });
      setPreviewPart(0);
    }
  }

  function useCurrentBlank() {
    if (!blank) return;
    const name = structure.name;
    setParts((prev) => {
      const copy = [...prev];
      if (copy.length === 0) {
        copy.push({ id: `part-${Date.now()}`, name, w: "", h: "", stock: "" });
      }
      copy[0] = {
        ...copy[0],
        name,
        w: String(Math.ceil(blank.bbox.width)),
        h: String(Math.ceil(blank.bbox.height)),
      };
      return copy;
    });
    setPreviewPart(0);
  }

  function updatePart(id: string, partial: Partial<PartRow>) {
    setParts((prev) => prev.map((p) => (p.id === id ? { ...p, ...partial } : p)));
  }

  function addPart() {
    setParts((prev) => [
      ...prev,
      { id: `part-${Date.now()}-${prev.length}`, name: `Part ${prev.length + 1}`, w: "200", h: "150", stock: "" },
    ]);
  }

  function removePart(id: string) {
    setParts((prev) => (prev.length > 1 ? prev.filter((p) => p.id !== id) : prev));
    setPreviewPart(0);
  }

  function applyPreset(id: string) {
    setPreset(id);
    const found = PRESS_SHEETS.find((s) => s.id === id);
    if (found) setSheet((prev) => ({ ...prev, width: found.width, height: found.height }));
  }

  function patchSheet(partial: Partial<SheetSpec>) {
    setPreset("custom");
    setSheet((prev) => ({ ...prev, ...partial }));
  }

  const sheetNum = (key: keyof SheetSpec, value: string, min = 0) => {
    const v = parseNum(value);
    patchSheet({ [key]: Number.isFinite(v) ? Math.max(min, v) : 0 } as Partial<SheetSpec>);
  };

  const checks = result.warnings;
  const missing = result.missing;
  const chosen = result.parts[Math.min(previewPart, result.parts.length - 1)];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-5 rounded-2xl border border-line bg-white p-5">
          <div>
            <label className={LABEL} htmlFor="cc-structure">
              Structure
            </label>
            <select id="cc-structure" value={structureId} onChange={(e) => chooseStructure(e.target.value)} className={INPUT}>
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
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["L", "W", "H"] as const).map((key) => (
              <label key={key} className={LABEL}>
                {structure.dims[key].label}
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  value={dimsText[key]}
                  onChange={(e) => setDimsText((prev) => ({ ...prev, [key]: e.target.value }))}
                  className={INPUT}
                />
              </label>
            ))}
          </div>
          <div className="rounded-xl border border-line bg-paper px-3 py-2 text-[11px] leading-relaxed text-muted">
            {blank ? (
              <>
                Blank <strong className="text-ink">{`${fmt(blank.bbox.width)} × ${fmt(blank.bbox.height)} mm`}</strong> · {blank.board.name}
              </>
            ) : (
              "Enter valid dimensions in millimetres to preview the blank."
            )}
          </div>
          <button type="button" onClick={useCurrentBlank} disabled={!blank} className={BTN}>
            Use current blank as part 1
          </button>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">Parts on the sheet</span>
              <button type="button" onClick={addPart} className="text-xs font-semibold text-brand hover:text-brand-dark">
                + Add part
              </button>
            </div>
            <div className="mt-2 space-y-2.5">
              {parts.map((p, index) => {
                const partResult = result.parts[index];
                return (
                  <div key={p.id} className="rounded-xl border border-line bg-paper p-3">
                    <div className="flex items-center gap-2">
                      <input
                        value={p.name}
                        onChange={(e) => updatePart(p.id, { name: e.target.value })}
                        aria-label="Part name"
                        className="min-w-0 flex-1 rounded-md border border-line bg-white px-2 py-1 text-xs font-semibold text-ink outline-none focus:border-brand"
                      />
                      <button
                        type="button"
                        onClick={() => removePart(p.id)}
                        disabled={parts.length <= 1}
                        title="Remove part"
                        className="rounded-md px-2 py-1 text-xs text-muted transition hover:bg-white hover:text-red-700 disabled:opacity-30"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <label className="block text-[11px] text-muted">
                        Width mm
                        <input
                          type="number"
                          step="any"
                          value={p.w}
                          onChange={(e) => updatePart(p.id, { w: e.target.value })}
                          className={`${INPUT} px-2 py-1`}
                        />
                      </label>
                      <label className="block text-[11px] text-muted">
                        Height mm
                        <input
                          type="number"
                          step="any"
                          value={p.h}
                          onChange={(e) => updatePart(p.id, { h: e.target.value })}
                          className={`${INPUT} px-2 py-1`}
                        />
                      </label>
                      <label className="block text-[11px] text-muted">
                        Stock $/sheet
                        <input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="—"
                          value={p.stock}
                          onChange={(e) => updatePart(p.id, { stock: e.target.value })}
                          className={`${INPUT} px-2 py-1`}
                        />
                      </label>
                    </div>
                    {partResult ? (
                      <p className="mt-2 text-[11px] text-muted">
                        {partResult.ups > 0 ? (
                          <>
                            <strong className="text-ink">{partResult.ups} up</strong> · {formatNumber(partResult.sheets)} sheets
                            {partResult.rotated ? " · rotated" : ""}
                          </>
                        ) : (
                          <span className="text-red-700">Does not fit on this sheet.</span>
                        )}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="space-y-6">
          <div className="rounded-2xl border border-line bg-white p-5">
            <h2 className="text-sm font-semibold tracking-tight">Press sheet</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className={`${LABEL} sm:col-span-1`}>
                Sheet preset
                <select value={preset} onChange={(e) => applyPreset(e.target.value)} className={INPUT}>
                  {PRESS_SHEETS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                  <option value="custom">Custom</option>
                </select>
              </label>
              <label className={LABEL}>
                Sheet width (mm)
                <input
                  type="number"
                  value={sheet.width}
                  onChange={(e) => sheetNum("width", e.target.value, 50)}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Sheet height (mm)
                <input
                  type="number"
                  value={sheet.height}
                  onChange={(e) => sheetNum("height", e.target.value, 50)}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Gripper (mm)
                <input
                  type="number"
                  value={sheet.gripper}
                  onChange={(e) => sheetNum("gripper", e.target.value)}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Tail (mm)
                <input
                  type="number"
                  value={sheet.tail}
                  onChange={(e) => sheetNum("tail", e.target.value)}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Side lay (mm)
                <input
                  type="number"
                  value={sheet.sides}
                  onChange={(e) => sheetNum("sides", e.target.value)}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Gutter (mm)
                <input
                  type="number"
                  value={sheet.gutter}
                  onChange={(e) => sheetNum("gutter", e.target.value)}
                  className={INPUT}
                />
              </label>
              <label className="flex items-center gap-2 pt-5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={sheet.allowRotate}
                  onChange={(e) => patchSheet({ allowRotate: e.target.checked })}
                  className="accent-brand"
                />
                Allow 90° rotation
              </label>
              <label className="flex items-center gap-2 pt-5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={sheet.commonLine}
                  onChange={(e) => patchSheet({ commonLine: e.target.checked })}
                  className="accent-brand"
                />
                Common-line cut (no gutter)
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-5">
            <h2 className="text-sm font-semibold tracking-tight">Run &amp; rates</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className={LABEL}>
                Finished packs
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Overs / spoilage (%)
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={overs}
                  onChange={(e) => setOvers(e.target.value)}
                  className={INPUT}
                />
              </label>
              <div className="rounded-xl border border-line bg-paper px-3 py-2">
                <span className="block text-[11px] text-muted">Blanks required</span>
                <span className="text-lg font-semibold tabular-nums text-ink">{formatNumber(requiredBlanks(qty, oversPct))}</span>
              </div>
              <label className={LABEL}>
                Setup per layout ($)
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0.00"
                  value={setupRate}
                  onChange={(e) => setSetupRate(e.target.value)}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Press cost per sheet ($)
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0.00"
                  value={pressRate}
                  onChange={(e) => setPressRate(e.target.value)}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Tooling per metre ($)
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0.00"
                  value={toolingRate}
                  onChange={(e) => setToolingRate(e.target.value)}
                  className={INPUT}
                />
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-brand/25 bg-brand-soft/60 p-4">
              <span className="text-[11px] font-medium text-muted">Estimated total</span>
              <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">
                {formatMoney(result.totals.total)}
              </p>
              <p className="mt-1 text-[11px] text-muted">
                {result.complete
                  ? `${formatMoney(result.perPack)} per pack`
                  : `Known subtotal ${formatMoney(result.totals.knownSubtotal)}`}
              </p>
            </div>
            {(
              [
                ["Stock", result.totals.stock],
                ["Setup", result.totals.setup],
                ["Press", result.totals.press],
                ["Tooling", result.totals.tooling],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-line bg-white p-4">
                <span className="text-[11px] font-medium text-muted">{label}</span>
                <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{formatMoney(value)}</p>
                <p className="mt-1 text-[11px] text-muted">in USD</p>
              </div>
            ))}
          </div>

          {missing.length > 0 || checks.length > 0 ? (
            <div className="rounded-2xl border border-line bg-white p-5">
              {missing.length > 0 ? (
                <p className="text-xs text-muted">
                  <strong className="text-ink">Waiting on:</strong> {missing.join(" · ")}.
                </p>
              ) : null}
              {checks.length > 0 ? (
                <ul className="mt-2 space-y-1 text-xs text-amber-800">
                  {checks.map((w, i) => (
                    <li key={i}>• {w}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-tight">Sheet layout</h2>
            {chosen ? (
              <select
                value={Math.min(previewPart, Math.max(0, result.parts.length - 1))}
                onChange={(e) => setPreviewPart(Number(e.target.value))}
                aria-label="Preview part"
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-brand"
              >
                {result.parts.map((p, i) => (
                  <option key={i} value={i}>
                    {p.name} — {p.ups} up
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          {layout && chosen && layout.fits ? (
            <>
              <div className="mt-4 overflow-hidden rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f6f3ff_70%,#efe9ff_100%)] p-3">
                <LayoutDrawing layout={layout} sheet={sheet} blankW={layoutBlankW} blankH={layoutBlankH} />
              </div>
              <p className="mt-3 text-xs text-muted">
                <strong className="text-ink">
                  {`${layout.cols} × ${layout.rows} = ${layout.perSheet} up`}
                </strong>{" "}
                {layout.mode === "reversed" ? "(reversed/alternating)" : "(straight)"}
                {layout.rotated ? ", blanks rotated 90°" : ""} ·{" "}
                {`uses ${fmt(layout.usedWidth, 0)} × ${fmt(layout.usedHeight, 0)} mm of ${fmt(layout.usableWidth, 0)} × ${fmt(layout.usableHeight, 0)} mm · ${formatNumber(chosen.sheets)} sheets for ${formatNumber(chosen.required)} blanks.`}
              </p>
            </>
          ) : (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {chosen ? `"${chosen.name}" does not fit on a ${fmt(sheet.width, 0)} × ${fmt(sheet.height, 0)} mm sheet with these margins.` : "Add a part to see the sheet layout."}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Cost per part</h2>
          <table className="mt-3 w-full text-left text-xs">
            <thead className="text-muted">
              <tr>
                <th className="pb-2 font-medium">Part</th>
                <th className="pb-2 text-right font-medium">Ups</th>
                <th className="pb-2 text-right font-medium">Sheets</th>
                <th className="pb-2 text-right font-medium">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {result.parts.map((p, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="py-2 pr-2 font-medium text-ink">{p.name}</td>
                  <td className="py-2 text-right tabular-nums">{p.ups}</td>
                  <td className="py-2 text-right tabular-nums">{formatNumber(p.sheets)}</td>
                  <td className="py-2 text-right tabular-nums">{formatMoney(p.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            Stock is the sheet price paid per press sheet, including overs. Tooling defaults to {fmt((chosen?.ruleLengthM ?? 0) * 1000, 0)} mm of rule at the
            rate per metre. Add prices to see the full estimate.
          </p>
        </div>
      </div>
    </div>
  );
}
