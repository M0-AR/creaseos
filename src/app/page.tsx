import Link from "next/link";
import HomeHero from "@/components/home/HomeHero";
import StructureCard from "@/components/StructureCard";
import { CATEGORY_LABELS, STRUCTURES, getStructure, presetTemplateCount, type CategoryId } from "@/lib/engine";
import { withBasePath } from "@/lib/client/navigation";
import { PACK_IMAGES, packImageUrl } from "@/lib/packs";
import { MOCKUP_SCENES } from "@/lib/content/mockupFamilies";

/** Structures shown under "Pick a structure". */
const FEATURED = ["crash-lock-bottom", "perfume-carton", "takeout-pail", "bottle-wrap-label", "shelf-ready-tear-tray", "rigid-setup-box", "jar-labels", "fefco-0711"];

/** Scene shots made by scripts/render-packs (public/packs/scenes); one list shared with the mockups page. */
const SCENE_SHOTS = MOCKUP_SCENES;

const FEATURES: { title: string; body: string }[] = [
  {
    title: "Parametric structures",
    body: `${STRUCTURES.length} real packaging structures across ${Object.keys(CATEGORY_LABELS).length - 1} families — from tuck-end cartons and gable boxes to mailers, trays and floor displays — computed from live geometry rather than fixed templates.`,
  },
  {
    title: "Board caliper aware",
    body: "Carton board, E-flute, B/C-flute, double and triple wall. Caliper drives dimension conventions, glue flaps and lid clearance.",
  },
  {
    title: "Inside / mfg / outside",
    body: "Type dimensions the way your supplier quotes them and watch the other two conventions update instantly.",
  },
  {
    title: "3D fold preview",
    body: "Scrub from flat blank to finished box in WebGL to check walls, lids, tucks and dust flaps before you commit.",
  },
  {
    title: "Studio & prepress",
    body: "Place images, text, blocks, barcodes and QR codes on panels, run print checks, fold your real artwork in 3D and export a full proof pack.",
  },
  {
    title: "Nine tools, one engine",
    body: "Barcode, QR and GS1 Digital Link generators, cost calculator, PPWR and EPR checks, background maker, mockup renderer and a dieline-to-3D importer — plus SVG, DXF and PDF export. All local.",
  },
];

export default function Home() {
  const families = (Object.keys(CATEGORY_LABELS) as CategoryId[])
    .map((id) => {
      const list = STRUCTURES.filter((st) => st.category === id);
      const sample = list.find((st) => PACK_IMAGES[st.id]) ?? list[0];
      return { id, label: CATEGORY_LABELS[id], count: list.length, sample: sample?.id ?? "" };
    })
    .filter((f) => f.count > 0);

  return (
    <main>
      <HomeHero structureCount={STRUCTURES.length} presetCount={presetTemplateCount()} />

      <section className="mx-auto w-full max-w-6xl px-4 pt-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Every family of pack</h2>
            <p className="mt-1 text-sm text-muted">
              Cartons, mailers, shipping cases, trays, food packs, bags, labels for cans and bottles, rigid gift boxes and more.
            </p>
          </div>
          <Link href="/dielines" className="text-sm font-medium text-brand transition hover:text-brand-dark">
            {`View all ${STRUCTURES.length} →`}
          </Link>
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {families.map((f) => (
            <li key={f.id}>
              <Link
                href={`/dielines/${f.sample}`}
                className="group flex h-full flex-col items-center rounded-2xl border border-line bg-white px-2 pb-3 pt-4 text-center transition hover:-translate-y-0.5 hover:border-brand/40"
              >
                <span className="grid h-20 w-full place-items-center">
                  {PACK_IMAGES[f.sample] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP
                    <img src={packImageUrl(f.sample, "sm")} alt="" loading="lazy" className="max-h-20 w-auto max-w-full object-contain drop-shadow-[0_8px_8px_rgba(43,20,92,0.18)]" />
                  ) : null}
                </span>
                <span className="mt-2 text-xs font-medium leading-tight text-ink">{f.label}</span>
                <span className="text-[11px] tabular-nums text-muted">{f.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14 bg-[#15101f] py-14 text-white">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your artwork, in a real scene</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              Stage any pack in one of 24 lit scenes, then save a still or record a turntable, fold-up or unboxing video. Everything renders on your computer.
            </p>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SCENE_SHOTS.map((shot) => (
              <li key={shot.file}>
                <Link
                  href={`/tools/packaging-mockup-tool?structure=${shot.structure}&scene=${shot.scene}`}
                  className="group block overflow-hidden rounded-2xl border border-white/10 bg-white/5 transition hover:border-white/30"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP */}
                  <img
                    src={withBasePath(`/packs/scenes/${shot.file}.webp`)}
                    alt={`${shot.title} scene preview`}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                  <span className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm">
                    <span className="font-medium">{shot.title}</span>
                    <span className="text-xs text-white/60">Open in the mockup tool →</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Everything you need to go from size to blank
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The geometry engine, the Studio, the prepress checks and nine focused tools — all
            sharing one board-aware engine and running entirely in your browser.
          </p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="rounded-2xl border border-line bg-white p-5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-sm font-semibold text-brand-dark">
                {i + 1}
              </span>
              <h3 className="mt-3 font-semibold tracking-tight text-ink">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Pick a structure
            </h2>
            <p className="mt-1 text-sm text-muted">
              Every structure can be opened in the generator with your own dimensions.
            </p>
          </div>
          <Link
            href="/dielines"
            className="text-sm font-medium text-brand transition hover:text-brand-dark"
          >
            View all {STRUCTURES.length} →
          </Link>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURED.map((id) => getStructure(id)!).map((s) => (
            <StructureCard key={s.id} structure={s} />
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-5 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Got a size in mind?</h2>
            <p className="mt-1 text-sm text-white/70">
              Type it in, download a dieline in under a minute, then take it into the Studio.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/tools/dieline-generator"
              className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft"
            >
              Start generating
            </Link>
            <Link
              href="/studio"
              className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/60"
            >
              Open the Studio
            </Link>
            <Link
              href="/tools"
              className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/60"
            >
              All tools
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
