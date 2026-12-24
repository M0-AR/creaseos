import type { Metadata } from "next";
import Link from "next/link";
import MockupLibrary from "@/components/MockupLibrary";
import { withBasePath } from "@/lib/client/navigation";
import { MOCKUP_FAMILIES, MOCKUP_ITEMS, MOCKUP_SCENES, mockupToolHref } from "@/lib/content/mockupFamilies";

export const metadata: Metadata = {
  title: "Mockups",
  description:
    "Product photos of every pack in the library, grouped by family. Open any of them in the mockup tool or design it in the Studio.",
};

const STATS = [
  { value: MOCKUP_ITEMS.length, label: "packs" },
  { value: MOCKUP_FAMILIES.length, label: "families" },
  { value: MOCKUP_SCENES.length, label: "styled scenes" },
];

export default function MockupsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Mockups</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Product mockups</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            See each pack as a finished product, then put your own artwork on it.
          </p>
        </div>
        <dl className="flex gap-3">
          {STATS.map((s) => (
            <div key={s.label} className="flex min-w-20 flex-col-reverse rounded-2xl border border-line bg-white px-4 py-3">
              <dt className="text-xs text-muted">{s.label}</dt>
              <dd className="text-2xl font-semibold tabular-nums tracking-tight text-ink">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="mt-10" aria-labelledby="scenes-title">
        <h2 id="scenes-title" className="text-xl font-semibold tracking-tight text-ink">
          Styled scenes
        </h2>
        <p className="mt-1 text-sm text-muted">Lit settings from the mockup tool. Open one to stage your own pack.</p>
        <ul className="-mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:pb-0">
          {MOCKUP_SCENES.map((shot) => (
            <li key={shot.file} className="w-52 shrink-0 snap-start lg:w-auto">
              <Link
                href={mockupToolHref(shot.structure, shot.scene)}
                className="group block overflow-hidden rounded-2xl border border-line bg-[#15101f] transition hover:border-brand/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP */}
                <img
                  src={withBasePath(`/packs/scenes/${shot.file}.webp`)}
                  alt=""
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
                <span className="block px-3 py-2 text-sm font-medium text-white">{shot.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <MockupLibrary />
    </main>
  );
}
