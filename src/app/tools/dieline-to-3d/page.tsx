import type { Metadata } from "next";
import DielineTo3D from "@/components/DielineTo3D";

export const metadata: Metadata = {
  title: "Dieline to 3D",
  description:
    "Import a DXF, SVG or CF2 dieline, map layers to cut and crease lines, and fold it into an interactive 3D preview in the browser.",
};

export default function DielineTo3DPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Tools</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Dieline to 3D</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Bring a die-cut file from any CAD tool. CreaseOS reads the layers, turns them into panels and folds, and lets you
        inspect the flat blank and fold it up in 3D — nothing leaves your browser.
      </p>
      <div className="mt-8">
        <DielineTo3D />
      </div>
    </main>
  );
}
