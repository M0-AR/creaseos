import type { Metadata } from "next";
import Link from "next/link";
import { SEASONAL, SEASONAL_UI } from "@/lib/content/seasonal";
import { getBrand } from "@/lib/art";
import { getPresets, getStructure } from "@/lib/engine";
import { PACK_IMAGES, packImageUrl } from "@/lib/packs";

export const metadata: Metadata = {
  title: SEASONAL_UI.heading,
  description: SEASONAL_UI.intro,
};

export default function SeasonalPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{SEASONAL_UI.kicker}</p>
      <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{SEASONAL_UI.heading}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{SEASONAL_UI.intro}</p>

      <nav aria-label={SEASONAL_UI.onThisPage} className="mt-6 flex flex-wrap gap-2 rounded-2xl border border-line bg-white p-3">
        {SEASONAL.map((bundle) => (
          <a
            key={bundle.id}
            href={`#${bundle.id}`}
            className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark"
          >
            {bundle.name}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-14">
        {SEASONAL.map((bundle) => {
          const brand = getBrand(bundle.brand);
          return (
            <section key={bundle.id} id={bundle.id} className="scroll-mt-24">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="max-w-2xl">
                  <h2 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{bundle.name}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{bundle.summary}</p>
                </div>
                {brand ? (
                  <p className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 rounded-full"
                      style={{ background: brand.palette.base, boxShadow: `inset 0 0 0 3px ${brand.palette.accent}` }}
                    />
                    <span className="text-muted">{SEASONAL_UI.sampleBrand}</span>
                    <span data-no-i18n="true" dir={brand.dir} className="font-semibold text-ink">
                      {brand.name}
                    </span>
                  </p>
                ) : null}
              </div>

              <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {bundle.picks.map((pick) => {
                  const structure = getStructure(pick.id);
                  const preset = getPresets(pick.id).find((p) => p.id === pick.preset);
                  if (!structure || !preset) return null;
                  const image = PACK_IMAGES[pick.id];
                  const mockup = `/tools/packaging-mockup-tool?structure=${pick.id}&size=${preset.id}&brand=${bundle.brand}`;
                  const generator = `/tools/dieline-generator?style=${pick.id}&L=${preset.L}&W=${preset.W}&H=${preset.H}`;
                  return (
                    <li key={pick.id + pick.preset} className="flex flex-col rounded-2xl border border-line bg-white p-3">
                      <Link
                        href={mockup}
                        className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-[radial-gradient(110%_90%_at_50%_10%,#ffffff_0%,#f4f0ff_70%,#ece6ff_100%)] p-3"
                      >
                        {image ? (
                          // eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP
                          <img
                            src={packImageUrl(pick.id, "sm")}
                            alt={structure.name}
                            loading="lazy"
                            className="max-h-full max-w-full object-contain drop-shadow-[0_12px_14px_rgba(43,20,92,0.18)]"
                          />
                        ) : null}
                      </Link>
                      <span className="mt-3 text-sm font-semibold leading-snug text-ink">{structure.name}</span>
                      <span className="mt-0.5 text-[11px] font-medium text-brand-dark">{preset.name}</span>
                      <span className="mt-1.5 text-xs leading-relaxed text-muted">{pick.use}</span>
                      <span className="mt-auto flex flex-wrap gap-1.5 pt-3">
                        <Link
                          href={mockup}
                          className="rounded-full bg-brand px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-brand-dark"
                        >
                          {SEASONAL_UI.mockup}
                        </Link>
                        <Link
                          href={generator}
                          className="rounded-full border border-line px-3 py-1 text-[11px] font-semibold text-ink transition hover:border-brand hover:text-brand-dark"
                        >
                          {SEASONAL_UI.generator}
                        </Link>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
        <p className="text-sm text-white/80">{SEASONAL_UI.note}</p>
        <Link
          href="/showcase/"
          className="shrink-0 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft"
        >
          {SEASONAL_UI.showcaseCta}
        </Link>
      </div>
    </main>
  );
}
