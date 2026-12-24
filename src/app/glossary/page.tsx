import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { GLOSSARY, GLOSSARY_UI, glossaryPageLabel, termLetter, type GlossaryTerm } from "@/lib/content/glossary";
import { getStructure } from "@/lib/engine";

export const metadata: Metadata = {
  title: GLOSSARY_UI.heading,
  description: GLOSSARY_UI.intro,
};

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const TERM_BY_ID = new Map(GLOSSARY.map((t) => [t.id, t]));

function groupByLetter(terms: GlossaryTerm[]): [string, GlossaryTerm[]][] {
  const groups = new Map<string, GlossaryTerm[]>();
  for (const term of terms) {
    const letter = termLetter(term.term);
    groups.set(letter, [...(groups.get(letter) ?? []), term]);
  }
  return [...groups.entries()];
}

const chip =
  "rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-brand hover:text-brand-dark";

function LinkRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-semibold text-muted">{label}</span>
      {children}
    </div>
  );
}

export default function GlossaryPage() {
  const groups = groupByLetter(GLOSSARY);
  const used = new Set(groups.map(([letter]) => letter));

  return (
    <main id="top" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{GLOSSARY_UI.kicker}</p>
      <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        {GLOSSARY_UI.heading}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{GLOSSARY_UI.intro}</p>

      <nav
        aria-label={GLOSSARY_UI.letters}
        className="mt-8 flex flex-wrap gap-1.5 rounded-2xl border border-line bg-white p-3"
        dir="ltr"
        data-no-i18n="true"
      >
        {ALPHABET.map((letter) =>
          used.has(letter) ? (
            <a
              key={letter}
              href={`#letter-${letter.toLowerCase()}`}
              className="grid h-8 w-8 place-items-center rounded-full border border-line bg-paper text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark"
            >
              {letter}
            </a>
          ) : (
            <span
              key={letter}
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-full text-xs text-line"
            >
              {letter}
            </span>
          ),
        )}
      </nav>

      <div className="mt-10 space-y-10">
        {groups.map(([letter, terms]) => (
          <section key={letter} id={`letter-${letter.toLowerCase()}`} className="scroll-mt-24">
            <div className="flex items-center justify-between gap-3 border-b border-line pb-2">
              <h2 data-no-i18n="true" className="text-2xl font-semibold tracking-tight text-brand">
                {letter}
              </h2>
              <a href="#top" className="text-[11px] font-medium text-muted transition hover:text-brand">
                {GLOSSARY_UI.backToTop}
              </a>
            </div>
            <dl className="mt-4 grid gap-4 md:grid-cols-2">
              {terms.map((term) => (
                <div
                  key={term.id}
                  id={term.id}
                  className="scroll-mt-24 rounded-2xl border border-line bg-white p-5"
                >
                  <dt className="text-base font-semibold tracking-tight text-ink">
                    <a href={`#${term.id}`} className="hover:text-brand-dark">
                      {term.term}
                    </a>
                  </dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-muted">{term.definition}</dd>
                  {(term.structures || term.related || term.pages) && (
                    <dd className="mt-3 space-y-1.5">
                      {term.structures && (
                        <LinkRow label={GLOSSARY_UI.structures}>
                          {term.structures.map((id) => (
                            <Link key={id} href={`/dielines/${id}/`} className={chip}>
                              {getStructure(id)?.name}
                            </Link>
                          ))}
                        </LinkRow>
                      )}
                      {term.pages && (
                        <LinkRow label={GLOSSARY_UI.pages}>
                          {term.pages.map((href) => (
                            <Link key={href} href={href} className={chip}>
                              {glossaryPageLabel(href)}
                            </Link>
                          ))}
                        </LinkRow>
                      )}
                      {term.related && (
                        <LinkRow label={GLOSSARY_UI.related}>
                          {term.related.map((id) => (
                            <a key={id} href={`#${id}`} className={chip}>
                              {TERM_BY_ID.get(id)?.term}
                            </a>
                          ))}
                        </LinkRow>
                      )}
                    </dd>
                  )}
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
        <p className="text-sm text-white/80">{GLOSSARY_UI.intro}</p>
        <Link
          href="/industries/"
          className="shrink-0 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft"
        >
          {GLOSSARY_UI.industriesCta}
        </Link>
      </div>
    </main>
  );
}
