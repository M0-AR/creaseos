import Link from "next/link";
import DielineSvg from "@/components/DielineSvg";
import { CATEGORY_LABELS, defaultDieline, fmt, type StructureDef } from "@/lib/engine";
import { PACK_IMAGES, packImageUrl } from "@/lib/packs";

export default function StructureCard({ structure }: { structure: StructureDef }) {
  const dieline = defaultDieline(structure);
  const image = PACK_IMAGES[structure.id];
  return (
    <Link
      href={`/dielines/${structure.id}`}
      className="group flex flex-col rounded-2xl border border-line bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_14px_34px_-20px_rgba(76,29,149,0.5)]"
    >
      <div className="grid h-36 place-items-center overflow-hidden rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f6f3ff_70%,#efe9ff_100%)] p-3">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- static export, pre-rendered WebP
          <img
            src={packImageUrl(structure.id, "sm")}
            alt=""
            loading="lazy"
            width={Math.round((image.w * 240) / image.h)}
            height={240}
            className="max-h-[7.5rem] w-auto max-w-full object-contain drop-shadow-[0_12px_14px_rgba(43,20,92,0.18)] transition group-hover:scale-[1.03]"
          />
        ) : (
          <DielineSvg dieline={dieline} className="h-full w-full" />
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-medium">
        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-brand-dark">
          {CATEGORY_LABELS[structure.category]}
        </span>
        <span className="text-muted">{structure.code}</span>
      </div>
      <h3 className="mt-1.5 font-semibold tracking-tight text-ink transition group-hover:text-brand-dark">
        {structure.name}
      </h3>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{structure.blurb}</p>
      <p className="mt-3 text-xs tabular-nums text-muted">
        {`${fmt(structure.dims.L.default)} × ${fmt(structure.dims.W.default)} × ${fmt(structure.dims.H.default)} mm · ${
          structure.materials.length
        } ${structure.materials.length === 1 ? "board" : "boards"}`}
      </p>
    </Link>
  );
}
