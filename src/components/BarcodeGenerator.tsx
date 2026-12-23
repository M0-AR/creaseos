"use client";

import { useMemo, useState } from "react";
import {
  SYMBOLOGIES,
  barcodeToPdf,
  barcodeToPng,
  barcodeToSvg,
  buildBarcodeDrawing,
  defaultBarcodeOptions,
  type BarcodeOptions,
  type BarcodeSymbology,
} from "@/lib/tools/barcode";
import { downloadBytes, downloadDataUrl, downloadText, svgDataUrl } from "@/lib/client/dom";

const EXAMPLES: Record<BarcodeSymbology, string> = {
  ean13: "590123412345",
  upca: "03600029145",
  itf14: "1234567890123",
  code128: "SKU-0042",
  code39: "ABC-123",
  itf: "1234567890",
};

const INPUT =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const LABEL = "block text-xs font-medium text-muted";
const BTN =
  "rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark disabled:cursor-not-allowed disabled:opacity-40";
const BTN_PRIMARY =
  "rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-40";

function num(text: string, fallback: number): number {
  const v = Number.parseFloat(text.replace(",", "."));
  return Number.isFinite(v) ? v : fallback;
}

export default function BarcodeGenerator() {
  const [opts, setOpts] = useState<BarcodeOptions>(() => ({
    ...defaultBarcodeOptions("ean13"),
    value: EXAMPLES.ean13,
  }));
  const [xText, setXText] = useState("0.33");
  const [magText, setMagText] = useState("100");
  const [heightText, setHeightText] = useState("22.85");

  const meta = SYMBOLOGIES.find((s) => s.id === opts.symbology) ?? SYMBOLOGIES[0];
  const result = useMemo(() => buildBarcodeDrawing(opts), [opts]);
  const drawing = result.ok ? result.drawing : null;
  const error = result.ok ? null : result.error;

  function patch(partial: Partial<BarcodeOptions>) {
    setOpts((prev) => ({ ...prev, ...partial }));
  }

  function chooseSymbology(id: BarcodeSymbology) {
    const base = defaultBarcodeOptions(id);
    setOpts((prev) => ({
      ...base,
      value: EXAMPLES[id],
      barsColor: prev.barsColor,
      bgColor: prev.bgColor,
      transparent: prev.transparent,
      showDigits: prev.showDigits,
    }));
    setXText(String(base.moduleWidth));
    setMagText(String(base.magnification));
    setHeightText(String(base.barHeight));
  }

  function setModuleWidth(text: string) {
    setXText(text);
    patch({ moduleWidth: Math.min(10, Math.max(0.1, num(text, 0.33))) });
  }

  function setMagnification(text: string) {
    setMagText(text);
    patch({ magnification: Math.min(250, Math.max(40, num(text, 100))) });
  }

  function setBarHeight(text: string) {
    setHeightText(text);
    patch({ barHeight: Math.min(200, Math.max(2, num(text, meta.defaultHeight))) });
  }

  async function exportPdf() {
    if (!drawing) return;
    downloadBytes(await barcodeToPdf(drawing), `${opts.symbology}-${drawing.value || "barcode"}.pdf`, "application/pdf");
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="space-y-5 rounded-2xl border border-line bg-white p-5">
        <div>
          <label className={LABEL} htmlFor="bc-symbology">
            Symbology
          </label>
          <select
            id="bc-symbology"
            value={opts.symbology}
            onChange={(e) => chooseSymbology(e.target.value as BarcodeSymbology)}
            className={INPUT}
          >
            {SYMBOLOGIES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label} — {s.use}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{meta.hint}</p>
        </div>

        <div>
          <label className={LABEL} htmlFor="bc-value">
            Data
          </label>
          <input
            id="bc-value"
            value={opts.value}
            onChange={(e) => patch({ value: e.target.value })}
            placeholder={EXAMPLES[opts.symbology]}
            spellCheck={false}
            autoComplete="off"
            className={`${INPUT} font-mono`}
          />
          <p className="mt-1 text-[11px] text-muted">
            {meta.digits ? "Numeric only — the check digit is added or verified for you." : meta.hint}
          </p>
        </div>

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Bars</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {meta.magnification ? (
              <label className={LABEL}>
                Magnification %
                <input
                  type="number"
                  inputMode="decimal"
                  value={magText}
                  onChange={(e) => setMagnification(e.target.value)}
                  className={INPUT}
                />
              </label>
            ) : (
              <label className={LABEL}>
                Module width (mm)
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={xText}
                  onChange={(e) => setModuleWidth(e.target.value)}
                  className={INPUT}
                />
              </label>
            )}
            <label className={LABEL}>
              Bar height (mm)
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={heightText}
                onChange={(e) => setBarHeight(e.target.value)}
                className={INPUT}
              />
            </label>
          </div>
          {opts.symbology === "code128" ? (
            <label className={`${LABEL} mt-3`}>
              Bar width reduction (mm)
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                value={opts.bwr}
                onChange={(e) => patch({ bwr: Math.max(0, num(e.target.value, 0)) })}
                className={INPUT}
              />
            </label>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Quiet zone</legend>
          <select
            value={opts.quietZone}
            onChange={(e) => patch({ quietZone: e.target.value as BarcodeOptions["quietZone"] })}
            className={INPUT}
            aria-label="Quiet zone"
          >
            <option value="standard">Standard ({meta.defaultQuiet.left} / {meta.defaultQuiet.right} X)</option>
            <option value="custom">Custom modules</option>
            <option value="none">None (crop to bars)</option>
          </select>
          {opts.quietZone === "custom" ? (
            <label className={`${LABEL} mt-2`}>
              Quiet modules each side
              <input
                type="number"
                min={0}
                max={60}
                value={opts.quietModules}
                onChange={(e) => patch({ quietModules: Math.max(0, Math.round(num(e.target.value, 10))) })}
                className={INPUT}
              />
            </label>
          ) : null}
        </fieldset>

        {opts.symbology === "itf14" || opts.symbology === "code39" ? (
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Options</legend>
            {opts.symbology === "itf14" ? (
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={opts.bearerBars}
                  onChange={(e) => patch({ bearerBars: e.target.checked })}
                  className="accent-brand"
                />
                Bearer bars (shipping case)
              </label>
            ) : (
              <>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={opts.mod43}
                    onChange={(e) => patch({ mod43: e.target.checked })}
                    className="accent-brand"
                  />
                  Mod 43 check character
                </label>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={opts.extended}
                    onChange={(e) => patch({ extended: e.target.checked })}
                    className="accent-brand"
                  />
                  Extended mode (full ASCII)
                </label>
              </>
            )}
          </fieldset>
        ) : null}

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Colours &amp; digits</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <label className={LABEL}>
              Bars
              <input
                type="color"
                value={opts.barsColor}
                onChange={(e) => patch({ barsColor: e.target.value })}
                className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-line bg-white p-1"
              />
            </label>
            <label className={LABEL}>
              Background
              <input
                type="color"
                value={opts.bgColor}
                onChange={(e) => patch({ bgColor: e.target.value })}
                className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-line bg-white p-1"
              />
            </label>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={opts.transparent}
              onChange={(e) => patch({ transparent: e.target.checked })}
              className="accent-brand"
            />
            Transparent background
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={opts.showDigits}
              onChange={(e) => patch({ showDigits: e.target.checked })}
              className="accent-brand"
            />
            Show human-readable digits
          </label>
        </fieldset>
      </aside>

      <section className="space-y-4">
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Preview</h2>
              <p className="mt-0.5 text-xs text-muted">
                {meta.label}
                {drawing
                  ? ` · ${drawing.widthMm.toFixed(1)} × ${drawing.heightMm.toFixed(1)} mm`
                  : ""}
              </p>
            </div>
            {drawing ? (
              <span className="rounded-full bg-brand-soft px-2.5 py-1 font-mono text-[11px] text-brand-dark">
                {drawing.value}
              </span>
            ) : null}
          </div>

          {error ? (
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          ) : null}

          {drawing ? (
            <div className="mt-4 grid min-h-[220px] place-items-center overflow-auto rounded-xl border border-line bg-[linear-gradient(45deg,#f4f2fa_25%,transparent_25%),linear-gradient(-45deg,#f4f2fa_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f4f2fa_75%),linear-gradient(-45deg,transparent_75%,#f4f2fa_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0px] p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={svgDataUrl(barcodeToSvg(drawing))}
                alt={`${meta.label} barcode for ${drawing.value}`}
                style={{
                  width: `${Math.min(680, Math.max(220, drawing.widthMm * 4))}px`,
                  maxWidth: "100%",
                  height: "auto",
                }}
              />
            </div>
          ) : null}
        </div>

        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Export</h2>
          <p className="mt-0.5 text-xs text-muted">True-scale vector SVG and PDF, or raster PNG at print resolutions.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!drawing}
              onClick={() => drawing && downloadText(barcodeToSvg(drawing), `${opts.symbology}-${drawing.value || "barcode"}.svg`, "image/svg+xml")}
              className={BTN_PRIMARY}
            >
              Download SVG
            </button>
            <button type="button" disabled={!drawing} onClick={exportPdf} className={BTN}>
              PDF
            </button>
            {[300, 600, 1200].map((dpi) => (
              <button
                key={dpi}
                type="button"
                disabled={!drawing}
                onClick={() =>
                  drawing && downloadDataUrl(barcodeToPng(drawing, dpi), `${opts.symbology}-${drawing.value || "barcode"}-${dpi}dpi.png`)
                }
                className={BTN}
              >
                PNG {dpi} dpi
              </button>
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-paper px-3 py-2">
              <dt className="text-muted">Width</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                {drawing ? `${drawing.widthMm.toFixed(2)} mm` : "—"}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-paper px-3 py-2">
              <dt className="text-muted">Height</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                {drawing ? `${drawing.heightMm.toFixed(2)} mm` : "—"}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-paper px-3 py-2">
              <dt className="text-muted">X dimension</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                {meta.magnification
                  ? `${(0.33 * (opts.magnification / 100)).toFixed(3)} mm`
                  : `${opts.moduleWidth.toFixed(3)} mm`}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}
