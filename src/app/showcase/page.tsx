import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { getBrand } from "@/lib/art";
import { withBasePath } from "@/lib/client/navigation";
import { SHOWCASES, SHOWCASE_UI, showcaseFile, showcaseImagePath } from "@/lib/content/showcases";
import type { Showcase, ShowcasePack } from "@/lib/content/showcases";
import { getStructure } from "@/lib/engine";
import { PACK_IMAGES, packImageUrl } from "@/lib/packs";

export const metadata: Metadata = {
  title: SHOWCASE_UI.heading,
  description: SHOWCASE_UI.intro,
};

/** The staged photo when it has been rendered at build time, else the plain product photo. */
function packShot(showcase: Showcase, pack: ShowcasePack, size: "lg" | "sm"): string | null {
  const path = showcaseImagePath(showcaseFile(showcase, pack));
  if (existsSync(join(process.cwd(), "public", path))) return withBasePath(path);
  return PACK_IMAGES[pack.structure] ? packImageUrl(pack.structure, size) : null;
}

export default function ShowcaseIndexPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{SHOWCASE_UI.kicker}</p>
      <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{SHOWCASE_UI.heading}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{SHOWCASE_UI.intro}</p>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {SHOWCASES.map((showcase) => {
          const brand = getBrand(showcase.brand);
          const [hero, ...rest] = showcase.packs;
          const heroSrc = packShot(showcase, hero, "lg");
          return (
            <Link
              key={showcase.id}
              href={`/showcase/${showcase.id}/`}
              className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-white transition hover:border-brand"
            >
              <div
                className="grid aspect-[4/3] place-items-center overflow-hidden"
                style={brand ? { background: brand.palette.paper } : undefined}
              >
                {heroSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP
                  <img
                    src={heroSrc}
                    alt={`${getStructure(hero.structure)?.name ?? hero.structure} with sample artwork`}
                    className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.03]"
                  />
                ) : null}
              </div>
              <div className="flex flex-1 flex-col p-5">
                {brand ? (
                  <p data-no-i18n="true" dir={brand.dir} className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-dark">
                    {brand.name}
                  </p>
                ) : null}
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">{showcase.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{showcase.summary}</p>
                <div className="mt-4 flex gap-2">
                  {rest.map((pack) => {
                    const src = packShot(showcase, pack, "sm");
                    return (
                      <span key={pack.structure} className="grid h-14 w-14 place-items-center overflow-hidden rounded-xl border border-line bg-paper">
                        {src ? (
                          // eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP
                          <img src={src} alt="" loading="lazy" className="h-full w-full object-contain" />
                        ) : null}
                      </span>
                    );
                  })}
                </div>
                <span className="mt-auto inline-flex items-center gap-1 pt-5 text-xs font-semibold text-ink group-hover:text-brand-dark">
                  {SHOWCASE_UI.viewShowcase}
                  <span aria-hidden="true" className="rtl:rotate-180">
                    →
                  </span>
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
        <p className="text-sm text-white/80">{SHOWCASE_UI.note}</p>
        <Link
          href="/seasonal/"
          className="shrink-0 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft"
        >
          {SHOWCASE_UI.seasonalCta}
        </Link>
      </div>
    </main>
  );
}
