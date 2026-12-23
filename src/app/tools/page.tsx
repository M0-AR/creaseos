import type { Metadata } from "next";
import Link from "next/link";
import { STRUCTURES } from "@/lib/engine";

export const metadata: Metadata = {
  title: "Tools",
  description:
    "Nine packaging tools sharing one geometry engine: dieline generator, box size calculator, barcode and QR generators, cost calculator, compliance and EPR check, background maker, mockup tool and dieline-to-3D.",
};

const TOOLS = [
  {
    href: "/tools/dieline-generator",
    title: "Dieline generator",
    body: "Choose a structure, enter inside, manufacturer's or outside dimensions, pick a board and export SVG, DXF or PDF. Includes a 3D fold preview.",
    cta: "Open generator",
    accent: true,
  },
  {
    href: "/tools/box-size-calculator",
    title: "Box size calculator",
    body: "Check the flat blank size, board area per box, blanks per stock sheet and total board needed for a production quantity.",
    cta: "Open calculator",
    accent: false,
  },
  {
    href: "/tools/packaging-cost-calculator",
    title: "Packaging cost calculator",
    body: "Build a parts list for a run: structure and blank, press sheet and layout, quantity with overs, material and setup rates, then cost per pack.",
    cta: "Estimate a run",
    accent: false,
  },
  {
    href: "/tools/barcode-generator",
    title: "Barcode generator",
    body: "EAN-13, UPC-A, ITF-14, Code 128, Code 39 and ITF with check digits, X-dimension, quiet zones and bearer bars. Export SVG, PDF or PNG.",
    cta: "Make a barcode",
    accent: false,
  },
  {
    href: "/tools/qr-code-generator",
    title: "QR code generator",
    body: "Text, link, Wi-Fi, contact, email or phone payloads with error correction, module styles, colours, frames and logo support.",
    cta: "Make a QR code",
    accent: false,
  },
  {
    href: "/tools/packaging-compliance-check",
    title: "Packaging compliance & EPR check",
    body: "Estimate UK packaging EPR fees by material weight and RAM rating, check the PPWR empty-space ratio and review the EU compliance timeline.",
    cta: "Run the checks",
    accent: false,
  },
  {
    href: "/tools/packaging-background-maker",
    title: "Packaging background maker",
    body: "Drop in a transparent product image, choose a backdrop and canvas format, then frame the product with a soft shadow and download a PNG.",
    cta: "Open background maker",
    accent: false,
  },
  {
    href: "/tools/packaging-mockup-tool",
    title: "Packaging mockup tool",
    body: "Fold any structure in 3D, switch board materials and backdrops, tune lighting and pose, spin the turntable and capture a 1200 px PNG.",
    cta: "Open mockup tool",
    accent: false,
  },
  {
    href: "/tools/dieline-to-3d",
    title: "Dieline to 3D",
    body: "Import a DXF, SVG or CF2 drawing, map layers to cut and crease lines, review geometry checks and fold the blank in 3D.",
    cta: "Import a dieline",
    accent: false,
  },
];

export default function ToolsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Tools</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Nine tools, one engine
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Every tool shares the same parametric geometry engine and {STRUCTURES.length} structures, so a
        dieline from the generator always matches the calculator, the cost sheet and the Studio. No
        account needed — files stay on your machine.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {TOOLS.map((tool) => (
          <Link
            key={tool.href}
            href={tool.href}
            className={`group rounded-2xl border p-6 transition ${
              tool.accent
                ? "border-brand/30 bg-brand-soft/60 hover:border-brand"
                : "border-line bg-white hover:border-brand/40"
            }`}
          >
            <h2 className="text-lg font-semibold tracking-tight text-ink">{tool.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{tool.body}</p>
            <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand-dark">
              {tool.cta}
              <span className="transition group-hover:translate-x-0.5">→</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-10 flex flex-col items-start justify-between gap-5 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/50">Workspace</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Put your artwork on the dieline</h2>
          <p className="mt-1 max-w-xl text-sm text-white/70">
            The Studio wraps the engine in a full design workspace: artwork layers, print checks, a
            folded 3D preview, revisions, approvals, proofs and SKU batches.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/studio"
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft"
          >
            Open the Studio
          </Link>
          <Link
            href="/learn"
            className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/60"
          >
            Read the guides
          </Link>
        </div>
      </div>
    </main>
  );
}
