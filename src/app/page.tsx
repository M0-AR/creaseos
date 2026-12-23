import Link from "next/link";
import DielineSvg from "@/components/DielineSvg";
import StructureCard from "@/components/StructureCard";
import { BOARDS, CATEGORY_LABELS, STRUCTURES, defaultDieline, fmt, getStructure } from "@/lib/engine";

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
  const feature = getStructure("reverse-tuck-end")!;
  const dieline = defaultDieline(feature);
  const { L, W, H } = dieline.dims;

  return (
    <main>
      <section className="border-b border-line bg-[radial-gradient(90%_120%_at_80%_0%,#efe8ff_0%,#ffffff_60%)]">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-brand-dark">
              Local packaging toolkit
            </span>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
              Packaging dielines,
              <br />
              <span className="text-brand">ready for the cutter.</span>
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-muted">
              Pick a structure, type your box size, preview the fold in 3D, lay out artwork in the
              Studio and export production-ready SVG, DXF or PDF. Everything runs on your machine —
              no account, no uploads.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/tools/dieline-generator"
                className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark"
              >
                Open the generator
              </Link>
              <Link
                href="/dielines"
                className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
              >
                Browse dielines
              </Link>
            </div>
            <dl className="mt-9 grid max-w-md grid-cols-3 gap-4 border-t border-line pt-5">
              {[
                [String(STRUCTURES.length), "structures"],
                [String(BOARDS.length), "boards"],
                ["3", "export formats"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="text-2xl font-semibold tracking-tight text-ink">{value}</dt>
                  <dd className="text-xs text-muted">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-3xl border border-line bg-white p-4 shadow-[0_30px_60px_-42px_rgba(76,29,149,0.55)]">
            <div className="flex items-center justify-between px-1 pb-2 text-xs">
              <span className="font-medium text-ink">{dieline.styleName}</span>
              <span className="text-muted">{dieline.code}</span>
            </div>
            <div className="grid h-[280px] place-items-center rounded-2xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f6f3ff_70%,#efe9ff_100%)] p-4 sm:h-[330px]">
              <DielineSvg dieline={dieline} className="h-full w-full" />
            </div>
            <div className="flex flex-wrap gap-1.5 px-1 pt-3 text-[11px] text-muted">
              <span className="rounded-full border border-line bg-paper px-2.5 py-1">
                Inside {`${fmt(L)} × ${fmt(W)} × ${fmt(H)} mm`}
              </span>
              <span className="rounded-full border border-line bg-paper px-2.5 py-1">
                {dieline.board.name}
              </span>
              <span className="rounded-full border border-line bg-paper px-2.5 py-1">
                Blank {`${fmt(dieline.bbox.width)} × ${fmt(dieline.bbox.height)} mm`}
              </span>
            </div>
          </div>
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
          {STRUCTURES.slice(0, 8).map((s) => (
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
