import type { Metadata } from "next";
import Link from "next/link";
import { INDUSTRIES, INDUSTRY_UI } from "@/lib/content/industries";
import { getStructure } from "@/lib/engine";

export const metadata: Metadata = {
  title: INDUSTRY_UI.heading,
  description: INDUSTRY_UI.intro,
};

export default function IndustriesPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{INDUSTRY_UI.kicker}</p>
      <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        {INDUSTRY_UI.heading}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{INDUSTRY_UI.intro}</p>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {INDUSTRIES.map((guide) => (
          <Link
            key={guide.id}
            href={`/industries/${guide.id}/`}
            className="group flex flex-col rounded-2xl border border-line bg-white p-5 transition hover:border-brand"
          >
            <h2 className="text-lg font-semibold tracking-tight text-ink">{guide.name}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{guide.summary}</p>
            <ul className="mt-4 flex flex-wrap gap-1.5">
              {guide.structures.slice(0, 3).map((pick) => (
                <li
                  key={pick.id}
                  className="rounded-full bg-paper px-2.5 py-1 text-[11px] font-medium text-brand-dark"
                >
                  {getStructure(pick.id)?.name}
                </li>
              ))}
            </ul>
            <span className="mt-auto inline-flex items-center gap-1 pt-5 text-xs font-semibold text-ink group-hover:text-brand-dark">
              {INDUSTRY_UI.readGuide}
              <span aria-hidden="true">→</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
        <p className="text-sm text-white/80">{INDUSTRY_UI.disclaimer}</p>
        <Link
          href="/glossary/"
          className="shrink-0 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft"
        >
          {INDUSTRY_UI.glossaryCta}
        </Link>
      </div>
    </main>
  );
}
