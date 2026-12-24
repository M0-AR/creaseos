import type { Metadata } from "next";
import MockupTool from "@/components/MockupTool";

export const metadata: Metadata = {
  title: "Packaging mockup tool",
  description:
    "Turn any structure into a lit 3D packaging mockup: 24 scene presets with props, six motion presets, 1200 px PNG capture and MP4 or WebM video recorded in your browser.",
};

export default function PackagingMockupToolPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Tools</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Packaging mockup tool</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Pick a structure and size, then stage the folded pack in a lit 3D scene: studio sweeps, clean e-commerce white,
        lifestyle sets with props, bold colour and dark spotlights. Add motion, capture a square PNG or record a video
        on your own device.
      </p>
      <div className="mt-8">
        <MockupTool />
      </div>
    </main>
  );
}
