"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import DielineSvg from "@/components/DielineSvg";
import { defaultDieline } from "@/lib/engine";
import { translateToArabic } from "@/lib/i18n/ar";
import { normalizeSearch, structureSearchText } from "@/lib/i18n/search";
import { PACK_IMAGES, packImageUrl } from "@/lib/packs";
import {
  FAMILY_LABELS,
  MOCKUP_FAMILIES,
  MOCKUP_ITEMS,
  isMockupFamilyId,
  mockupToolHref,
  studioHref,
  type MockupFamilyId,
} from "@/lib/content/mockupFamilies";

const SEARCH_INDEX = new Map<string, string>(
  MOCKUP_ITEMS.map(({ structure, family }) => [
    structure.id,
    `${structureSearchText(structure)} ${normalizeSearch(`${FAMILY_LABELS[family]} ${translateToArabic(FAMILY_LABELS[family]) ?? ""}`)}`,
  ]),
);

const COUNTS = new Map<MockupFamilyId, number>(
  MOCKUP_FAMILIES.map((f) => [f.id, MOCKUP_ITEMS.filter((i) => i.family === f.id).length]),
);

function chipClass(active: boolean): string {
  return `shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
    active ? "border-brand bg-brand text-white" : "border-line bg-white text-muted hover:border-brand/40 hover:text-ink"
  }`;
}

export default function MockupLibrary() {
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<MockupFamilyId | "all">("all");

  // ?family=<id> opens the page on one family.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("family");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the URL after hydration
    if (isMockupFamilyId(param)) setFamily(param);
  }, []);

  function chooseFamily(next: MockupFamilyId | "all") {
    setFamily(next);
    const params = new URLSearchParams(window.location.search);
    if (next === "all") params.delete("family");
    else params.set("family", next);
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }

  const groups = useMemo(() => {
    const q = normalizeSearch(query.trim());
    return MOCKUP_FAMILIES.filter((f) => family === "all" || f.id === family)
      .map((f) => ({
        ...f,
        items: MOCKUP_ITEMS.filter(
          (i) => i.family === f.id && (!q || (SEARCH_INDEX.get(i.structure.id) ?? "").includes(q)),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [query, family]);

  const shown = groups.reduce((n, g) => n + g.items.length, 0);
  const filtered = query.trim() !== "" || family !== "all";

  function clearFilters() {
    setQuery("");
    chooseFamily("all");
  }

  return (
    <div className="mt-10">
      <div className="rounded-2xl border border-line bg-white p-4">
        <label htmlFor="mockup-search" className="sr-only">
          Search mockups
        </label>
        <div className="relative">
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          >
            <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="m12.8 12.8 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input
            id="mockup-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search mockups — try “pouch”, “jar” or “mailer”"
            className="w-full rounded-xl border border-line bg-paper py-2.5 pe-20 ps-9 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 text-[11px] font-medium text-muted transition hover:bg-brand-soft hover:text-ink"
            >
              Clear
            </button>
          ) : null}
        </div>

        <div
          className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0"
          role="group"
          aria-label="Filter by family"
        >
          <button type="button" onClick={() => chooseFamily("all")} aria-pressed={family === "all"} className={chipClass(family === "all")}>
            All <span className="tabular-nums opacity-70">{MOCKUP_ITEMS.length}</span>
          </button>
          {MOCKUP_FAMILIES.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => chooseFamily(f.id)}
              aria-pressed={family === f.id}
              className={chipClass(family === f.id)}
            >
              {f.label} <span className="tabular-nums opacity-70">{COUNTS.get(f.id)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="text-xs text-muted" role="status" aria-live="polite">
          {`Showing ${shown} ${shown === 1 ? "structure" : "structures"}${
            family !== "all" ? ` in ${FAMILY_LABELS[family]}` : ""
          }${query.trim() ? ` matching “${query.trim()}”` : ""}`}
        </p>
        {filtered ? (
          <button type="button" onClick={clearFilters} className="text-xs font-medium text-brand transition hover:text-brand-dark">
            Reset filters
          </button>
        ) : null}
      </div>

      {groups.length > 0 ? (
        groups.map((g) => (
          <section key={g.id} className="mt-8" aria-labelledby={`family-${g.id}`}>
            <div className="flex items-baseline gap-2 border-b border-line pb-2">
              <h2 id={`family-${g.id}`} className="text-lg font-semibold tracking-tight text-ink">
                {g.label}
              </h2>
              <span className="text-xs tabular-nums text-muted">{g.items.length}</span>
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {g.items.map(({ structure }) => {
                const image = PACK_IMAGES[structure.id];
                return (
                  <li key={structure.id} className="flex flex-col rounded-2xl border border-line bg-white p-3">
                    <div className="grid h-36 place-items-center overflow-hidden rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f6f3ff_70%,#efe9ff_100%)] p-3 sm:h-44">
                      {image ? (
                        // eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP
                        <img
                          src={packImageUrl(structure.id, "sm")}
                          alt=""
                          loading="lazy"
                          width={Math.round((image.w * 240) / image.h)}
                          height={240}
                          className="max-h-full w-auto max-w-full object-contain drop-shadow-[0_12px_14px_rgba(43,20,92,0.18)]"
                        />
                      ) : (
                        <DielineSvg dieline={defaultDieline(structure)} className="h-full w-full" />
                      )}
                    </div>
                    <h3 className="mt-3 text-sm font-semibold leading-snug tracking-tight text-ink">{structure.name}</h3>
                    <p className="mt-0.5 text-[11px] font-medium text-muted">{FAMILY_LABELS[g.id]}</p>
                    <div className="mt-auto flex flex-col gap-1.5 pt-3">
                      <Link
                        href={mockupToolHref(structure.id)}
                        className="rounded-full bg-brand px-3 py-1.5 text-center text-xs font-semibold text-white transition hover:bg-brand-dark"
                      >
                        Open in mockup tool
                      </Link>
                      <Link
                        href={studioHref(structure.id)}
                        className="rounded-full border border-line px-3 py-1.5 text-center text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark"
                      >
                        Design in Studio
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-10 text-center">
          <p className="font-medium text-ink">No mockups match that search.</p>
          <p className="mt-1 text-sm text-muted">Try a shorter word or show every family.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark"
          >
            Show all
          </button>
        </div>
      )}
    </div>
  );
}
