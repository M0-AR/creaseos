"use client";

import { useMemo, useState } from "react";
import DielineSvg from "@/components/DielineSvg";
import { FoldViewer } from "@/components/FoldPreview";
import { downloadBytes, downloadText, readFileAsText } from "@/lib/client/dom";
import { withBasePath } from "@/lib/client/navigation";
import {
  BOARDS,
  DEFAULT_BOARD_ID,
  dielineToDxf,
  dielineToPdf,
  dielineToSvg,
  fmt,
  type Dieline,
} from "@/lib/engine";
import {
  IMPORT_ROLES,
  IMPORT_ROLE_LABELS,
  importDieline,
  importedToDieline,
  type ImportResult,
  type ImportRole,
  type ImportUnit,
} from "@/lib/tools/import";

const LABEL = "block text-xs font-medium text-muted";
const INPUT =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const BTN =
  "rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark";

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200mm" height="160mm" viewBox="0 0 200 160">
  <g id="Cut">
    <path d="M 50 20 H 150 V 60 H 200 V 100 H 150 V 140 H 50 V 100 H 0 V 60 H 50 Z"/>
  </g>
  <g id="Crease">
    <path d="M 50 20 V 140 M 150 20 V 140 M 50 60 H 150 M 50 100 H 150"/>
  </g>
</svg>`;

type Parsed =
  | { ok: true; result: ImportResult }
  | { ok: false; error: string };

export default function DielineTo3D() {
  const [fileName, setFileName] = useState("sample-tray.svg");
  const [text, setText] = useState(SAMPLE_SVG);
  const [units, setUnits] = useState<"auto" | ImportUnit>("auto");
  const [roles, setRoles] = useState<Record<string, ImportRole>>({});
  const [boardId, setBoardId] = useState(DEFAULT_BOARD_ID);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const parsed: Parsed | null = useMemo(() => {
    if (!text.trim()) return null;
    try {
      return { ok: true, result: importDieline(fileName || "pasted", text, { units, layerRoles: roles }) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Could not parse that file." };
    }
  }, [text, fileName, units, roles]);

  const result = parsed && parsed.ok ? parsed.result : null;

  const dieline: Dieline | null = useMemo(() => {
    if (!result) return null;
    if (result.issues.some((i) => i.level === "error")) return null;
    try {
      return importedToDieline(result, {
        name: fileName.replace(/\.[^.]+$/, "") || "imported",
        boardId,
      });
    } catch {
      return null;
    }
  }, [result, fileName, boardId]);

  async function onFile(file: File | undefined) {
    setFileError(null);
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setFileError("Files must be 8 MB or smaller.");
      return;
    }
    try {
      const content = await readFileAsText(file);
      setFileName(file.name);
      setText(content);
      setRoles({});
    } catch {
      setFileError("Could not read that file as text.");
    }
  }

  function loadSample() {
    setFileName("sample-tray.svg");
    setText(SAMPLE_SVG);
    setRoles({});
    setFileError(null);
  }

  function clearAll() {
    setFileName("");
    setText("");
    setRoles({});
    setFileError(null);
  }

  async function exportPdf(d: Dieline) {
    setPdfBusy(true);
    try {
      const bytes = await dielineToPdf(d);
      downloadBytes(bytes, `${d.styleName || "dieline"}.pdf`, "application/pdf");
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      <aside className="space-y-5 rounded-2xl border border-line bg-white p-5">
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Dieline file</span>
          <input
            type="file"
            accept=".dxf,.svg,.cf2,image/svg+xml,application/dxf"
            onChange={(e) => onFile(e.target.files?.[0])}
            className="mt-2 block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-dark"
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
            DXF (lines, polylines, arcs, splines), SVG or CF2 up to 8 MB. Files are parsed in your browser.
          </p>
          {fileError ? (
            <p role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {fileError}
            </p>
          ) : null}
        </div>

        <div>
          <label className={LABEL} htmlFor="d3-text">
            Or paste / edit the markup
          </label>
          <textarea
            id="d3-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            spellCheck={false}
            placeholder="Paste SVG, ASCII DXF or CF2 here…"
            className={`${INPUT} font-mono text-[11px] leading-relaxed`}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={loadSample} className={BTN}>
              Load sample SVG
            </button>
            <button type="button" onClick={clearAll} className={BTN}>
              Clear
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>
            Source units
            <select value={units} onChange={(e) => setUnits(e.target.value as "auto" | ImportUnit)} className={INPUT}>
              <option value="auto">Auto</option>
              <option value="mm">Millimetres</option>
              <option value="cm">Centimetres</option>
              <option value="in">Inches</option>
            </select>
          </label>
          <label className={LABEL}>
            Board for 3D
            <select value={boardId} onChange={(e) => setBoardId(e.target.value)} className={INPUT}>
              {BOARDS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {result ? (
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Layers &amp; roles</span>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              Guessed from layer names — remap any layer, or mark scaffolds and notes as Ignore.
            </p>
            <div className="mt-2 space-y-1.5">
              {result.layers.map((l) => (
                <div key={l.layer} className="flex items-center gap-2 rounded-xl border border-line bg-paper px-3 py-1.5">
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink" title={l.layer}>
                    {l.layer}
                    <span className="ml-1.5 font-normal text-muted">· {l.count}</span>
                  </span>
                  <select
                    value={roles[l.layer] ?? l.role}
                    onChange={(e) =>
                      setRoles((prev) => ({ ...prev, [l.layer]: e.target.value as ImportRole }))
                    }
                    aria-label={`Role for layer ${l.layer}`}
                    className="shrink-0 rounded-md border border-line bg-white px-1.5 py-1 text-[11px] text-ink outline-none focus:border-brand"
                  >
                    {IMPORT_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {IMPORT_ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {dieline ? (
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Export the imported dieline</span>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadText(dielineToSvg(dieline), `${dieline.styleName || "dieline"}.svg`, "image/svg+xml")}
                className={BTN}
              >
                SVG
              </button>
              <button
                type="button"
                onClick={() => downloadText(dielineToDxf(dieline), `${dieline.styleName || "dieline"}.dxf`, "application/dxf")}
                className={BTN}
              >
                DXF
              </button>
              <button type="button" onClick={() => exportPdf(dieline)} disabled={pdfBusy} className={`${BTN} disabled:opacity-40`}>
                {pdfBusy ? "Building PDF…" : "PDF"}
              </button>
            </div>
          </div>
        ) : null}
      </aside>

      <section className="space-y-4">
        {!parsed ? (
          <div className="grid min-h-[280px] place-items-center rounded-2xl border border-dashed border-line bg-white p-8 text-center">
            <div className="max-w-sm">
              <p className="text-sm font-semibold text-ink">Drop in a die-cut file to start</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Upload a DXF, SVG or CF2 file, or paste it on the left. The tool reads the layers, maps them to cut and
                crease lines, finds panels and folds, and builds a foldable 3D preview.
              </p>
            </div>
          </div>
        ) : !parsed.ok ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
            {parsed.error}
          </div>
        ) : (
          <>
            {result && result.issues.length > 0 ? (
              <div className="space-y-1.5 rounded-2xl border border-line bg-white p-4">
                {result.issues.map((issue, i) => (
                  <p
                    key={i}
                    className={`text-xs leading-relaxed ${
                      issue.level === "error"
                        ? "text-red-700"
                        : issue.level === "warning"
                          ? "text-amber-800"
                          : "text-muted"
                    }`}
                  >
                    <span className="mr-1 font-semibold uppercase tracking-wide">{issue.level}</span>
                    {issue.message}
                  </p>
                ))}
              </div>
            ) : null}

            {result ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    ["Format", result.format.toUpperCase()],
                    ["Blank", `${fmt(result.bbox.width)} × ${fmt(result.bbox.height)} mm`],
                    ["Cut / crease", `${fmt(result.stats.knifeMm / 1000, 2)} m / ${fmt(result.stats.creaseMm / 1000, 2)} m`],
                    ["Panels / folds", `${result.stats.panels} / ${result.stats.folds}`],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-line bg-white p-3">
                    <span className="block text-[11px] font-medium text-muted">{label}</span>
                    <span className="mt-0.5 block text-sm font-semibold tabular-nums text-ink">{value}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {dieline && result ? (
              <>
                <div className="grid gap-4 xl:grid-cols-2">
                  <div className="rounded-2xl border border-line bg-white p-5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold tracking-tight">Flat blank</h2>
                      <span className="text-[11px] text-muted">
                        {result.stats.closedRings} closed · {result.stats.openChains} open chains
                      </span>
                    </div>
                    <div className="mt-3 overflow-hidden rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f6f3ff_70%,#efe9ff_100%)] p-3">
                      <DielineSvg dieline={dieline} className="h-auto max-h-[340px] w-full" />
                    </div>
                  </div>
                  <div className="rounded-2xl border border-line bg-white p-5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold tracking-tight">Folded 3D</h2>
                      <span className="text-[11px] text-muted">
                        {result.foldPlan?.connected
                          ? `${result.foldPlan.folds} folds detected`
                          : "Flat blank — no connected fold tree"}
                      </span>
                    </div>
                    <div className="mt-3">
                      <FoldViewer dieline={dieline} />
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl border border-line bg-white p-5">
                  <p className="text-xs leading-relaxed text-muted">
                    Layer<strong className="text-ink"> {result.layers.map((l) => l.layer).join(", ") || "—"}</strong> parsed as{" "}
                    {result.layers.map((l) => `${IMPORT_ROLE_LABELS[l.role].toLowerCase()}`).join(", ")}.{" "}
                    {result.foldPlan?.unmatched.length
                      ? `${result.foldPlan.unmatched.length} crease segments could not be matched to panels.`
                      : "Every crease segment is matched to the panels it joins."}{" "}
                    <a href={withBasePath("/tools/dieline-generator")} className="font-semibold text-brand hover:text-brand-dark">
                      Open the dieline generator →
                    </a>
                  </p>
                </div>
              </>
            ) : result ? (
              <div className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">
                Fix the errors listed above (usually by remapping a layer to <strong className="text-ink">Cut</strong>) to see the
                blank and 3D preview.
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
