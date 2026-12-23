import type { Metadata } from "next";
import CostCalculator from "@/components/CostCalculator";

export const metadata: Metadata = {
  title: "Packaging cost calculator",
  description:
    "Estimate stock, setup, press and tooling costs per packaging run with press sheet nesting and blanks-per-sheet analysis.",
};

export default function PackagingCostCalculatorPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Tools</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Packaging cost calculator</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Lay blanks out on a press sheet, count the sheets for a run with spoilage, and roll up stock, setup, press
        and tooling into a cost per pack.
      </p>
      <div className="mt-8">
        <CostCalculator />
      </div>
    </main>
  );
}
