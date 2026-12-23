import type { Metadata } from "next";
import Link from "next/link";
import DielineLibrary from "@/components/DielineLibrary";
import { STRUCTURES } from "@/lib/engine";

export const metadata: Metadata = {
  title: "Dieline library",
  description:
    "Browse every packaging structure in the local library: tuck-end cartons, mailers, shippers, trays and food boxes. Search by name and filter by family.",
};

const FAMILY_COUNT = new Set(STRUCTURES.map((s) => s.category)).size;

export default function DielinesPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Library</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Dieline library
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        {STRUCTURES.length} packaging structures across {FAMILY_COUNT} families. Search or filter by
        family, open any card for the flat blank, a 3D fold preview and the board list — or jump
        straight into the generator with your own size.
      </p>

      <DielineLibrary />

      <div className="mt-12 rounded-2xl border border-line bg-white p-6">
        <h2 className="font-semibold tracking-tight text-ink">Missing a structure?</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
          Every structure lives in{" "}
          <code className="rounded bg-paper px-1.5 py-0.5 text-xs">src/lib/engine/structures.ts</code>{" "}
          as one small builder function: compose rectangles for the panels, declare hinges and fold
          angles, and the engine handles the outline union, folding matrices and exports.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/tools/dieline-generator"
            className="inline-flex rounded-full bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-dark"
          >
            Try the generator
          </Link>
          <Link
            href="/tools/dieline-to-3d"
            className="inline-flex rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-ink transition hover:border-brand hover:text-brand-dark"
          >
            Import your own dieline
          </Link>
        </div>
      </div>
    </main>
  );
}
