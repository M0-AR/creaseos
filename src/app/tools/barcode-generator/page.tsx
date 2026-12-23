import type { Metadata } from "next";
import BarcodeGenerator from "@/components/BarcodeGenerator";

export const metadata: Metadata = {
  title: "Barcode generator",
  description:
    "Create retail and logistics barcodes (EAN-13, UPC-A, ITF-14, Code 128, Code 39, ITF) and export true-scale SVG, PDF or PNG.",
};

export default function BarcodeGeneratorPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Tools</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Barcode generator</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Six symbologies with real check-digit handling, quiet zones, bearer bars and bar-width reduction.
        Barcodes are generated in your browser at true millimetre scale.
      </p>
      <div className="mt-8">
        <BarcodeGenerator />
      </div>
    </main>
  );
}
