"use client";

import { useMemo, useState } from "react";
import StructureCard from "@/components/StructureCard";
import { CATEGORY_LABELS, STRUCTURES, type CategoryId, type StructureDef } from "@/lib/engine";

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
];

const SEARCH_INDEX = new Map<string, string>(
  STRUCTURES.map((s) => [
    s.id,
    [s.name, s.code, s.blurb, CATEGORY_LABELS[s.category], s.id].join(" ").toLowerCase(),
  ]),
);

function sortByFamily(list: StructureDef[]): StructureDef[] {
  const rank = new Map(STRUCTURES.map((s, i) => [s.id, i]));
  return [...list].sort((a, b) => {
    const byFamily = ORDER.indexOf(a.category) - ORDER.indexOf(b.category);
    if (byFamily !== 0) return byFamily;
    return (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0);
  });
}

export default function DielineLibrary() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");

  const families = useMemo(
    () =>
      ORDER.map((id) => ({
        id,
        label: CATEGORY_LABELS[id],
        count: STRUCTURES.filter((s) => s.category === id).length,
      })).filter((f) => f.count > 0),
    [],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = STRUCTURES.filter((s) => {
      if (category !== "all" && s.category !== category) return false;
      if (!q) return true;
      return (SEARCH_INDEX.get(s.id) ?? "").includes(q);
    });
    return sortByFamily(matched);
  }, [query, category]);

  const filtered = query.trim() !== "" || category !== "all";

  function clearFilters() {
    setQuery("");
    setCategory("all");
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
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="text-xs text-muted" role="status" aria-live="polite">
          Showing <span className="font-semibold text-ink">{results.length}</span>{" "}
          {results.length === 1 ? "structure" : "structures"}
          {category !== "all" ? ` in ${CATEGORY_LABELS[category]}` : ""}
          {query.trim() ? ` matching “${query.trim()}”` : ""}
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
