import type { Metadata } from "next";
import BackgroundMaker from "@/components/BackgroundMaker";

export const metadata: Metadata = {
  title: "Packaging background maker",
  description:
    "Compose transparent product cut-outs on gradient backdrops at social and studio formats and download PNG.",
};

export default function BackgroundMakerPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Tools</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Packaging background maker</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Drop in a transparent product cut-out, pick a gradient backdrop and a canvas format, then place the pack
        with a soft ground shadow. Everything renders in your browser and exports as PNG.
      </p>
      <div className="mt-8">
        <BackgroundMaker />
      </div>
    </main>
  );
}
