"use client";

import FilePicker from "@/components/FilePicker";
import { useEffect, useMemo, useRef, useState } from "react";
import Scene3D, {
  type CaptureOptions,
  type Scene3DHandle,
  type SceneMaterial,
  type SceneRecordOptions,
} from "@/components/Scene3D";
import { BACKDROPS, type Background } from "@/lib/client/backdrops";
import { downloadDataUrl, formatBytes, loadImage, readFileAsDataUrl } from "@/lib/client/dom";
import {
  CAMERA_ANGLES,
  DEFAULT_SCENE_ID,
  SCENE_GROUPS,
  getScene,
  isSceneId,
  sceneSwatch,
  scenesInGroup,
  type SceneGroupId,
} from "@/lib/client/scenes";
import { MOTIONS, getMotion, isMotionId, type MotionId } from "@/lib/client/motion";
import { VIDEO_SIZES, canRecordVideo, pickMimeType, type VideoFormat, type VideoSize } from "@/lib/client/recorder";
import type { ArtworkLayer } from "@/lib/tools/layers";
import { BRANDS, dressDieline, pickBrand } from "@/lib/art";
import { frontPanelOf } from "@/lib/client/front";
import {
  CATEGORY_LABELS,
  STRUCTURES,
  fmt,
  getBoard,
  getPresets,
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
const CHIP_ON = "border-brand bg-brand-soft/70 text-ink";
const CHIP_OFF = "border-line text-muted hover:border-brand/40";

/** Driven by render scripts when the page is opened with ?automation=1. */
export interface MockupAutomation {
  ready: Promise<void>;
  capture: (size?: number, opts?: CaptureOptions) => string | null;
  setArtwork: (layers: ArtworkLayer[]) => Promise<void>;
  record: (
    opts?: SceneRecordOptions,
  ) => Promise<{ url: string; fileName: string; mimeType: string; bytes: number; width: number; height: number; durationSec: number }>;
}

declare global {
  interface Window {
    __creaseosMockup?: MockupAutomation & { brand?: string };
  }
}

function parseNum(text: string): number {
  const v = Number.parseFloat(text.replace(",", "."));
  return Number.isFinite(v) ? v : NaN;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type RecState =
  | { status: "idle" }
  | { status: "recording"; progress: number }
  | { status: "done"; url: string; fileName: string; bytes: number; mimeType: string }
  | { status: "error"; message: string };

export default function MockupTool() {
  const sceneRef = useRef<Scene3DHandle>(null);
  const initial = useMemo(() => {
    const s = getStructure("reverse-tuck-end")!;
    return {
      id: s.id,
      dims: { L: String(s.dims.L.default), W: String(s.dims.W.default), H: String(s.dims.H.default) },
    };
  }, []);
  const initialScene = getScene(DEFAULT_SCENE_ID);
  const initialCam = CAMERA_ANGLES[initialScene.camera];

  const [structureId, setStructureId] = useState(initial.id);
  const [dimsText, setDimsText] = useState(initial.dims);
  const [material, setMaterial] = useState<SceneMaterial>("auto");
  const [sceneId, setSceneId] = useState(initialScene.id);
  const [sceneGroup, setSceneGroup] = useState<SceneGroupId>(initialScene.group);
  const [bgId, setBgId] = useState("scene");
  const [photo, setPhoto] = useState<{ url: string; img: HTMLImageElement; name: string } | null>(null);
  const [bgError, setBgError] = useState<string | null>(null);
  const [exposure, setExposure] = useState(initialScene.lighting.exposure);
  const [shadow, setShadow] = useState(initialScene.floor.shadow);
  const [rotationY, setRotationY] = useState(initialCam.azimuth);
  const [tiltX, setTiltX] = useState(initialCam.elevation);
  const [zoom, setZoom] = useState(initialCam.zoom);
  const [motionId, setMotionId] = useState<MotionId | "none">("none");
  const [playing, setPlaying] = useState(true);
  const [artwork, setArtwork] = useState<ArtworkLayer[] | undefined>(undefined);
  /** Sample brand artwork: "none", "auto" (the brand that suits the structure) or a brand id. */
  const [brandId, setBrandId] = useState("auto");
  /** Still fold amount from the URL (?fold=0 shows a folded card as its open spread); closed by default. */
  const [restFold, setRestFold] = useState<number | undefined>(undefined);
  const [transparentPng, setTransparentPng] = useState(false);
  const [captureMsg, setCaptureMsg] = useState<string | null>(null);
  const [clean, setClean] = useState(false);
  const [videoSize, setVideoSize] = useState<VideoSize>("1080p");
  const [videoFormat, setVideoFormat] = useState<VideoFormat>("auto");
  const [videoSupport, setVideoSupport] = useState<{ any: boolean; mp4: boolean }>({ any: true, mp4: true });
  const [rec, setRec] = useState<RecState>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);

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

  const brand = brandId === "none" ? null : brandId === "auto" ? pickBrand(structure) : (BRANDS.find((b) => b.id === brandId) ?? null);
  const brandArtwork = useMemo(() => (dieline && brand ? dressDieline(dieline, brand) : undefined), [dieline, brand]);
  // With artwork on, turn the pack so its main printed face is in view.
  const frontPanel = useMemo(() => (dieline && (artwork || brandArtwork) ? frontPanelOf(dieline) : null), [dieline, artwork, brandArtwork]);
  const brandRef = useRef("");
  useEffect(() => {
    brandRef.current = brand?.id ?? "";
  }, [brand]);

  const background: Background | null =
    bgId === "scene"
      ? null
      : bgId === "photo" && photo
        ? { id: "photo", label: "Your photo", kind: "image", url: photo.url }
        : (BACKDROPS.find((b) => b.id === bgId) ?? null);

  const scenePreset = getScene(sceneId);
  const motion = motionId === "none" ? null : getMotion(motionId);

  function applyScene(id: string) {
    const s = getScene(id);
    const cam = CAMERA_ANGLES[s.camera];
    setSceneId(s.id);
    setSceneGroup(s.group);
    setBgId("scene");
    setExposure(s.lighting.exposure);
    setShadow(s.floor.shadow);
    setRotationY(cam.azimuth);
    setTiltX(cam.elevation);
    setZoom(cam.zoom);
    setCaptureMsg(null);
  }

  function chooseStructure(id: string) {
    const next = getStructure(id);
    if (!next) return;
    setStructureId(id);
    setDimsText({ L: String(next.dims.L.default), W: String(next.dims.W.default), H: String(next.dims.H.default) });
    setCaptureMsg(null);
  }

  // URL parameters for links and render scripts:
  // ?structure=<id>&scene=<id>&motion=<id>&size=<preset id or LxWxH>&clean=1&automation=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const s = getStructure(params.get("structure") ?? "") ?? getStructure(initial.id)!;
    let next = { L: String(s.dims.L.default), W: String(s.dims.W.default), H: String(s.dims.H.default) };
    const size = params.get("size");
    if (size) {
      const preset = getPresets(s.id).find((p) => p.id === size);
      const m = size.match(/^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/i);
      if (preset) next = { L: String(preset.L), W: String(preset.W), H: String(preset.H) };
      else if (m) next = { L: m[1], W: m[2], H: m[3] };
    }
    /* eslint-disable react-hooks/set-state-in-effect -- one-time read of the URL after hydration */
    setStructureId(s.id);
    setDimsText(next);
    const sceneParam = params.get("scene");
    if (isSceneId(sceneParam)) applyScene(sceneParam!);
    const motionParam = params.get("motion");
    if (isMotionId(motionParam)) setMotionId(motionParam);
    if (params.get("clean") === "1") setClean(true);
    const foldParam = Number(params.get("fold"));
    if (params.has("fold") && Number.isFinite(foldParam)) setRestFold(Math.min(1, Math.max(0, foldParam)));
    const brandParam = params.get("brand");
    if (brandParam && (brandParam === "none" || brandParam === "auto" || BRANDS.some((b) => b.id === brandParam))) setBrandId(brandParam);
    const mp4 = pickMimeType("mp4", (t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t));
    setVideoSupport({ any: canRecordVideo(), mp4: mp4?.extension === "mp4" });
    /* eslint-enable react-hooks/set-state-in-effect */

    if (params.get("automation") !== "1") return;
    let resolveReady: () => void = () => undefined;
    let rejectReady: (e: unknown) => void = () => undefined;
    const ready = new Promise<void>((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });
    const waitForScene = async () => {
      // Let React apply the URL state before checking the view.
      await sleep(120);
      for (let i = 0; i < 200 && !sceneRef.current; i++) await sleep(50);
      if (!sceneRef.current) throw new Error("The 3D view did not start.");
      await sceneRef.current.whenReady();
    };
    window.__creaseosMockup = {
      get brand() {
        return brandRef.current;
      },
      ready,
      capture: (px = 1200, opts) => sceneRef.current?.capture(px, opts) ?? null,
      setArtwork: async (layers) => {
        setArtwork(layers);
        await waitForScene();
      },
      record: async (opts) => {
        await waitForScene();
        const r = await sceneRef.current!.record(opts);
        return {
          url: URL.createObjectURL(r.blob),
          fileName: r.fileName,
          mimeType: r.mimeType,
          bytes: r.blob.size,
          width: r.width,
          height: r.height,
          durationSec: r.durationSec,
        };
      },
    };
    waitForScene().then(resolveReady, rejectReady);
    return () => {
      delete window.__creaseosMockup;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Free the last recording when it is replaced or the tool closes.
  const recUrl = rec.status === "done" ? rec.url : null;
  useEffect(() => {
    return () => {
      if (recUrl) URL.revokeObjectURL(recUrl);
    };
  }, [recUrl]);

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
    const cam = CAMERA_ANGLES[scenePreset.camera];
    setRotationY(cam.azimuth);
    setTiltX(cam.elevation);
    setZoom(cam.zoom);
    setMotionId("none");
  }

  function capture() {
    const dataUrl = sceneRef.current?.capture(1200, { transparent: transparentPng });
    if (!dataUrl) {
      setCaptureMsg("The renderer is still warming up — try again in a moment.");
      return;
    }
    downloadDataUrl(dataUrl, `mockup-${structure.id}-${dims.L}x${dims.W}x${dims.H}.png`);
    setCaptureMsg("Saved a 1200 × 1200 PNG to your downloads.");
  }

  async function recordVideo() {
    const view = sceneRef.current;
    if (!view) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setRec({ status: "recording", progress: 0 });
    try {
      const r = await view.record({
        size: videoSize,
        format: videoFormat,
        baseName: `mockup-${structure.id}-${sceneId}`,
        signal: ctrl.signal,
        onProgress: (p) => setRec({ status: "recording", progress: p }),
      });
      setRec({ status: "done", url: URL.createObjectURL(r.blob), fileName: r.fileName, bytes: r.blob.size, mimeType: r.mimeType });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") setRec({ status: "idle" });
      else setRec({ status: "error", message: "Recording failed. Try 720p or another browser." });
    } finally {
      abortRef.current = null;
    }
  }

  const viewer = dieline ? (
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
      scene={sceneId}
      motion={motionId}
      playing={playing}
      artwork={artwork ?? brandArtwork}
      front={frontPanel}
      restFold={restFold}
      onOrbit={(dAz, dEl) => {
        setRotationY((prev) => {
          const next = prev + dAz;
          return ((next + 180) % 360 + 360) % 360 - 180;
        });
        setTiltX((prev) => clamp(prev + dEl, 0, 80));
      }}
      onZoom={(d) => setZoom((prev) => clamp(prev + d, 0.8, 2.6))}
      className="h-full w-full cursor-grab active:cursor-grabbing"
    />
  ) : (
    <div className="grid h-full w-full place-items-center bg-paper p-6 text-center text-sm text-muted">
      Fix the dimensions to build the mockup.
    </div>
  );

  if (clean) {
    return <div className="fixed inset-0 z-[100] bg-white">{viewer}</div>;
  }

  const recording = rec.status === "recording";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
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

        <label className="block">
          <span className={LABEL}>Sample artwork</span>
          <select
            value={brandId}
            onChange={(e) => {
              setArtwork(undefined);
              setBrandId(e.target.value);
            }}
            className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
          >
            <option value="auto">Match the structure</option>
            <option value="none">Plain board</option>
            {BRANDS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>

        <fieldset>
          <legend className={LABEL}>Scene</legend>
          <div className="mt-2 flex flex-wrap gap-1.5" role="tablist" aria-label="Scene groups">
            {SCENE_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={sceneGroup === g.id}
                onClick={() => setSceneGroup(g.id)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${sceneGroup === g.id ? CHIP_ON : CHIP_OFF}`}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {scenesInGroup(sceneGroup).map((s) => {
              const sw = sceneSwatch(s);
              const on = sceneId === s.id && bgId === "scene";
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => applyScene(s.id)}
                  aria-pressed={on}
                  title={s.name}
                  className={`block w-full overflow-hidden rounded-lg border text-start transition ${
                    on ? "border-brand ring-2 ring-brand/20" : "border-line hover:border-brand/50"
                  }`}
                >
                  <span className="relative block h-12 w-full overflow-hidden" style={{ background: sw.backdrop }}>
                    <span
                      className="absolute inset-x-0 bottom-0 h-[40%]"
                      style={{ background: `linear-gradient(180deg, transparent, ${sw.floor})` }}
                    />
                    <span className="absolute bottom-[18%] left-1/2 h-5 w-3.5 -translate-x-1/2 rounded-[2px] bg-white/95 shadow-[0_2px_3px_rgba(0,0,0,0.25)]" />
                    {sw.accent ? (
                      <span
                        className="absolute bottom-[16%] left-[64%] h-2.5 w-2.5 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
                        style={{ background: sw.accent }}
                      />
                    ) : null}
                  </span>
                  <span className="block truncate px-2 py-1 text-[11px] font-medium text-ink">{s.name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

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
                className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${material === id ? CHIP_ON : CHIP_OFF}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <fieldset>
          <legend className={LABEL}>Backdrop</legend>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => setBgId("scene")}
              aria-pressed={bgId === "scene"}
              title="Scene backdrop"
              className={`block w-full overflow-hidden rounded-lg border transition ${
                bgId === "scene" ? "border-brand ring-2 ring-brand/20" : "border-line hover:border-brand/50"
              }`}
            >
              <span className="block h-9 w-full" style={{ background: sceneSwatch(scenePreset).backdrop }} />
              <span className="block truncate px-1 py-1 text-[10px] font-medium text-ink">Scene</span>
            </button>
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
          <div className="mt-2 text-[11px] text-muted">
            <p>Or use a photo of your own (15 MB, PNG/JPG/WebP)</p>
            <FilePicker className="mt-1" label="Backdrop photo" accept="image/png,image/jpeg,image/webp" onFile={onPhoto} />
          </div>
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
              max={80}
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
            {viewer}
            <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/85 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
              Drag to orbit · scroll to zoom
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-tight">Motion</h2>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              disabled={motionId === "none"}
              aria-pressed={!playing}
              className={`${BTN} disabled:opacity-40`}
            >
              {playing ? "Pause" : "Play"}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
            <button
              type="button"
              onClick={() => setMotionId("none")}
              aria-pressed={motionId === "none"}
              className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${motionId === "none" ? CHIP_ON : CHIP_OFF}`}
            >
              Still
            </button>
            {MOTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMotionId(m.id);
                  setPlaying(true);
                }}
                aria-pressed={motionId === m.id}
                title={m.note}
                className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${motionId === m.id ? CHIP_ON : CHIP_OFF}`}
              >
                {m.name}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">{motion ? motion.note : "No motion: the pack stands still."}</p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Capture</h2>
          <p className="mt-0.5 text-xs text-muted">
            Renders the current pose and backdrop at 1200 × 1200 px with transparency preserved for the transparent backdrop.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={capture} disabled={!dieline || recording} className={`${BTN_PRIMARY} disabled:opacity-40`}>
              Download PNG · 1200 × 1200
            </button>
            <label className="flex items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={transparentPng}
                onChange={(e) => setTransparentPng(e.target.checked)}
                className="accent-brand"
              />
              Transparent background
            </label>
            <span className="text-xs text-muted">{captureMsg ?? `Texture budget: ${formatBytes(1200 * 1200 * 4)} raw`}</span>
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Video</h3>
            <p className="mt-1 text-xs text-muted">
              Records the chosen motion (a turntable when the pack stands still) on this device. Nothing is uploaded.
            </p>
            {videoSupport.any ? (
              <>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-md">
                  <label className={LABEL}>
                    Video size
                    <select
                      value={videoSize}
                      onChange={(e) => setVideoSize(e.target.value as VideoSize)}
                      disabled={recording}
                      className={INPUT}
                    >
                      {(Object.keys(VIDEO_SIZES) as VideoSize[]).map((k) => (
                        <option key={k} value={k}>
                          {VIDEO_SIZES[k].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={LABEL}>
                    Format
                    <select
                      value={videoFormat}
                      onChange={(e) => setVideoFormat(e.target.value as VideoFormat)}
                      disabled={recording}
                      className={INPUT}
                    >
                      <option value="auto">Best available</option>
                      <option value="mp4">MP4 (H.264)</option>
                      <option value="webm">WebM</option>
                    </select>
                  </label>
                </div>
                {!videoSupport.mp4 ? (
                  <p className="mt-2 text-xs text-muted">This browser cannot write MP4, so videos are saved as WebM.</p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {rec.status === "recording" ? (
                    <>
                      <span className="text-sm font-medium text-ink" aria-live="polite">
                        <span>Recording…</span> <span>{Math.round(rec.progress * 100)}%</span>
                      </span>
                      <button type="button" onClick={() => abortRef.current?.abort()} className={BTN}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={recordVideo} disabled={!dieline} className={`${BTN_PRIMARY} disabled:opacity-40`}>
                      Record video
                    </button>
                  )}
                  {rec.status === "done" ? (
                    <>
                      <a href={rec.url} download={rec.fileName} className={BTN}>
                        Download video
                      </a>
                      <span className="text-xs text-muted" data-no-i18n="true">
                        {rec.fileName} · {formatBytes(rec.bytes)}
                      </span>
                    </>
                  ) : null}
                  {rec.status === "error" ? (
                    <p role="alert" className="text-xs text-red-700">
                      {rec.message}
                    </p>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs text-muted">This browser cannot record video. Try a recent Chrome, Edge or Firefox.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
