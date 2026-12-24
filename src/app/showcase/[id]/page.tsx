import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBrand } from "@/lib/art";
import { getScene } from "@/lib/client/scenes";
import { withBasePath } from "@/lib/client/navigation";
import { SHOWCASES, SHOWCASE_UI, getShowcase, showcaseFile, showcaseImagePath } from "@/lib/content/showcases";
import type { Showcase, ShowcasePack } from "@/lib/content/showcases";
import { getStructure } from "@/lib/engine";
import { PACK_IMAGES, packImageUrl } from "@/lib/packs";

interface Props {
  params: Promise<{ id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return SHOWCASES.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const showcase = getShowcase(id);
  if (!showcase) return { title: SHOWCASE_UI.heading };
  return { title: showcase.title, description: showcase.summary };
}

/** The staged photo when it has been rendered at build time, else the plain product photo. */
function packShot(showcase: Showcase, pack: ShowcasePack): string | null {
  const path = showcaseImagePath(showcaseFile(showcase, pack));
  if (existsSync(join(process.cwd(), "public", path))) return withBasePath(path);
  return PACK_IMAGES[pack.structure] ? packImageUrl(pack.structure) : null;
}

export default async function ShowcasePage({ params }: Props) {
  const { id } = await params;
  const showcase = getShowcase(id);
  if (!showcase) notFound();
  const brand = getBrand(showcase.brand);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <nav className="text-xs text-muted">
        <Link href="/showcase/" className="transition hover:text-brand">
          {SHOWCASE_UI.allShowcases}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">{showcase.title}</span>
      </nav>

      <div
        className="mt-4 overflow-hidden rounded-3xl px-6 py-8 sm:px-10 sm:py-10"
        style={brand ? { background: brand.palette.base, color: brand.palette.ink } : undefined}
      >
        {brand ? (
          <p data-no-i18n="true" dir={brand.dir} className="text-sm font-semibold uppercase tracking-[0.18em] opacity-80">
            {brand.name}
          </p>
        ) : null}
        <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">{showcase.title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed opacity-85">{showcase.summary}</p>
      </div>

      <section className="mt-8 grid gap-4 rounded-2xl border border-line bg-white p-5 sm:grid-cols-[10rem_1fr]">
        <h2 className="text-sm font-semibold tracking-tight text-ink">{SHOWCASE_UI.brief}</h2>
        <div className="space-y-2">
          {showcase.brief.map((line) => (
            <p key={line} className="text-sm leading-relaxed text-ink">
              {line}
            </p>
          ))}
        </div>
      </section>

      <h2 className="mt-10 text-xl font-semibold tracking-tight text-ink sm:text-2xl">{SHOWCASE_UI.packs}</h2>
      <ul className="mt-5 grid gap-5 sm:grid-cols-2">
        {showcase.packs.map((pack) => {
          const structure = getStructure(pack.structure);
          if (!structure) return null;
          const scene = getScene(pack.scene);
          const src = packShot(showcase, pack);
          const mockup = `/tools/packaging-mockup-tool?structure=${pack.structure}&scene=${pack.scene}&brand=${showcase.brand}`;
          return (
            <li key={pack.structure} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white">
              <Link
                href={mockup}
                className="grid aspect-[4/3] place-items-center overflow-hidden bg-[radial-gradient(110%_90%_at_50%_10%,#ffffff_0%,#f4f0ff_62%,#e9e2ff_100%)]"
              >
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP
                  <img
                    src={src}
                    alt={`${structure.name} with sample artwork`}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                ) : null}
              </Link>
              <div className="flex flex-1 flex-col p-5">
                <p className="text-base font-semibold tracking-tight text-ink">{pack.role}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  <span>{structure.name}</span>
                  <span data-no-i18n="true" dir="ltr">
                    {structure.code}
                  </span>
                </p>
                <p className="mt-1 flex flex-wrap gap-x-1.5 text-xs text-muted">
                  <span>{SHOWCASE_UI.scene}</span>
                  <span className="font-medium text-ink">{scene.name}</span>
                </p>
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  <Link
                    href={`/studio?structure=${pack.structure}`}
                    className="rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark"
                  >
                    {SHOWCASE_UI.openStudio}
                  </Link>
                  <Link
                    href={mockup}
                    className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
                  >
                    {SHOWCASE_UI.openMockup}
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-muted">{SHOWCASE_UI.note}</p>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
        <div className="flex flex-wrap gap-2">
          <span className="w-full text-sm font-semibold">{SHOWCASE_UI.others}</span>
          {SHOWCASES.filter((other) => other.id !== showcase.id).map((other) => (
            <Link
              key={other.id}
              href={`/showcase/${other.id}/`}
              className="rounded-full border border-white/25 px-3 py-1 text-xs text-white transition hover:border-white/60"
            >
              {other.title}
            </Link>
          ))}
        </div>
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
