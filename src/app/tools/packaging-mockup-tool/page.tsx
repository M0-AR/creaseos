import type { Metadata } from "next";
import MockupTool from "@/components/MockupTool";

export const metadata: Metadata = {
  title: "Packaging mockup tool",
  description:
    "Turn any structure into a lit 3D packaging mockup with studio backdrops, shadows, turntable and 1200 px PNG capture.",
};

export default function PackagingMockupToolPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Tools</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Packaging mockup tool</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Pick a structure and dimensions, then pose the folded pack in a real 3D scene. Choose a studio backdrop or your
        own photo, tune the light and ground shadow, drag to orbit and capture a square PNG.
      </p>
      <div className="mt-8">
        <MockupTool />
      </div>
    </main>
  );
}
