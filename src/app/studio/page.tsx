import type { Metadata } from "next";
import { Suspense } from "react";
import StudioApp from "@/components/studio/StudioApp";

export const metadata: Metadata = {
  title: "Studio",
  description:
    "Lay out packaging artwork on a dieline, check it for print problems, preview it folded in 3D and export proofs, press-sheet layouts and SKU batches.",
};

export default function StudioPage() {
  return (
    <main className="mx-auto w-full max-w-[1500px] px-4 py-10 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Workspace</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Studio</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Design artwork on the flat dieline, fold it in 3D, run prepress checks and export everything your printer needs —
        all saved in this browser.
      </p>
      <div className="mt-8">
        <Suspense fallback={<p className="text-sm text-muted">Loading studio…</p>}>
          <StudioApp />
        </Suspense>
      </div>
    </main>
  );
}
