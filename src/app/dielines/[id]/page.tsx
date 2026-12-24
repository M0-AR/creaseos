import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DielineSvg from "@/components/DielineSvg";
import { FoldViewer } from "@/components/FoldPreview";
import StructureCard from "@/components/StructureCard";
import {
  CATEGORY_LABELS,
  MARK_KINDS,
  MARK_STYLE,
  STRUCTURES,
  defaultDieline,
  fmt,
  getBoard,
  getPresets,
  getStructure,
} from "@/lib/engine";
import { sizesApply, structureSizes } from "@/lib/engine/sizes";
import { PACK_IMAGES, packImageUrl } from "@/lib/packs";
import { INDUSTRIES } from "@/lib/content/industries";

/** Outside sizes only make sense where the three sizes are a box's length, width and height. */
const BOX_LABELS = ["Length", "Width", "Height"];

interface Props {
  params: Promise<{ id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return STRUCTURES.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const structure = getStructure(id);
  if (!structure) return { title: "Structure not found" };
  return {
    title: `${structure.name} (${structure.code})`,
    description: structure.blurb,
  };
}

export default async function DielineDetailPage({ params }: Props) {
  const { id } = await params;
  const structure = getStructure(id);
  if (!structure) notFound();

  const dieline = defaultDieline(structure);
  const { L, W, H } = structure.dims;
  const image = PACK_IMAGES[structure.id];
  const presets = getPresets(structure.id);
  const isBox = [L, W, H].every((spec, i) => spec.label === BOX_LABELS[i]);
  // Outside measured from this structure's folded blank (its own wall layers), where L / W / H are a box's sizes.
  const hasSizes = sizesApply(structure);
  const sizes = structureSizes(structure, dieline.dims, dieline.board);
  const markKinds = MARK_KINDS.filter((k) => dieline.marks.some((m) => m.kind === k));
  const guides = INDUSTRIES.flatMap((g) => {
    const pick = g.structures.find((p) => p.id === structure.id);
    return pick ? [{ guide: g, use: pick.use }] : [];
  });
  const similar = STRUCTURES.filter((s) => s.category === structure.category && s.id !== structure.id).slice(0, 4);
  const sizeText = (d: { L: number; W: number; H: number }) => `${fmt(d.L)} × ${fmt(d.W)} × ${fmt(d.H)} mm`;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <nav className="text-xs text-muted">
        <Link href="/dielines" className="transition hover:text-brand">
          Dieline library
        </Link>
        <span className="mx-2">/</span>
        <span className="text-ink">{structure.name}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-5">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand-dark">
              {CATEGORY_LABELS[structure.category]}
            </span>
            <span className="rounded-full border border-line bg-white px-2.5 py-1 text-muted">
              {structure.code}
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {structure.name}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{structure.blurb}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/tools/dieline-generator?style=${structure.id}`}
            className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark"
          >
            Customize in generator
          </Link>
          <Link
            href={`/tools/box-size-calculator?style=${structure.id}`}
            className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
          >
            Board calculator
          </Link>
          <Link
            href={`/studio?structure=${structure.id}`}
            className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
          >
            Design in Studio
          </Link>
        </div>
      </div>

      {image ? (
        <div className="mt-8 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
          <figure className="grid place-items-center overflow-hidden rounded-2xl border border-line bg-[radial-gradient(110%_90%_at_50%_10%,#ffffff_0%,#f4f0ff_62%,#e9e2ff_100%)] p-6">
            {/* eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP */}
            <img
              src={packImageUrl(structure.id)}
              alt={`${structure.name} with sample artwork`}
              width={image.w}
              height={image.h}
              className="h-auto max-h-[420px] w-auto max-w-full drop-shadow-[0_26px_30px_rgba(43,20,92,0.22)]"
            />
            <figcaption className="mt-3 text-[11px] text-muted">Sample artwork for an invented brand. Open it in the Studio to use your own.</figcaption>
          </figure>
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="text-sm font-semibold tracking-tight">At a glance</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {(
                [
                  ["Code", structure.code],
                  ["Family", CATEGORY_LABELS[structure.category]],
                  [hasSizes ? "Inside" : "Size", sizeText(dieline.dims)],
                  ...(hasSizes ? ([["Outside", sizeText(sizes.outside)]] as [string, string][]) : []),
                  ["Flat blank", `${fmt(dieline.bbox.width)} × ${fmt(dieline.bbox.height)} mm`],
                  ["Default board", `${dieline.board.name} · ${fmt(dieline.board.caliper, 2)} mm`],
                  ["Board area", `${fmt(dieline.stats.boardAreaM2, 4)} m²`],
                ] as [string, string][]
              ).map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-2 last:border-0 last:pb-0">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right font-semibold tabular-nums text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/studio?structure=${structure.id}`}
                className="rounded-full bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-dark"
              >
                Design in Studio
              </Link>
              <Link
                href={`/tools/packaging-mockup-tool?structure=${structure.id}`}
                className="rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
              >
                Make a mockup
              </Link>
            </div>
          </section>
        </div>
      ) : null}

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-sm font-semibold tracking-tight">Flat blank</h2>
            <span className="text-xs tabular-nums text-muted">
              {`${fmt(dieline.bbox.width)} × ${fmt(dieline.bbox.height)} mm`}
            </span>
          </div>
          <div className="grid h-[360px] place-items-center rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f6f3ff_70%,#efe9ff_100%)] p-5 sm:h-[440px]">
            <DielineSvg dieline={dieline} className="h-full w-full" />
          </div>
          <p className="pt-3 text-[11px] text-muted">
            Cut lines red · solid. Crease lines blue · dashed. Default size on{" "}
            {dieline.board.name}.
          </p>
          {markKinds.length > 0 ? (
            <ul className="flex flex-wrap gap-3 pt-2 text-[11px] text-muted">
              {markKinds.map((k) => (
                <li key={k} className="flex items-center gap-1.5">
                  <svg width="22" height="6" aria-hidden="true">
                    <line x1="0" y1="3" x2="22" y2="3" stroke={MARK_STYLE[k].color} strokeWidth="1.6" strokeDasharray={MARK_STYLE[k].dash.map((v) => v * 1.6).join(" ")} />
                  </svg>
                  {MARK_STYLE[k].label}
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="rounded-2xl border border-line bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-sm font-semibold tracking-tight">3D fold preview</h2>
            <span className="text-xs tabular-nums text-muted">
              {`${fmt(L.default)} × ${fmt(W.default)} × ${fmt(H.default)} mm`}
            </span>
          </div>
          <FoldViewer dieline={dieline} />
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Dimensions</h2>
          <p className="mt-1 text-[11px] text-muted">
            {isBox
              ? "Inside dimensions in mm. The generator accepts inside, manufacturer's or outside."
              : "Sizes in mm, as this structure measures them."}
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            {[L, W, H].map((spec) => [spec.label, spec] as const).map(([label, spec]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-2 last:border-0 last:pb-0">
                <dt className="text-muted">{label}</dt>
                <dd className="text-right tabular-nums">
                  <span className="font-semibold text-ink">{`${fmt(spec.default)} mm`}</span>
                  <span className="block text-[11px] text-muted">
                    {`${fmt(spec.min)}–${fmt(spec.max)} mm`}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Default blank stats</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {(
              [
                ["Blank size", `${fmt(dieline.bbox.width)} × ${fmt(dieline.bbox.height)} mm`],
                ["Board area", `${fmt(dieline.stats.boardAreaM2, 4)} m²`],
                ["Knife length", `${fmt(dieline.stats.knifeMm, 0)} mm`],
                ["Crease length", `${fmt(dieline.stats.creaseMm, 0)} mm`],
                ["Panels", String(dieline.panels.length)],
                ["Creases", String(dieline.creases.length)],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-2 last:border-0 last:pb-0">
                <dt className="text-muted">{label}</dt>
                <dd className="font-semibold tabular-nums text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Recommended boards</h2>
          <ul className="mt-3 space-y-2">
            {structure.materials.map((boardId) => {
              const board = getBoard(boardId);
              return (
                <li key={boardId} className="rounded-xl border border-line bg-paper px-3 py-2">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-ink">{board.name}</span>
                    <span className="text-xs tabular-nums text-muted">{`${fmt(board.caliper, 2)} mm`}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">{board.note}</p>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {presets.length > 0 ? (
        <section className="mt-4 rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Size presets</h2>
          <p className="mt-1 text-[11px] text-muted">Pick a size to open it in the generator.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {presets.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/tools/dieline-generator?style=${structure.id}&L=${p.L}&W=${p.W}&H=${p.H}`}
                  className="block rounded-xl border border-line bg-paper px-3 py-2 transition hover:border-brand/40 hover:bg-white"
                >
                  <span className="block text-sm font-medium text-ink">{p.name}</span>
                  <span className="block text-[11px] tabular-nums text-muted">{sizeText(p)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {guides.length > 0 ? (
        <section className="mt-4 rounded-2xl border border-line bg-white p-5">
          <h2 className="text-sm font-semibold tracking-tight">Used in these industry guides</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {guides.map(({ guide, use }) => (
              <li key={guide.id}>
                <Link
                  href={`/industries/${guide.id}`}
                  className="block rounded-xl border border-line bg-paper px-3 py-2 transition hover:border-brand/40 hover:bg-white"
                >
                  <span className="block text-sm font-medium text-ink">{guide.name}</span>
                  <span className="block text-[11px] text-muted">{use}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {similar.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-semibold tracking-tight text-ink">Similar structures</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((s) => (
              <StructureCard key={s.id} structure={s} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="mt-6 flex items-center justify-between text-sm">
        <Link href="/dielines" className="font-medium text-brand transition hover:text-brand-dark">
          ← All structures
        </Link>
        <Link
          href={`/tools/dieline-generator?style=${structure.id}`}
          className="font-medium text-brand transition hover:text-brand-dark"
        >
          Generate with custom size →
        </Link>
      </div>
    </main>
  );
}
