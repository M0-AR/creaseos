"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import StructureCard from "@/components/StructureCard";
import { CATEGORY_LABELS, STRUCTURES, type CategoryId, type StructureDef } from "@/lib/engine";
import { normalizeSearch, structureSearchText } from "@/lib/i18n/search";
import { USE_CASES } from "@/lib/content/usecases";
import {
  EMPTY_FILTER,
  FEATURE_OPTIONS,
  INDUSTRY_OPTIONS,
  MATERIAL_OPTIONS,
  SIZE_OPTIONS,
  SORT_OPTIONS,
  STANDARD_OPTIONS,
  facetCounts,
  facetsFor,
  isFilterEmpty,
  matchesFilter,
  sortStructures,
  type FacetFilter,
  type FacetOption,
  type FeatureId,
  type SortId,
} from "@/lib/engine/facets";

const BY_ID = new Map(STRUCTURES.map((s) => [s.id, s]));

const ORDER: CategoryId[] = [
  "tuck",
  "sleeve",
  "mailer",
  "shipping",
  "tray",
  "display",
  "food",
  "bag",
  "card",
  "rigid",
  "carrier",
  "merchandise",
  "folder",
  "container",
];

const SEARCH_INDEX = new Map<string, string>(STRUCTURES.map((s) => [s.id, structureSearchText(s)]));

function sortByFamily(list: StructureDef[]): StructureDef[] {
  const rank = new Map(STRUCTURES.map((s, i) => [s.id, i]));
  return [...list].sort((a, b) => {
    const byFamily = ORDER.indexOf(a.category) - ORDER.indexOf(b.category);
    if (byFamily !== 0) return byFamily;
    return (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0);
  });
}

const SELECT_CLASS =
  "mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";

function FacetSelect({
  id,
  label,
  anyLabel,
  options,
  counts,
  value,
  onChange,
}: {
  id: string;
  label: string;
  anyLabel: string;
  options: FacetOption[];
  counts?: Record<string, number>;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-[11px] font-medium uppercase tracking-wide text-muted">
        {label}
      </label>
      <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={SELECT_CLASS}>
        {counts ? <option value="">{anyLabel}</option> : null}
        {options.map((o) => {
          const n = counts?.[o.id] ?? 0;
          return (
            <option key={o.id} value={o.id} disabled={counts ? n === 0 && value !== o.id : false}>
              {counts ? `${o.label} · ${n}` : o.label}
            </option>
          );
        })}
      </select>
    </div>
  );
}

export default function DielineLibrary() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [facetFilter, setFacetFilter] = useState<FacetFilter>(EMPTY_FILTER);
  const [sort, setSort] = useState<SortId>("catalogue");
  const [moreOpen, setMoreOpen] = useState(false);

  const families = useMemo(
    () =>
      ORDER.map((id) => ({
        id,
        label: CATEGORY_LABELS[id],
        count: STRUCTURES.filter((s) => s.category === id).length,
      })).filter((f) => f.count > 0),
    [],
  );

  // Search and family first; the facet counts are taken over this set.
  const base = useMemo(() => {
    const q = normalizeSearch(query.trim());
    return STRUCTURES.filter((s) => {
      if (category !== "all" && s.category !== category) return false;
      if (!q) return true;
      return (SEARCH_INDEX.get(s.id) ?? "").includes(q);
    });
  }, [query, category]);

  const counts = useMemo(() => facetCounts(base, facetFilter), [base, facetFilter]);

  const results = useMemo(
    () => sortStructures(sortByFamily(base.filter((s) => matchesFilter(facetsFor(s), facetFilter))), sort),
    [base, facetFilter, sort],
  );

  const facetsActive = !isFilterEmpty(facetFilter);
  const activeFacetCount =
    [facetFilter.standard, facetFilter.material, facetFilter.size, facetFilter.industry].filter(Boolean).length +
    facetFilter.features.length;
  const filtered = query.trim() !== "" || category !== "all" || facetsActive;

  function setFacet<K extends keyof FacetFilter>(key: K, value: FacetFilter[K]) {
    setFacetFilter((f) => ({ ...f, [key]: value }));
  }

  function toggleFeature(id: FeatureId) {
    setFacetFilter((f) => ({
      ...f,
      features: f.features.includes(id) ? f.features.filter((x) => x !== id) : [...f.features, id],
    }));
  }

  function clearFilters() {
    setQuery("");
    setCategory("all");
    setFacetFilter(EMPTY_FILTER);
    setSort("catalogue");
  }

  return (
    <div className="mt-8">
      <div className="rounded-2xl border border-line bg-white p-4">
        <label htmlFor="dieline-search" className="sr-only">
          Search dielines by name, code or description
        </label>
        <div className="relative">
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          >
            <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="m12.8 12.8 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input
            id="dieline-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search structures — try “tuck”, “tray”, “FEFCO” or “gable”"
            className="w-full rounded-xl border border-line bg-paper py-2.5 pl-9 pr-24 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full px-2.5 py-1 text-[11px] font-medium text-muted transition hover:bg-brand-soft hover:text-ink"
            >
              Clear
            </button>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by family">
          <button
            type="button"
            onClick={() => setCategory("all")}
            aria-pressed={category === "all"}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              category === "all"
                ? "border-brand bg-brand text-white"
                : "border-line bg-white text-muted hover:border-brand/40 hover:text-ink"
            }`}
          >
            All <span className="tabular-nums opacity-70">{STRUCTURES.length}</span>
          </button>
          {families.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategory(f.id)}
              aria-pressed={category === f.id}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                category === f.id
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-white text-muted hover:border-brand/40 hover:text-ink"
              }`}
            >
              {f.label} <span className="tabular-nums opacity-70">{f.count}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            aria-controls="library-facets"
            className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink transition hover:border-brand/40 sm:hidden"
          >
            <span>{moreOpen ? "Fewer filters" : "More filters"}</span>
            {activeFacetCount > 0 ? (
              <span className="rounded-full bg-brand px-1.5 text-[10px] font-semibold tabular-nums text-white">
                {activeFacetCount}
              </span>
            ) : null}
          </button>

          <div id="library-facets" className={`${moreOpen ? "mt-3 block" : "hidden"} sm:mt-0 sm:block`}>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              <FacetSelect
                id="facet-standard"
                label="Standard"
                anyLabel="Any standard"
                options={STANDARD_OPTIONS}
                counts={counts.standard}
                value={facetFilter.standard}
                onChange={(v) => setFacet("standard", v as FacetFilter["standard"])}
              />
              <FacetSelect
                id="facet-material"
                label="Material"
                anyLabel="Any material"
                options={MATERIAL_OPTIONS}
                counts={counts.material}
                value={facetFilter.material}
                onChange={(v) => setFacet("material", v as FacetFilter["material"])}
              />
              <FacetSelect
                id="facet-size"
                label="Size"
                anyLabel="Any size"
                options={SIZE_OPTIONS}
                counts={counts.size}
                value={facetFilter.size}
                onChange={(v) => setFacet("size", v as FacetFilter["size"])}
              />
              <FacetSelect
                id="facet-industry"
                label="Industry"
                anyLabel="Any industry"
                options={INDUSTRY_OPTIONS}
                counts={counts.industry}
                value={facetFilter.industry}
                onChange={(v) => setFacet("industry", v)}
              />
              <FacetSelect
                id="facet-sort"
                label="Sort"
                anyLabel=""
                options={SORT_OPTIONS}
                value={sort}
                onChange={(v) => setSort((v ?? "catalogue") as SortId)}
              />
            </div>

            <div className="mt-3">
              <p id="facet-features-label" className="text-[11px] font-medium uppercase tracking-wide text-muted">
                Features
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-labelledby="facet-features-label">
                {FEATURE_OPTIONS.map((o) => {
                  const on = facetFilter.features.includes(o.id);
                  const n = counts.features[o.id] ?? 0;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => toggleFeature(o.id)}
                      aria-pressed={on}
                      disabled={!on && n === 0}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        on
                          ? "border-brand bg-brand-soft text-brand-dark"
                          : "border-line bg-white text-muted hover:border-brand/40 hover:text-ink"
                      }`}
                    >
                      {o.label} <span className="tabular-nums opacity-70">{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {!filtered ? (
        <section className="mt-8" aria-labelledby="use-cases-title">
          <h2 id="use-cases-title" className="text-xl font-semibold tracking-tight text-ink">
            Choose what you&apos;re making
          </h2>
          <p className="mt-1 text-sm text-muted">
            Start from the product. Each group lists the structures packagers use for it.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {USE_CASES.map((u) => (
              <div key={u.id} className="rounded-2xl border border-line bg-white p-4">
                <h3 className="font-semibold tracking-tight text-ink">{u.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{u.body}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {u.ids.map((id) => {
                    const s = BY_ID.get(id);
                    return s ? (
                      <li key={id}>
                        <Link
                          href={`/dielines/${id}`}
                          className="inline-block rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-brand/40 hover:text-brand-dark"
                        >
                          {s.name}
                        </Link>
                      </li>
                    ) : null;
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="text-xs text-muted" role="status" aria-live="polite">
          {`Showing ${results.length} ${results.length === 1 ? "structure" : "structures"}${
            category !== "all" ? ` in ${CATEGORY_LABELS[category]}` : ""
          }${query.trim() ? ` matching “${query.trim()}”` : ""}`}
        </p>
        {filtered ? (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-brand transition hover:text-brand-dark"
          >
            Reset filters
          </button>
        ) : null}
      </div>

      {results.length > 0 ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((s) => (
            <StructureCard key={s.id} structure={s} />
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-white p-10 text-center">
          <p className="font-medium text-ink">No structures match those filters.</p>
          <p className="mt-1 text-sm text-muted">
            Try a shorter search term or browse every family.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
