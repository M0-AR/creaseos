"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { downloadDataUrl, formatBytes, loadImage, readFileAsDataUrl } from "@/lib/client/dom";
import { BACKDROPS, paintBackdrop } from "@/lib/client/backdrops";

const FORMATS = [
  { id: "square", label: "Square 1:1", note: "1200 × 1200", width: 1200, height: 1200 },
  { id: "portrait", label: "Portrait 4:5", note: "1080 × 1350", width: 1080, height: 1350 },
  { id: "landscape", label: "Landscape 16:9", note: "1920 × 1080", width: 1920, height: 1080 },
  { id: "story", label: "Story 9:16", note: "1080 × 1920", width: 1080, height: 1920 },
];

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
<defs>
<linearGradient id="body" x1="0" y1="0" x2="1" y2="0.2"><stop offset="0" stop-color="#fbf8ff"/><stop offset="0.55" stop-color="#ddd2fb"/><stop offset="1" stop-color="#a78bfa"/></linearGradient>
<linearGradient id="cap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#4c1d95"/></linearGradient>
</defs>
<rect x="255" y="190" width="290" height="640" rx="24" fill="url(#body)"/>
<rect x="300" y="120" width="200" height="110" rx="16" fill="url(#cap)"/>
<rect x="305" y="430" width="190" height="170" rx="12" fill="#ffffff" opacity="0.9"/>
<text x="400" y="498" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="44" letter-spacing="6" fill="#3b0764">LUMA</text>
<text x="400" y="540" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="21" fill="#6d28d9">balancing serum</text>
<text x="400" y="575" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="16" letter-spacing="2" fill="#8b5cf6">50 ML</text>
</svg>`;

const SAMPLE_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_SVG)}`;

const LABEL = "block text-xs font-medium text-muted";
const BTN =
  "rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark";
const BTN_PRIMARY =
  "rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark";

function paintProduct(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: HTMLImageElement,
  scalePct: number,
  posPct: number,
  shadowPct: number,
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const fit = Math.min(w / iw, h / ih);
  const s = fit * 0.82 * (scalePct / 100);
  const dw = iw * s;
  const dh = ih * s;
  const cx = w / 2;
  const cy = h * (0.5 + (posPct / 100) * 0.45);

  if (shadowPct > 0) {
    const rx = dw * 0.42;
    const ry = Math.max(10, dh * 0.045);
    const sy = cy + dh / 2 - ry * 0.35;
    ctx.save();
    ctx.translate(cx, sy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    g.addColorStop(0, `rgba(23, 18, 58, ${(shadowPct / 100) * 0.42})`);
    g.addColorStop(0.6, `rgba(23, 18, 58, ${(shadowPct / 100) * 0.16})`);
    g.addColorStop(1, "rgba(23, 18, 58, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
}

export default function BackgroundMaker() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [source, setSource] = useState<{ url: string; name: string; width: number; height: number }>({
    url: SAMPLE_URL,
    name: "Sample package",
    width: 800,
    height: 1000,
  });
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backdropId, setBackdropId] = useState("lilac");
  const [formatId, setFormatId] = useState("square");
  const [scale, setScale] = useState(100);
  const [position, setPosition] = useState(0);
  const [shadow, setShadow] = useState(55);

  const backdrop = BACKDROPS.find((b) => b.id === backdropId) ?? BACKDROPS[0];
  const format = FORMATS.find((f) => f.id === formatId) ?? FORMATS[0];

  useEffect(() => {
    let active = true;
    loadImage(source.url)
      .then((img) => {
        if (active) setImage(img);
      })
      .catch(() => {
        if (active) setError("Could not load that image.");
      });
    return () => {
      active = false;
    };
  }, [source]);

  const draw = useMemo(
    () =>
      (ctx: CanvasRenderingContext2D, w: number, h: number, img: HTMLImageElement | null) => {
        paintBackdrop(ctx, w, h, backdrop);
        if (img) paintProduct(ctx, w, h, img, scale, position, shadow);
      },
    [backdrop, scale, position, shadow],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 900;
    canvas.height = Math.round((900 * format.height) / format.width);
    const ctx = canvas.getContext("2d");
    if (ctx) draw(ctx, canvas.width, canvas.height, image);
  }, [draw, format, image]);

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setError("Images must be 20 MB or smaller.");
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const img = await loadImage(dataUrl);
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (w * h > 32_000_000) {
        setError(`That image is ${(w * h / 1_000_000).toFixed(1)} megapixels — the limit is 32 MP.`);
        return;
      }
      setSource({ url: dataUrl, name: file.name, width: w, height: h });
    } catch {
      setError("Could not read that image.");
    }
  }

  function exportPng() {
    const img = image;
    const canvas = document.createElement("canvas");
    canvas.width = format.width;
    canvas.height = format.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    draw(ctx, format.width, format.height, img);
    const suffix = backdrop.kind === "none" ? "-transparent" : "";
    downloadDataUrl(canvas.toDataURL("image/png"), `${source.name.replace(/\.[^.]+$/, "") || "packaging"}-${format.width}x${format.height}${suffix}.png`);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="space-y-5 rounded-2xl border border-line bg-white p-5">
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Product cut-out</span>
          <input
            type="file"
            accept="image/png,image/webp"
            onChange={(e) => onFile(e.target.files?.[0])}
            className="mt-2 block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-dark"
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
            Transparent PNG or WebP up to 20 MB and 32 MP. You are using: <strong className="text-ink">{source.name}</strong>{" "}
            ({source.width} × {source.height} px).
          </p>
          {error ? (
            <p role="alert" className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </p>
          ) : null}
          {source.url !== SAMPLE_URL ? (
            <button
              type="button"
              className={`${BTN} mt-2`}
              onClick={() => setSource({ url: SAMPLE_URL, name: "Sample package", width: 800, height: 1000 })}
            >
              Use the built-in sample
            </button>
          ) : null}
        </div>

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Backdrop</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {BACKDROPS.map((b) => (
              <div key={b.id}>
                <button
                  type="button"
                  onClick={() => setBackdropId(b.id)}
                  aria-pressed={backdropId === b.id}
                  className={`block w-full overflow-hidden rounded-xl border text-left transition ${
                    backdropId === b.id ? "border-brand ring-2 ring-brand/20" : "border-line hover:border-brand/50"
                  }`}
                >
                  <span
                    className="block h-10 w-full bg-[linear-gradient(45deg,#eee_25%,transparent_25%),linear-gradient(-45deg,#eee_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#eee_75%),linear-gradient(-45deg,transparent_75%,#eee_75%)] bg-[length:10px_10px] bg-[position:0_0,0_5px,5px_-5px,-5px_0px]"
                    style={{
                      background:
                        b.kind === "none"
                          ? undefined
                          : b.kind === "radial"
                            ? `radial-gradient(circle at 50% 20%, ${b.from}, ${b.mid ?? b.to} 55%, ${b.to})`
                            : `linear-gradient(${b.angle ?? 160}deg, ${b.from}, ${b.mid ?? b.to} 50%, ${b.to})`,
                    }}
                  />
                  <span className="block bg-white px-2 py-1 text-[11px] font-medium text-ink">{b.label}</span>
                </button>
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Canvas format</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFormatId(f.id)}
                aria-pressed={formatId === f.id}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                  formatId === f.id ? "border-brand bg-brand-soft/70 text-ink" : "border-line bg-white text-muted hover:border-brand/40"
                }`}
              >
                <span className="block font-semibold">{f.label}</span>
                <span className="block text-[11px] tabular-nums text-muted">{f.note}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-3">
          <label className={LABEL}>
            Product scale — {scale}%
            <input
              type="range"
              min={40}
              max={130}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="mt-2 w-full accent-brand"
            />
          </label>
          <label className={LABEL}>
            Vertical position — {position > 0 ? `+${position}` : position}
            <input
              type="range"
              min={-50}
              max={50}
              value={position}
              onChange={(e) => setPosition(Number(e.target.value))}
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
      </aside>

      <section className="space-y-4">
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Preview</h2>
              <p className="mt-0.5 text-xs text-muted">
                {format.label} · {format.width} × {format.height} px · {backdrop.label}
              </p>
            </div>
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] text-brand-dark">
              {`${formatBytes(format.width * format.height * 4)} estimate`}
            </span>
          </div>
          <div className="mt-4 grid place-items-center overflow-hidden rounded-xl border border-line bg-[linear-gradient(45deg,#f4f2fa_25%,transparent_25%),linear-gradient(-45deg,#f4f2fa_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f4f2fa_75%),linear-gradient(-45deg,transparent_75%,#f4f2fa_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0px] p-4">
            <canvas
              ref={canvasRef}
              className="block h-auto w-full max-w-[640px] rounded-lg shadow-[0_18px_40px_-30px_rgba(23,18,58,0.5)]"
              aria-label="Background composition preview"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Download</h2>
          <p className="mt-0.5 text-xs text-muted">Exports at full format resolution. Pick “Transparent” as the backdrop for an alpha PNG.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={exportPng} className={BTN_PRIMARY}>
              Download PNG · {format.width} × {format.height}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
