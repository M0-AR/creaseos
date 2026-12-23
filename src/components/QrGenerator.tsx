"use client";

import { useMemo, useState } from "react";
import {
  ECC_LABELS,
  defaultQrStyle,
  encodeQr,
  maxByteCapacity,
  qrGeometry,
  qrMinWidthMm,
  qrPayload,
  qrToPdf,
  qrToSvg,
  type EccLevel,
  type QrPayloadType,
  type QrStyle,
} from "@/lib/tools/qr";
import { buildGs1DigitalLink } from "@/lib/tools/gs1";
import {
  downloadBytes,
  downloadDataUrl,
  downloadText,
  rasterizeSvg,
  readFileAsDataUrl,
  svgDataUrl,
} from "@/lib/client/dom";

const TYPES: { id: QrPayloadType; label: string }[] = [
  { id: "link", label: "Link" },
  { id: "text", label: "Text" },
  { id: "wifi", label: "Wi-Fi" },
  { id: "contact", label: "Contact" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "gs1", label: "GS1 Digital Link" },
];

const INITIAL_FIELDS: Record<string, string> = {
  link: "https://example.com",
  text: "Scan for details",
  ssid: "",
  password: "",
  security: "WPA",
  hidden: "false",
  name: "",
  org: "",
  title: "",
  phone: "",
  email: "",
  url: "",
  subject: "",
  body: "",
  gs1Domain: "https://id.gs1.org",
  gtin: "",
  cpv: "",
  lot: "",
  serial: "",
  expiry: "",
};

const INPUT =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const LABEL = "block text-xs font-medium text-muted";
const BTN =
  "rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark disabled:cursor-not-allowed disabled:opacity-40";
const BTN_PRIMARY =
  "rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-40";
const TAB = "rounded-full px-3 py-1.5 text-xs font-semibold transition";

function fieldVisible(type: QrPayloadType, key: string): boolean {
  switch (type) {
    case "link":
      return key === "link";
    case "text":
      return key === "text";
    case "wifi":
      return ["ssid", "password", "security", "hidden"].includes(key);
    case "contact":
      return ["name", "org", "title", "phone", "email", "url"].includes(key);
    case "email":
      return ["email", "subject", "body"].includes(key);
    case "phone":
      return key === "phone";
    case "gs1":
      return ["gs1Domain", "gtin", "cpv", "lot", "serial", "expiry"].includes(key);
  }
}

export default function QrGenerator() {
  const [type, setType] = useState<QrPayloadType>("link");
  const [fields, setFields] = useState<Record<string, string>>(INITIAL_FIELDS);
  const [ecc, setEcc] = useState<EccLevel>("M");
  const [widthMm, setWidthMm] = useState(40);
  const [style, setStyle] = useState<QrStyle>(() => defaultQrStyle());
  const [logoError, setLogoError] = useState<string | null>(null);

  const gs1Result = useMemo(
    () =>
      buildGs1DigitalLink({
        domain: fields.gs1Domain,
        gtin: fields.gtin,
        cpv: fields.cpv,
        lot: fields.lot,
        serial: fields.serial,
        expiry: fields.expiry,
      }),
    [fields],
  );
  const payload = useMemo(
    () => (type === "gs1" ? gs1Result.uri : qrPayload(type, fields)),
    [type, fields, gs1Result],
  );
  const encoded = useMemo(() => {
    if (type === "gs1" && gs1Result.issues.length > 0) {
      return { ok: false as const, error: gs1Result.issues.map((issue) => issue.message).join(" ") };
    }
    if (!payload) {
      return {
        ok: false as const,
        error: type === "gs1" ? "Enter a valid GTIN to build a GS1 Digital Link." : "Enter content for the code.",
      };
    }
    try {
      const matrix = encodeQr(payload, ecc);
      return { ok: true as const, matrix };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : "This content is too long for a QR code." };
    }
  }, [payload, ecc, type, gs1Result]);

  const matrix = encoded.ok ? encoded.matrix : null;
  const bytes = new TextEncoder().encode(payload).length;
  const capacity = maxByteCapacity(ecc);
  const minWidth = matrix ? qrMinWidthMm(matrix) : 0;
  const belowMin = Boolean(matrix) && widthMm < minWidth;
  const geo = matrix ? qrGeometry(matrix, style, Math.max(10, widthMm)) : null;
  const svg = matrix ? qrToSvg(matrix, style, { widthMm: Math.max(10, widthMm) }) : "";

  function patch(partial: Partial<QrStyle>) {
    setStyle((prev) => ({ ...prev, ...partial }));
  }

  function setField(key: string, value: string) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  async function onLogo(file: File | undefined) {
    setLogoError(null);
    if (!file) {
      patch({ logoDataUrl: null });
      return;
    }
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
      setLogoError("Use a PNG, JPEG, WebP or SVG logo.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError("Logo files should be under 2 MB.");
      return;
    }
    try {
      patch({ logoDataUrl: await readFileAsDataUrl(file) });
    } catch {
      setLogoError("Could not read that file.");
    }
  }

  async function exportSvg() {
    if (svg) downloadText(svg, `qr-${type}.svg`, "image/svg+xml");
  }

  async function exportPdf() {
    if (!matrix) return;
    downloadBytes(await qrToPdf(matrix, style, Math.max(10, widthMm)), `qr-${type}.pdf`, "application/pdf");
  }

  async function exportPng(px: number) {
    if (!matrix || !geo) return;
    const h = Math.round(px * (geo.heightMm / geo.widthMm));
    const png = await rasterizeSvg(svg, px, h);
    downloadDataUrl(png, `qr-${type}-${px}px.png`);
  }

  const sizeFile = (n: number) => `${n}px`;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      <aside className="space-y-5 rounded-2xl border border-line bg-white p-5">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">Content</span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setType(t.id)}
                className={`${TAB} ${type === t.id ? "bg-brand text-white" : "bg-paper text-muted hover:text-ink"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {Object.keys(INITIAL_FIELDS)
            .filter((key) => fieldVisible(type, key))
            .map((key) => {
              if (key === "security") {
                return (
                  <label key={key} className={LABEL}>
                    Security
                    <select value={fields.security} onChange={(e) => setField("security", e.target.value)} className={INPUT}>
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">Open (no password)</option>
                    </select>
                  </label>
                );
              }
              if (key === "hidden") {
                return (
                  <label key={key} className="flex items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={fields.hidden === "true"}
                      onChange={(e) => setField("hidden", e.target.checked ? "true" : "false")}
                      className="accent-brand"
                    />
                    Hidden network
                  </label>
                );
              }
              const labels: Record<string, string> = {
                link: "Website or URL",
                text: "Plain text",
                ssid: "Network name (SSID)",
                password: "Password",
                name: "Full name",
                org: "Organisation",
                title: "Job title",
                phone: "Phone",
                email: "Email address",
                url: "Website",
                subject: "Subject",
                body: "Message",
                gs1Domain: "Resolver domain",
                gtin: "GTIN (8, 12, 13 or 14 digits)",
                cpv: "CPV (22, optional)",
                lot: "Batch / lot (10, optional)",
                serial: "Serial (21, optional)",
                expiry: "Expiry YYMMDD (17, optional)",
              };
              const placeholders: Record<string, string> = {
                gs1Domain: "https://id.gs1.org",
                gtin: "09520123456788",
                cpv: "2A",
                lot: "ABC123",
                serial: "12345",
                expiry: "271231",
              };
              const isBody = key === "body" || key === "text";
              return (
                <label key={key} className={LABEL}>
                  {labels[key] ?? key}
                  {isBody ? (
                    <textarea
                      value={fields[key]}
                      onChange={(e) => setField(key, e.target.value)}
                      rows={3}
                      className={`${INPUT} resize-y`}
                    />
                  ) : (
                    <input
                      value={fields[key]}
                      onChange={(e) => setField(key, e.target.value)}
                      placeholder={placeholders[key] ?? labels[key]}
                      className={INPUT}
                    />
                  )}
                </label>
              );
            })}
        </div>

        {type === "gs1" ? (
          <div className="rounded-xl border border-line bg-paper p-3 text-[11px] leading-relaxed text-muted">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink">GS1 Digital Link 1.7.0</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-brand-dark">
                {gs1Result.canonical ? "Canonical" : "Custom domain"}
              </span>
            </div>
            {gs1Result.uri ? (
              <>
                <code className="mt-2 block break-all font-mono text-[11px] text-ink">{gs1Result.uri}</code>
                <p className="mt-1.5 break-all font-mono text-[11px] text-muted">{gs1Result.elementString}</p>
              </>
            ) : (
              <p className="mt-2">
                Enter a valid GTIN to build the link. The GTIN is padded to 14 digits and its check digit is verified.
              </p>
            )}
            {gs1Result.issues.length > 0 ? (
              <ul className="mt-2 space-y-1 text-red-700">
                {gs1Result.issues.map((issue) => (
                  <li key={`${issue.field}-${issue.message}`}>{issue.message}</li>
                ))}
              </ul>
            ) : null}
            <p className="mt-2">
              Path order is /01/GTIN, then /22/CPV, /10/lot and /21/serial; expiry goes in the query string as ?17=YYMMDD.
              Leave the domain empty for the canonical id.gs1.org form, or use your own resolver.
            </p>
          </div>
        ) : null}

        <div>
          <label className={LABEL} htmlFor="qr-ecc">
            Error correction
          </label>
          <select
            id="qr-ecc"
            value={ecc}
            onChange={(e) => setEcc(e.target.value as EccLevel)}
            className={INPUT}
          >
            {(Object.keys(ECC_LABELS) as EccLevel[]).map((id) => (
              <option key={id} value={id}>
                {ECC_LABELS[id]}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-muted">
            {`Scan area: ${bytes} bytes of ${capacity.bytes} max (${capacity.version === 40 ? "v40" : `v${capacity.version}`} at ${ecc}).`}
          </p>
        </div>

        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="col-span-2 text-xs font-semibold uppercase tracking-wide text-muted">Appearance</legend>
          <label className={LABEL}>
            Module shape
            <select
              value={style.moduleShape}
              onChange={(e) => patch({ moduleShape: e.target.value as QrStyle["moduleShape"] })}
              className={INPUT}
            >
              <option value="square">Square</option>
              <option value="rounded">Rounded</option>
              <option value="dots">Dots</option>
            </select>
          </label>
          <label className={LABEL}>
            Dot size ({Math.round(style.dotSize * 100)}%)
            <input
              type="range"
              min={0.4}
              max={1}
              step={0.05}
              value={style.dotSize}
              onChange={(e) => patch({ dotSize: Number(e.target.value) })}
              className="mt-3 w-full accent-brand"
            />
          </label>
          <label className={LABEL}>
            Foreground
            <input
              type="color"
              value={style.fg}
              onChange={(e) => patch({ fg: e.target.value })}
              className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-line bg-white p-1"
            />
          </label>
          <label className={LABEL}>
            Background
            <input
              type="color"
              value={style.bg}
              onChange={(e) => patch({ bg: e.target.value })}
              className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-line bg-white p-1"
            />
          </label>
          <label className={LABEL}>
            Quiet zone (modules)
            <input
              type="number"
              min={0}
              max={12}
              value={style.quietModules}
              onChange={(e) => patch({ quietModules: Math.max(0, Math.min(12, Math.round(Number(e.target.value) || 0))) })}
              className={INPUT}
            />
          </label>
          <label className={LABEL}>
            Size (mm)
            <input
              type="number"
              min={10}
              max={300}
              value={widthMm}
              onChange={(e) => setWidthMm(Math.max(10, Math.min(300, Number(e.target.value) || 40)))}
              className={INPUT}
            />
          </label>
        </fieldset>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={style.transparent} onChange={(e) => patch({ transparent: e.target.checked })} className="accent-brand" />
          Transparent background
        </label>

        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Frame &amp; caption</legend>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={style.frame} onChange={(e) => patch({ frame: e.target.checked })} className="accent-brand" />
            Rounded frame
          </label>
          <label className={LABEL}>
            Caption
            <input value={style.caption} onChange={(e) => patch({ caption: e.target.value })} placeholder="Scan to shop" className={INPUT} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={LABEL}>
              Frame colour
              <input
                type="color"
                value={style.frameColor}
                onChange={(e) => patch({ frameColor: e.target.value })}
                className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-line bg-white p-1"
              />
            </label>
            <label className={LABEL}>
              Caption text
              <input
                type="color"
                value={style.captionColor}
                onChange={(e) => patch({ captionColor: e.target.value })}
                className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-line bg-white p-1"
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Logo</legend>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={(e) => onLogo(e.target.files?.[0])}
            className="block w-full text-xs text-muted file:mr-3 file:rounded-full file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-dark"
          />
          {logoError ? <p className="text-xs text-red-700">{logoError}</p> : null}
          {style.logoDataUrl ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className={LABEL}>
                  Mode
                  <select
                    value={style.logoMode}
                    onChange={(e) => patch({ logoMode: e.target.value as QrStyle["logoMode"] })}
                    className={INPUT}
                  >
                    <option value="centre">Centre badge</option>
                    <option value="blend">Blend over modules</option>
                  </select>
                </label>
                <label className={LABEL}>
                  Size ({style.logoPercent}%)
                  <input
                    type="range"
                    min={10}
                    max={30}
                    value={style.logoPercent}
                    onChange={(e) => patch({ logoPercent: Number(e.target.value) })}
                    className="mt-3 w-full accent-brand"
                  />
                </label>
              </div>
              <button type="button" onClick={() => patch({ logoDataUrl: null })} className={BTN}>
                Remove logo
              </button>
            </>
          ) : null}
        </fieldset>
      </aside>

      <section className="space-y-4">
        <div className="rounded-2xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Preview</h2>
              <p className="mt-0.5 text-xs text-muted">
                {matrix
                  ? `Version ${matrix.version} · ${matrix.size} × ${matrix.size} modules · mask ${matrix.mask}`
                  : "Waiting for content"}
              </p>
            </div>
            {matrix && geo ? (
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] text-brand-dark">
                {geo.widthMm.toFixed(1)} × {geo.heightMm.toFixed(1)} mm
              </span>
            ) : null}
          </div>

          {!encoded.ok ? (
            <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {encoded.error}
            </div>
          ) : null}
          {belowMin ? (
            <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              This QR code needs at least {minWidth.toFixed(1)} mm to keep 0.5 mm modules. Raise the size for reliable scanning.
            </div>
          ) : null}

          <div className="mt-4 grid min-h-[260px] place-items-center overflow-auto rounded-xl border border-line bg-[linear-gradient(45deg,#f4f2fa_25%,transparent_25%),linear-gradient(-45deg,#f4f2fa_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f4f2fa_75%),linear-gradient(-45deg,transparent_75%,#f4f2fa_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0px] p-6">
            {matrix ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={svgDataUrl(svg)}
                alt="QR code preview"
                style={{ width: `${Math.min(420, Math.max(160, widthMm * 4))}px`, height: "auto", maxWidth: "100%" }}
              />
            ) : (
              <p className="text-sm text-muted">Enter content to generate a QR code.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Export</h2>
          <p className="mt-0.5 text-xs text-muted">Vector SVG and PDF at your chosen size, or PNG at any pixel width.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={!matrix} onClick={exportSvg} className={BTN_PRIMARY}>
              Download SVG
            </button>
            <button type="button" disabled={!matrix} onClick={exportPdf} className={BTN}>
              PDF ({widthMm} mm)
            </button>
            {[512, 1024, 2048].map((px) => (
              <button key={px} type="button" disabled={!matrix} onClick={() => exportPng(px)} className={BTN}>
                PNG {sizeFile(px)}
              </button>
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="rounded-xl border border-line bg-paper px-3 py-2">
              <dt className="text-muted">Version</dt>
              <dd className="mt-0.5 font-semibold text-ink">{matrix ? matrix.version : "—"}</dd>
            </div>
            <div className="rounded-xl border border-line bg-paper px-3 py-2">
              <dt className="text-muted">Modules</dt>
              <dd className="mt-0.5 font-semibold text-ink">{matrix ? `${matrix.size} × ${matrix.size}` : "—"}</dd>
            </div>
            <div className="rounded-xl border border-line bg-paper px-3 py-2">
              <dt className="text-muted">Module size</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                {geo ? `${(geo.moduleMm * 1000).toFixed(0)} µm` : "—"}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-paper px-3 py-2">
              <dt className="text-muted">Payload</dt>
              <dd className="mt-0.5 font-semibold text-ink">{`${bytes} bytes`}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            Min reliability guide: 0.5 mm per module with 4 quiet-zone modules. Keep contrast high and avoid light
            foregrounds on white.
          </p>
          {type === "gs1" ? (
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              GS1 Ambition 2027 expects retail POS to read GTINs from 2D barcodes by the end of 2027. Keep a linear
              barcode for checkout during the transition and place the 2D code within 50 mm of the linear barcode centre.
              Avoid folds, seams, cut lines, edges and reflective glare, and keep the quiet zone clear.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
