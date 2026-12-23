"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import BoxSizeCalculator from "@/components/BoxSizeCalculator";
import { STRUCTURES, getStructure } from "@/lib/engine";

function Inner() {
  const params = useSearchParams();
  const styleParam = params.get("style");
  const structure =
    (styleParam && getStructure(styleParam)) ||
    STRUCTURES.find((s) => s.id === "shipping-box") ||
    STRUCTURES[0];

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
          Tool · Box size calculator
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          How much board does this box need?
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">
          Enter the box size and a stock sheet: get the flat blank size, board area per box,
          blanks per sheet and the board needed for your run. Starting point: {structure.name}.
        </p>
      </div>
      <BoxSizeCalculator initialStyleId={structure.id} />
    </main>
  );
}

export default function BoxSizeCalculatorClient() {
  return (
    <Suspense fallback={<p className="mx-auto w-full max-w-7xl px-4 py-10 text-sm text-muted sm:px-6">Loading calculator…</p>}>
      <Inner />
    </Suspense>
  );
}
