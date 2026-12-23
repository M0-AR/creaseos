"use client";

import type { Dieline } from "@/lib/engine/types";
import {
  BLEED_MODES,
  FIT_MODES,
  TEXT_FONTS,
  type ArtworkLayer,
  type BarcodeLayer,
  type ImageLayer,
  type QrLayer,
  type RectLayer,
  type TargetBoxes,
  type TextLayer,
} from "@/lib/tools/layers";
import { SYMBOLOGIES, defaultBarcodeOptions } from "@/lib/tools/barcode";
import type { BarcodeSymbology } from "@/lib/tools/barcode";
import { ECC_LABELS, type EccLevel } from "@/lib/tools/qr";

const LABEL = "block text-[11px] font-medium text-muted";
const INPUT =
  "mt-0.5 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const BTN =
  "rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark";

interface LayerInspectorProps {
  layer: ArtworkLayer;
  dieline: Dieline;
  boxes: TargetBoxes;
  onChange: (id: string, patch: Record<string, unknown>) => void;
  onReplaceImage: (id: string, file: File) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className={LABEL}>
      {label}
      {children}
    </label>
  );
}

function Num({
  label,
  value,
  onChange,
  step = 1,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
}) {
  return (
    <Row label={label}>
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0}
        onChange={(e) => {
          const v = Number.parseFloat(e.target.value);
          if (Number.isFinite(v)) onChange(v);
        }}
        className={INPUT}
      />
    </Row>
  );
}

function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Row label={label}>
      <span className="mt-0.5 flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="h-7 w-9 cursor-pointer rounded border border-line bg-white p-0.5"
        />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-line bg-white px-2 py-1.5 font-mono text-[11px] text-ink outline-none focus:border-brand"
        />
      </span>
    </Row>
  );
}

export default function LayerInspector({
  layer,
  dieline,
  boxes,
  onChange,
  onReplaceImage,
  onDelete,
  onDuplicate,
}: LayerInspectorProps) {
  const targetBox = layer.panelId ? boxes.panels.get(layer.panelId) : boxes.blank;
  const box = targetBox ?? boxes.blank;
  const patch = (p: Record<string, unknown>) => onChange(layer.id, p);

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Row label="Layer name">
            <input value={layer.name} onChange={(e) => patch({ name: e.target.value })} className={INPUT} />
          </Row>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Num label="X (mm)" value={layer.x} onChange={(v) => patch({ x: v })} step={0.5} />
        <Num label="Y (mm)" value={layer.y} onChange={(v) => patch({ y: v })} step={0.5} />
        <Num label="Width (mm)" value={layer.w} onChange={(v) => patch({ w: Math.max(1, v) })} step={0.5} min={1} />
        <Num label="Height (mm)" value={layer.h} onChange={(v) => patch({ h: Math.max(1, v) })} step={0.5} min={1} />
        <Num label="Rotate (°)" value={layer.angle} onChange={(v) => patch({ angle: v })} step={1} />
        <Num label="Opacity (0–1)" value={layer.opacity} onChange={(v) => patch({ opacity: Math.min(1, Math.max(0, v)) })} step={0.05} min={0} max={1} />
      </div>
      <p className="text-[11px] leading-relaxed text-muted">
        {`Positioned inside the ${layer.panelId ? "panel" : "whole blank"} box (${Math.round(box.w)} × ${Math.round(box.h)} mm).`}
      </p>

      <Row label="Target area">
        <select
          value={layer.panelId ?? ""}
          onChange={(e) => patch({ panelId: e.target.value || null, x: 0, y: 0 })}
          className={INPUT}
        >
          <option value="">Whole blank</option>
          {dieline.panels.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Row>

      <label className="flex items-center gap-2 text-xs text-ink">
        <input type="checkbox" checked={layer.visible} onChange={(e) => patch({ visible: e.target.checked })} className="accent-brand" />
        Visible
      </label>

      {layer.kind === "rect" ? (
        <RectFields layer={layer} patch={patch} />
      ) : layer.kind === "text" ? (
        <TextFields layer={layer} patch={patch} />
      ) : layer.kind === "image" ? (
        <ImageFields layer={layer} patch={patch} onReplaceImage={onReplaceImage} />
      ) : layer.kind === "barcode" ? (
        <BarcodeFields layer={layer} patch={patch} />
      ) : (
        <QrFields layer={layer} patch={patch} />
      )}

      <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <button type="button" onClick={() => onDuplicate(layer.id)} className={BTN}>
          Duplicate
        </button>
        <button
          type="button"
          onClick={() => onDelete(layer.id)}
          className="rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:border-red-400"
        >
          Delete layer
        </button>
      </div>
    </div>
  );
}

type PatchFn = (p: Record<string, unknown>) => void;

function RectFields({ layer, patch }: { layer: RectLayer; patch: PatchFn }) {
  return (
    <div className="space-y-3 border-t border-line pt-3">
      <Color label="Fill" value={layer.fill} onChange={(v) => patch({ fill: v })} />
      <div>
        <label className="flex items-center gap-2 text-xs text-ink">
          <input
            type="checkbox"
            checked={layer.stroke !== null}
            onChange={(e) => patch({ stroke: e.target.checked ? "#17123a" : null })}
            className="accent-brand"
          />
          Outline stroke
        </label>
        {layer.stroke !== null ? (
          <div className="mt-2 grid grid-cols-[1fr_84px] gap-2">
            <Color label="Stroke colour" value={layer.stroke} onChange={(v) => patch({ stroke: v })} />
            <Num label="Width (mm)" value={layer.strokeWidth} onChange={(v) => patch({ strokeWidth: Math.max(0, v) })} step={0.1} />
          </div>
        ) : null}
      </div>
      <Num label="Corner radius (mm)" value={layer.radius} onChange={(v) => patch({ radius: Math.max(0, v) })} step={0.5} min={0} />
    </div>
  );
}

function TextFields({ layer, patch }: { layer: TextLayer; patch: PatchFn }) {
  return (
    <div className="space-y-3 border-t border-line pt-3">
      <Row label="Text">
        <textarea value={layer.text} onChange={(e) => patch({ text: e.target.value })} rows={3} className={INPUT} />
      </Row>
      <Row label="Typeface">
        <select value={layer.fontFamily} onChange={(e) => patch({ fontFamily: e.target.value })} className={INPUT}>
          {TEXT_FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </Row>
      <div className="grid grid-cols-2 gap-2">
        <Num label="Size (pt)" value={layer.fontSize} onChange={(v) => patch({ fontSize: Math.max(4, v) })} step={1} min={4} />
        <label className={LABEL}>
          Weight
          <select value={layer.fontWeight} onChange={(e) => patch({ fontWeight: Number(e.target.value) })} className={INPUT}>
            {[300, 400, 500, 600, 700, 800, 900].map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </label>
        <Num label="Tracking (em)" value={layer.trackingEm} onChange={(v) => patch({ trackingEm: v })} step={0.01} />
        <Num label="Leading" value={layer.leading} onChange={(v) => patch({ leading: Math.max(0.5, v) })} step={0.05} min={0.5} />
        <label className={LABEL}>
          Align
          <select value={layer.align} onChange={(e) => patch({ align: e.target.value })} className={INPUT}>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>
        <label className="flex items-end gap-2 pb-1.5 text-xs text-ink">
          <input type="checkbox" checked={layer.uppercase} onChange={(e) => patch({ uppercase: e.target.checked })} className="accent-brand" />
          UPPERCASE
        </label>
      </div>
      <Color label="Text colour" value={layer.color} onChange={(v) => patch({ color: v })} />
    </div>
  );
}

function ImageFields({
  layer,
  patch,
  onReplaceImage,
}: {
  layer: ImageLayer;
  patch: PatchFn;
  onReplaceImage: (id: string, file: File) => void;
}) {
  return (
    <div className="space-y-3 border-t border-line pt-3">
      <div className="grid grid-cols-2 gap-2">
        <label className={LABEL}>
          Fit
          <select value={layer.fit} onChange={(e) => patch({ fit: e.target.value })} className={INPUT}>
            {FIT_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          Bleed mode
          <select value={layer.bleed} onChange={(e) => patch({ bleed: e.target.value })} className={INPUT}>
            {BLEED_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Color label="Solid bleed colour" value={layer.solid} onChange={(v) => patch({ solid: v })} />
      <p className="text-[11px] text-muted">
        Source: {`${layer.naturalW} × ${layer.naturalH} px`}
        {!layer.src ? " — no image loaded" : ""}
      </p>
      <label className={`${BTN} inline-block cursor-pointer`}>
        Replace image…
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onReplaceImage(layer.id, file);
            e.target.value = "";
          }}
        />
      </label>
    </div>
  );
}

function BarcodeFields({ layer, patch }: { layer: BarcodeLayer; patch: PatchFn }) {
  const opts = layer.options;
  return (
    <div className="space-y-3 border-t border-line pt-3">
      <Row label="Symbology">
        <select
          value={opts.symbology}
          onChange={(e) => {
            const sym = e.target.value as BarcodeSymbology;
            patch({
              options: { ...defaultBarcodeOptions(sym), value: layer.data, showDigits: opts.showDigits, barHeight: opts.barHeight },
            });
          }}
          className={INPUT}
        >
          {SYMBOLOGIES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </Row>
      <Row label="Data">
        <input
          value={layer.data}
          onChange={(e) => patch({ data: e.target.value, options: { ...opts, value: e.target.value } })}
          className={`${INPUT} font-mono`}
        />
      </Row>
      <div className="grid grid-cols-2 gap-2">
        <Num
          label="Magnification (%)"
          value={opts.magnification}
          onChange={(v) => patch({ options: { ...opts, magnification: Math.min(200, Math.max(50, v)) } })}
          step={5}
        />
        <Num
          label="Bar height (mm)"
          value={opts.barHeight}
          onChange={(v) => patch({ options: { ...opts, barHeight: Math.max(2, v) } })}
          step={1}
        />
      </div>
      <label className="flex items-center gap-2 text-xs text-ink">
        <input
          type="checkbox"
          checked={opts.showDigits}
          onChange={(e) => patch({ options: { ...opts, showDigits: e.target.checked } })}
          className="accent-brand"
        />
        Show human-readable digits
      </label>
      <p className="text-[11px] leading-relaxed text-muted">Tip: the Barcode Generator tool has full control over quiet zones, colours and bearer bars.</p>
    </div>
  );
}

function QrFields({ layer, patch }: { layer: QrLayer; patch: PatchFn }) {
  const style = layer.style;
  const setStyle = (p: Partial<QrLayer["style"]>) => patch({ style: { ...style, ...p } });
  return (
    <div className="space-y-3 border-t border-line pt-3">
      <Row label="Content">
        <textarea value={layer.text} onChange={(e) => patch({ text: e.target.value })} rows={2} className={INPUT} />
      </Row>
      <div className="grid grid-cols-2 gap-2">
        <label className={LABEL}>
          Error correction
          <select value={layer.ecc} onChange={(e) => patch({ ecc: e.target.value as EccLevel })} className={INPUT}>
            {(Object.keys(ECC_LABELS) as EccLevel[]).map((e) => (
              <option key={e} value={e}>
                {ECC_LABELS[e]}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          Module shape
          <select value={style.moduleShape} onChange={(e) => setStyle({ moduleShape: e.target.value as QrLayer["style"]["moduleShape"] })} className={INPUT}>
            <option value="square">Square</option>
            <option value="rounded">Rounded</option>
            <option value="dots">Dots</option>
          </select>
        </label>
      </div>
      <Color label="Foreground" value={style.fg} onChange={(v) => setStyle({ fg: v })} />
      <Color label="Background" value={style.bg} onChange={(v) => setStyle({ bg: v })} />
      <Row label="Caption (optional)">
        <input value={style.caption} onChange={(e) => setStyle({ caption: e.target.value })} className={INPUT} />
      </Row>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={style.transparent} onChange={(e) => setStyle({ transparent: e.target.checked })} className="accent-brand" />
          Transparent background
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={style.frame} onChange={(e) => setStyle({ frame: e.target.checked })} className="accent-brand" />
          Frame
        </label>
      </div>
    </div>
  );
}
