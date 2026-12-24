import type { Metadata } from "next";
import Link from "next/link";
import { STANDARDS, STANDARDS_UI, rowStructures, sourceKindLabel } from "@/lib/content/standards";
import type { StandardRow } from "@/lib/content/standards";
import { getStructure } from "@/lib/engine";
import type { StructureDef } from "@/lib/engine";

export const metadata: Metadata = {
  title: STANDARDS_UI.heading,
  description: STANDARDS_UI.intro,
};

function StructureChip({ structure }: { structure: StructureDef }) {
  return (
    <Link
      href={`/dielines/${structure.id}/`}
      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-brand hover:text-brand-dark"
    >
      <span>{structure.name}</span>
      <span data-no-i18n="true" dir="ltr" className="text-muted">
        {structure.code}
      </span>
    </Link>
  );
}

function Row({ row }: { row: StandardRow }) {
  const linked = rowStructures(row);
  const showLinks = Boolean(row.match || row.ids);
  return (
    <li className="grid gap-2 border-b border-line/70 py-3 last:border-0 sm:grid-cols-[9rem_1fr]">
      <span
        {...(row.word ? {} : { "data-no-i18n": "true", dir: "ltr" })}
        className="self-start text-sm font-semibold text-brand-dark [overflow-wrap:anywhere] rtl:text-right"
      >
        {row.code}
      </span>
      <div className="min-w-0">
        <p className="text-sm leading-relaxed text-ink">{row.text}</p>
        {row.ref ? (
          <p data-no-i18n="true" dir="ltr" className="mt-1 text-[11px] font-medium text-muted rtl:text-right">
            {row.ref}
          </p>
        ) : null}
        {showLinks ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {linked.length ? (
              linked.map((s) => <StructureChip key={s.id} structure={s} />)
            ) : (
              <span className="text-[11px] text-muted">{STANDARDS_UI.noneYet}</span>
            )}
          </div>
        ) : null}
      </div>
    </li>
  );
}

export default function StandardsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{STANDARDS_UI.kicker}</p>
      <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{STANDARDS_UI.heading}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{STANDARDS_UI.intro}</p>
      <p className="mt-2 text-xs text-muted">{STANDARDS_UI.checked}</p>

      <nav aria-label={STANDARDS_UI.onThisPage} className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-line bg-white p-3">
        {STANDARDS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark"
          >
            {section.title}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-14">
        {STANDARDS.map((section) => {
          const starts = section.ids.map((id) => getStructure(id)).filter((s): s is StructureDef => Boolean(s));
          return (
            <section key={section.id} id={section.id} className="scroll-mt-24">
              <h2 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{section.title}</h2>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{section.summary}</p>

              {section.tables.length ? (
                <div className={`mt-5 grid gap-4 ${section.tables.length > 1 ? "lg:grid-cols-2" : ""}`}>
                  {section.tables.map((table) => (
                    <div key={table.title} className="rounded-2xl border border-line bg-white px-5 py-3">
                      <h3 className="pt-1 text-xs font-semibold uppercase tracking-wide text-muted">{table.title}</h3>
                      <ul className="mt-1">
                        {table.rows.map((row) => (
                          <Row key={row.code} row={row} />
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : null}

              <ul className="mt-5 grid gap-3 md:grid-cols-2">
                {section.facts.map((fact) => (
                  <li key={fact.text} className="rounded-2xl border border-line bg-white p-4">
                    <p className="text-sm leading-relaxed text-ink">{fact.text}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted">
                      <span className="font-semibold text-brand-dark">{STANDARDS_UI.source}</span>
                      <span>{fact.source}</span>
                      {fact.kind ? (
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            fact.kind === "unverified" ? "bg-amber-50 text-amber-800" : "bg-brand-soft text-brand-dark"
                          }`}
                        >
                          {sourceKindLabel(fact.kind)}
                        </span>
                      ) : null}
                    </p>
                  </li>
                ))}
              </ul>

              {starts.length ? (
                <div className="mt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{STANDARDS_UI.startFrom}</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {starts.map((s) => (
                      <StructureChip key={s.id} structure={s} />
                    ))}
                  </div>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
        <p className="text-sm text-white/80">{STANDARDS_UI.disclaimer}</p>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link
            href="/tools/dieline-generator/"
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft"
          >
            {STANDARDS_UI.generatorCta}
          </Link>
          <Link
            href="/glossary/"
            className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/60"
          >
            {STANDARDS_UI.glossaryCta}
          </Link>
        </div>
      </div>
    </main>
  );
}
