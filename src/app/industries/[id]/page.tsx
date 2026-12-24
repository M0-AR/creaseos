import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { INDUSTRIES, INDUSTRY_UI, getIndustry } from "@/lib/content/industries";
import { getBoard, getStructure } from "@/lib/engine";

interface Props {
  params: Promise<{ id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return INDUSTRIES.map((guide) => ({ id: guide.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const guide = getIndustry(id);
  if (!guide) return { title: INDUSTRY_UI.heading };
  return { title: guide.title, description: guide.summary };
}

const SECTIONS = [
  { id: "packs", label: INDUSTRY_UI.packs },
  { id: "structures", label: INDUSTRY_UI.structures },
  { id: "measure", label: INDUSTRY_UI.measure },
  { id: "boards", label: INDUSTRY_UI.boards },
  { id: "print", label: INDUSTRY_UI.print },
  { id: "rules", label: INDUSTRY_UI.rules },
] as const;

function SectionHeading({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="scroll-mt-24 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
      {children}
    </h2>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-sm leading-relaxed text-ink">
          <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function IndustryPage({ params }: Props) {
  const { id } = await params;
  const guide = getIndustry(id);
  if (!guide) notFound();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <nav className="text-xs text-muted">
        <Link href="/industries/" className="transition hover:text-brand">
          {INDUSTRY_UI.allIndustries}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">{guide.name}</span>
      </nav>

      <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{guide.title}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{guide.summary}</p>

      <nav
        aria-label={INDUSTRY_UI.onThisPage}
        className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-line bg-white p-3"
      >
        {SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark"
          >
            {section.label}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-12">
        <section>
          <SectionHeading id="packs">{INDUSTRY_UI.packs}</SectionHeading>
          <Bullets items={guide.packs} />
        </section>

        <section>
          <SectionHeading id="structures">{INDUSTRY_UI.structures}</SectionHeading>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {guide.structures.map((pick) => {
              const structure = getStructure(pick.id);
              if (!structure) return null;
              return (
                <Link
                  key={pick.id}
                  href={`/dielines/${pick.id}/`}
                  className="flex flex-col rounded-2xl border border-line bg-white p-4 transition hover:border-brand"
                >
                  <span className="text-sm font-semibold text-ink">{structure.name}</span>
                  <span data-no-i18n="true" className="mt-1 self-start text-[11px] font-medium text-muted" dir="ltr">
                    {structure.code}
                  </span>
                  <span className="mt-2 text-xs leading-relaxed text-muted">{pick.use}</span>
                </Link>
              );
            })}
          </div>
        </section>

        <section>
          <SectionHeading id="measure">{INDUSTRY_UI.measure}</SectionHeading>
          <ol className="mt-4 space-y-2.5">
            {guide.measure.map((step, i) => (
              <li key={step} className="flex gap-3 text-sm leading-relaxed text-ink">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-soft text-[11px] font-semibold text-brand-dark">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <SectionHeading id="boards">{INDUSTRY_UI.boards}</SectionHeading>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {guide.boards.map((pick) => {
              const board = getBoard(pick.id);
              return (
                <div key={pick.id} className="rounded-2xl border border-line bg-white p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">{board.name}</span>
                    <span className="shrink-0 text-[11px] text-muted">{`${board.caliper} mm`}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{pick.use}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <SectionHeading id="print">{INDUSTRY_UI.print}</SectionHeading>
          <Bullets items={guide.print} />
        </section>

        <section>
          <SectionHeading id="rules">{INDUSTRY_UI.rules}</SectionHeading>
          <ul className="mt-5 space-y-3">
            {guide.rules.map((rule) => (
              <li key={rule.text} className="rounded-2xl border border-line bg-white p-4">
                <p className="text-sm leading-relaxed text-ink">{rule.text}</p>
                <p className="mt-2 flex flex-wrap gap-x-1.5 text-[11px] text-muted">
                  <span className="font-semibold text-brand-dark">{INDUSTRY_UI.source}</span>
                  <span>{rule.source}</span>
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">{INDUSTRY_UI.disclaimer}</p>
        </section>
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
        <div className="flex flex-wrap gap-2">
          <span className="w-full text-sm font-semibold">{INDUSTRY_UI.others}</span>
          {INDUSTRIES.filter((other) => other.id !== guide.id).map((other) => (
            <Link
              key={other.id}
              href={`/industries/${other.id}/`}
              className="rounded-full border border-white/25 px-3 py-1 text-xs text-white transition hover:border-white/60"
            >
              {other.name}
            </Link>
          ))}
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link
            href="/tools/dieline-generator/"
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft"
          >
            {INDUSTRY_UI.generatorCta}
          </Link>
          <Link
            href="/glossary/"
            className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/60"
          >
            {INDUSTRY_UI.glossaryCta}
          </Link>
        </div>
      </div>
    </main>
  );
}
