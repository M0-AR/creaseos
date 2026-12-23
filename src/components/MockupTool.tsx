"use client";

import { useMemo, useRef, useState } from "react";
import Scene3D, { type Scene3DHandle, type SceneMaterial } from "@/components/Scene3D";
import { BACKDROPS, type Background } from "@/lib/client/backdrops";
import { downloadDataUrl, formatBytes, loadImage, readFileAsDataUrl } from "@/lib/client/dom";
import {
  CATEGORY_LABELS,
  STRUCTURES,
  fmt,
  getBoard,
  getStructure,
  validateDims,
  type Dieline,
} from "@/lib/engine";
import type { CategoryId } from "@/lib/engine/types";

const LABEL = "block text-xs font-medium text-muted";
const INPUT =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const BTN =
  "rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark";
const BTN_PRIMARY =
  "rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark";

function parseNum(text: string): number {
  const v = Number.parseFloat(text.replace(",", "."));
  return Number.isFinite(v) ? v : NaN;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

export default function MockupTool() {
  const sceneRef = useRef<Scene3DHandle>(null);
  const initial = useMemo(() => {
    const s = getStructure("reverse-tuck-end")!;
    return {
      id: s.id,
      dims: { L: String(s.dims.L.default), W: String(s.dims.W.default), H: String(s.dims.H.default) },
    };
  }, []);

  const [structureId, setStructureId] = useState(initial.id);
  const [dimsText, setDimsText] = useState(initial.dims);
  const [material, setMaterial] = useState<SceneMaterial>("auto");
  const [bgId, setBgId] = useState("lilac");
  const [photo, setPhoto] = useState<{ url: string; img: HTMLImageElement; name: string } | null>(null);
  const [bgError, setBgError] = useState<string | null>(null);
  const [exposure, setExposure] = useState(1.05);
  const [shadow, setShadow] = useState(60);
  const [rotationY, setRotationY] = useState(-32);
  const [tiltX, setTiltX] = useState(20);
  const [zoom, setZoom] = useState(1);
  const [turntable, setTurntable] = useState(false);
  const [captureMsg, setCaptureMsg] = useState<string | null>(null);

  const structure = getStructure(structureId) ?? getStructure(initial.id)!;
  const groups = (Object.keys(CATEGORY_LABELS) as CategoryId[])
    .map((cat) => ({
      cat,
      label: CATEGORY_LABELS[cat],
      items: STRUCTURES.filter((s) => s.category === cat),
    }))
    .filter((g) => g.items.length > 0);

  const dims = { L: parseNum(dimsText.L), W: parseNum(dimsText.W), H: parseNum(dimsText.H) };
  const dimError = validateDims(structure, dims);
  const dieline: Dieline | null = useMemo(() => {
    if (dimError) return null;
    try {
      return structure.build({ ...dims, board: getBoard(structure.materials[0]) });
    } catch {
      return null;
    }
  }, [structure, dims.L, dims.W, dims.H, dimError]); // eslint-disable-line react-hooks/exhaustive-deps

  const background: Background =
    bgId === "photo" && photo
      ? { id: "photo", label: "Your photo", kind: "image", url: photo.url }
      : (BACKDROPS.find((b) => b.id === bgId) ?? BACKDROPS[0]);

  function chooseStructure(id: string) {
    const next = getStructure(id);
    if (!next) return;
    setStructureId(id);
    setDimsText({ L: String(next.dims.L.default), W: String(next.dims.W.default), H: String(next.dims.H.default) });
    setCaptureMsg(null);
  }

  async function onPhoto(file: File | undefined) {
    setBgError(null);
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setBgError("Background images must be 15 MB or smaller.");
      return;
    }
    try {
      const url = await readFileAsDataUrl(file);
      const img = await loadImage(url);
      if (img.naturalWidth * img.naturalHeight > 40_000_000) {
        setBgError("That image is too large (40 MP limit).");
        return;
      }
      setPhoto({ url, img, name: file.name });
      setBgId("photo");
    } catch {
      setBgError("Could not read that image.");
    }
  }

  function resetView() {
    setRotationY(-32);
    setTiltX(20);
    setZoom(1);
    setTurntable(false);
  }

  function capture() {
    const dataUrl = sceneRef.current?.capture(1200);
    if (!dataUrl) {
      setCaptureMsg("The renderer is still warming up — try again in a moment.");
      return;
    }
    downloadDataUrl(dataUrl, `mockup-${structure.id}-${dims.L}x${dims.W}x${dims.H}.png`);
    setCaptureMsg("Saved a 1200 × 1200 PNG to your downloads.");
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="space-y-5 rounded-2xl border border-line bg-white p-5">
        <div>
          <label className={LABEL} htmlFor="mk-structure">
            Structure
          </label>
          <select id="mk-structure" value={structureId} onChange={(e) => chooseStructure(e.target.value)} className={INPUT}>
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
        {dimError ? (
          <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {dimError}
          </p>
        ) : null}

        <div>
          <span className={LABEL}>Board / finish</span>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {(
              [
                ["auto", "Auto"],
                ["white", "White"],
                ["kraft", "Kraft"],
                ["lilac", "Lilac"],
              ] as [SceneMaterial, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMaterial(id)}
                aria-pressed={material === id}
                className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                  material === id ? "border-brand bg-brand-soft/70 text-ink" : "border-line text-muted hover:border-brand/40"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <fieldset>
          <legend className={LABEL}>Backdrop</legend>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {BACKDROPS.map((b) => (
              <div key={b.id}>
                <button
                  type="button"
                  onClick={() => setBgId(b.id)}
                  aria-pressed={bgId === b.id}
                  title={b.label}
                  className={`block w-full overflow-hidden rounded-lg border transition ${
                    bgId === b.id ? "border-brand ring-2 ring-brand/20" : "border-line hover:border-brand/50"
                  }`}
                >
                  <span
                    className="block h-9 w-full bg-[linear-gradient(45deg,#eee_25%,transparent_25%),linear-gradient(-45deg,#eee_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#eee_75%),linear-gradient(-45deg,transparent_75%,#eee_75%)] bg-[length:10px_10px] bg-[position:0_0,0_5px,5px_-5px,-5px_0px]"
                    style={{
                      background:
                        b.kind === "none"
                          ? undefined
                          : b.kind === "radial"
                            ? `radial-gradient(circle at 50% 20%, ${b.from}, ${b.mid ?? b.to} 55%, ${b.to})`
                            : `linear-gradient(${b.angle ?? 160}deg, ${b.from}, ${b.mid ?? b.to} 50%, ${b.to})`,
                    }}
                  />
                  <span className="block truncate px-1 py-1 text-[10px] font-medium text-ink">{b.label}</span>
                </button>
              </div>
            ))}
            {photo ? (
              <button
                type="button"
                onClick={() => setBgId("photo")}
                aria-pressed={bgId === "photo"}
                title={photo.name}
                className={`block w-full overflow-hidden rounded-lg border transition ${
                  bgId === "photo" ? "border-brand ring-2 ring-brand/20" : "border-line hover:border-brand/50"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="" className="h-9 w-full object-cover" />
                <span className="block truncate px-1 py-1 text-[10px] font-medium text-ink">Your photo</span>
              </button>
            ) : null}
          </div>
          <label className="mt-2 block text-[11px] text-muted">
            Or use a photo of your own (15 MB, PNG/JPG/WebP)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => onPhoto(e.target.files?.[0])}
              className="mt-1 block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-dark"
            />
          </label>
          {bgError ? (
            <p role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {bgError}
            </p>
          ) : null}
        </fieldset>

        <div className="space-y-3">
          <label className={LABEL}>
            Exposure — {exposure.toFixed(2)}
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.01}
              value={exposure}
              onChange={(e) => setExposure(Number(e.target.value))}
              className="mt-2 w-full accent-brand"
            />
          </label>
          <label className={LABEL}>
            Ground shadow — {shadow}%
            <input
              type="range"
              min={0}
              max={100}
              value={shadow}
              onChange={(e) => setShadow(Number(e.target.value))}
              className="mt-2 w-full accent-brand"
            />
          </label>
        </div>

        <div className="space-y-3 border-t border-line pt-4">
          <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Pose</span>
          <label className={LABEL}>
            Rotate — {Math.round(rotationY)}°
            <input
              type="range"
              min={-180}
              max={180}
              value={rotationY}
              onChange={(e) => setRotationY(Number(e.target.value))}
              className="mt-2 w-full accent-brand"
            />
          </label>
          <label className={LABEL}>
            Tilt — {Math.round(tiltX)}°
            <input
              type="range"
              min={0}
              max={75}
              value={tiltX}
              onChange={(e) => setTiltX(Number(e.target.value))}
              className="mt-2 w-full accent-brand"
            />
          </label>
          <label className={LABEL}>
            Zoom — {zoom.toFixed(2)}×
            <input
              type="range"
              min={0.8}
              max={2.6}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="mt-2 w-full accent-brand"
            />
          </label>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={turntable}
                onChange={(e) => setTurntable(e.target.checked)}
                className="accent-brand"
              />
              Turntable
            </label>
            <button type="button" onClick={resetView} className={BTN}>
              Reset view
            </button>
          </div>
        </div>
      </aside>

      <section className="space-y-4">
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Mockup</h2>
              <p className="mt-0.5 text-xs text-muted">
                {structure.name}
                {dieline ? ` · ${fmt(dieline.bbox.width, 0)} × ${fmt(dieline.bbox.height, 0)} mm blank · ${dieline.board.name}` : ""}
              </p>
            </div>
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] text-brand-dark">Live 3D</span>
          </div>
          <div className="relative mx-auto mt-4 aspect-square w-full max-w-[620px] overflow-hidden rounded-xl border border-line">
            {dieline ? (
              <Scene3D
                ref={sceneRef}
                dieline={dieline}
                background={background}
                backgroundImage={photo?.img ?? null}
                material={material}
                exposure={exposure}
                shadow={shadow}
                rotationY={rotationY}
                tiltX={tiltX}
                zoom={zoom}
                turntable={turntable}
                onOrbit={(dAz, dEl) => {
                  setRotationY((prev) => {
                    const next = prev + dAz;
                    return ((next + 180) % 360 + 360) % 360 - 180;
                  });
                  setTiltX((prev) => clamp(prev + dEl, 0, 75));
                }}
                onZoom={(d) => setZoom((prev) => clamp(prev + d, 0.8, 2.6))}
                className="h-full w-full cursor-grab active:cursor-grabbing"
              />
            ) : (
              <div className="grid h-full w-full place-items-center bg-paper p-6 text-center text-sm text-muted">
                Fix the dimensions to build the mockup.
              </div>
            )}
            <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/85 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
              Drag to orbit · scroll to zoom
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Capture</h2>
          <p className="mt-0.5 text-xs text-muted">
            Renders the current pose and backdrop at 1200 × 1200 px with transparency preserved for the transparent backdrop.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={capture} disabled={!dieline} className={`${BTN_PRIMARY} disabled:opacity-40`}>
              Download PNG · 1200 × 1200
            </button>
            <span className="text-xs text-muted">{captureMsg ?? `Texture budget: ${formatBytes(1200 * 1200 * 4)} raw`}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
