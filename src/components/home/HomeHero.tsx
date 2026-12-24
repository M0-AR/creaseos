"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import DielineSvg from "@/components/DielineSvg";
import Scene3D from "@/components/Scene3D";
import { dressDieline, pickBrand } from "@/lib/art";
import { frontPanelOf } from "@/lib/client/front";
import { CAMERA_ANGLES, getScene } from "@/lib/client/scenes";
import { defaultDieline, getStructure, type StructureDef } from "@/lib/engine";
import { PACK_IMAGES, packImageUrl } from "@/lib/packs";

/** The packs on the hero shelf and in the live frame, in order. */
const SHELF = [
  "reverse-tuck-end",
  "mailer-box",
  "can-sleeve",
  "gable-top-carton",
  "pizza-box",
  "hexagon-carton",
  "stand-up-pouch",
  "paper-cup",
];

type Tab = "flat" | "fold" | "photo" | "spin";
const TABS: { id: Tab; label: string }[] = [
  { id: "flat", label: "Flat" },
  { id: "fold", label: "Fold" },
  { id: "photo", label: "Photo" },
  { id: "spin", label: "Spin" },
];
const SCENE = getScene("porcelain-sweep");
const CAM = CAMERA_ANGLES[SCENE.camera];

export default function HomeHero({ structureCount, presetCount }: { structureCount: number; presetCount: number }) {
  const shelf = useMemo(() => SHELF.map((id) => getStructure(id)).filter((s): s is StructureDef => !!s), []);
  const [index, setIndex] = useState(0);
  const [tab, setTab] = useState<Tab>("fold");
  const frameRef = useRef<HTMLDivElement>(null);

  // Start on the photo for people who prefer less motion.
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setTab("photo"); // eslint-disable-line react-hooks/set-state-in-effect -- one-time read after hydration
  }, []);

  const structure = shelf[index];
  const dieline = useMemo(() => defaultDieline(structure), [structure]);
  const artwork = useMemo(() => dressDieline(dieline, pickBrand(structure)), [dieline, structure]);
  const front = useMemo(() => frontPanelOf(dieline), [dieline]);
  const step = (delta: number) => setIndex((i) => (i + delta + shelf.length) % shelf.length);

  return (
    <section className="relative overflow-hidden border-b border-line bg-[radial-gradient(80%_70%_at_85%_0%,#e9e1ff_0%,transparent_60%),radial-gradient(60%_60%_at_0%_100%,#fff1e2_0%,transparent_55%),#fbfaff]">
      {/* faint dieline-paper grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(#e6e0f7_1px,transparent_1px),linear-gradient(90deg,#e6e0f7_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-8 pt-12 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:pt-16">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/80 px-3 py-1 text-xs font-medium text-brand-dark backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
            Free · runs on your computer · English and Arabic
          </span>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Every pack, from flat sheet
            <span className="block bg-gradient-to-r from-brand via-[#c026d3] to-[#f97316] bg-clip-text text-transparent">
              to the shelf.
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">
            {`Pick one of ${structureCount} packaging structures, size it to the millimetre, dress every panel and watch it fold in 3D. Export die-ready SVG, DXF and PDF. No account, nothing uploaded.`}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/studio"
              className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(91,33,182,0.8)] transition hover:bg-brand-dark"
            >
              Open the Studio
            </Link>
            <Link
              href="/dielines"
              className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
            >
              Browse structures
            </Link>
          </div>
          <dl className="mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-line pt-5">
            {(
              [
                [String(structureCount), "structures"],
                [String(presetCount), "size presets"],
                ["24", "photo scenes"],
              ] as const
            ).map(([value, label]) => (
              <div key={label}>
                <dt className="text-2xl font-semibold tracking-tight text-ink">{value}</dt>
                <dd className="text-xs text-muted">{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div ref={frameRef} className="rounded-[28px] border border-white/70 bg-white/70 p-3 shadow-[0_40px_80px_-48px_rgba(76,29,149,0.6)] backdrop-blur">
          <div className="relative h-[340px] overflow-hidden rounded-[20px] border border-line bg-[radial-gradient(110%_90%_at_50%_10%,#ffffff_0%,#f4f0ff_62%,#ebe5ff_100%)] sm:h-[400px]">
            {tab === "flat" ? (
              <div className="grid h-full place-items-center p-6">
                <DielineSvg dieline={dieline} className="h-full w-full" />
              </div>
            ) : tab === "photo" ? (
              <div className="grid h-full place-items-center p-6">
                {PACK_IMAGES[structure.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP
                  <img
                    src={packImageUrl(structure.id)}
                    alt={`${structure.name} with sample artwork`}
                    className="max-h-full w-auto max-w-full object-contain drop-shadow-[0_26px_30px_rgba(43,20,92,0.22)]"
                  />
                ) : (
                  <DielineSvg dieline={dieline} className="h-full w-full" />
                )}
              </div>
            ) : (
              <Scene3D
                key={`${structure.id}-${tab}`}
                dieline={dieline}
                scene={SCENE.id}
                motion={tab === "fold" ? "fold-reveal" : "turntable"}
                artwork={artwork}
                front={front}
                material="auto"
                exposure={SCENE.lighting.exposure}
                shadow={SCENE.floor.shadow}
                rotationY={CAM.azimuth}
                tiltX={CAM.elevation}
                zoom={CAM.zoom}
                className="h-full w-full"
              />
            )}
            <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-ink shadow-sm">
              {structure.code}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous pack"
                className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-ink transition hover:border-brand hover:text-brand rtl:rotate-180"
              >
                ‹
              </button>
              <p className="min-w-0 text-sm font-medium text-ink" aria-live="polite">
                {structure.name} <span dir="ltr" className="inline-block tabular-nums text-muted">{`${index + 1} / ${shelf.length}`}</span>
              </p>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next pack"
                className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-ink transition hover:border-brand hover:text-brand rtl:rotate-180"
              >
                ›
              </button>
            </div>
            <div className="flex rounded-full border border-line bg-white p-0.5" role="group" aria-label="View">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  aria-pressed={tab === t.id}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${tab === t.id ? "bg-brand text-white" : "text-muted hover:text-ink"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* The shelf: every pack in the frame, rendered with its sample brand. */}
      <div className="relative mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6">
        <ul className="flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:thin] lg:grid lg:grid-cols-8 lg:overflow-visible">
          {shelf.map((s, i) => (
            <li key={s.id} className="w-36 shrink-0 snap-start lg:w-auto">
              <button
                type="button"
                onClick={() => {
                  setIndex(i);
                  if (tab === "flat") setTab("fold");
                  frameRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
                }}
                aria-pressed={index === i}
                className={`group flex w-full flex-col items-center rounded-2xl border px-2 pb-2 pt-3 text-center transition ${
                  index === i ? "border-brand/50 bg-white shadow-[0_14px_30px_-20px_rgba(76,29,149,0.6)]" : "border-transparent hover:border-line hover:bg-white/70"
                }`}
              >
                <span className="grid h-28 w-full place-items-end justify-center border-b-2 border-[#e2d9c8] pb-1">
                  {PACK_IMAGES[s.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP
                    <img
                      src={packImageUrl(s.id, "sm")}
                      alt=""
                      className="max-h-24 w-auto max-w-full object-contain drop-shadow-[0_10px_10px_rgba(43,20,92,0.2)] transition group-hover:-translate-y-1"
                    />
                  ) : null}
                </span>
                <span className="mt-2 font-mono text-[10px] text-muted">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-xs font-medium leading-tight text-ink">{s.name}</span>
                <span className="mt-0.5 text-[10px] leading-tight text-muted">{s.code}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
