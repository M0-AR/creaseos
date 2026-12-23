import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DielineSvg from "@/components/DielineSvg";
import { FoldViewer } from "@/components/FoldPreview";
import {
  CATEGORY_LABELS,
  STRUCTURES,
  defaultDieline,
  fmt,
  getBoard,
  getStructure,
} from "@/lib/engine";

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
            Inside dimensions in mm. The generator accepts inside, manufacturer&apos;s or outside.
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            {(
              [
                ["Length", L],
                ["Width", W],
                ["Height", H],
              ] as const
            ).map(([label, spec]) => (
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
