import type { Metadata } from "next";
import ComplianceTool from "@/components/ComplianceTool";

export const metadata: Metadata = {
  title: "Packaging compliance & EPR check",
  description:
    "Estimate UK packaging EPR fees for 2026 to 2027, check PPWR empty-space limits and review the EU packaging compliance timeline.",
};

export default function PackagingCompliancePage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Tools</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Packaging compliance &amp; EPR check
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Two calculations every packaging team needs for 2026–2027: UK EPR fees by material and RAM rating,
        and the PPWR empty-space ratio for sales, grouped, transport and e-commerce packaging. Everything
        runs locally in your browser.
      </p>
      <div className="mt-8">
        <ComplianceTool />
      </div>
      <p className="mt-6 text-[11px] leading-relaxed text-muted">
        Estimates only. Check the current PackUK and GOV.UK guidance for your organisation&apos;s registration,
        reporting and payment obligations, and the adopted EU implementing and delegated acts for final PPWR
        methods and thresholds.
      </p>
    </main>
  );
}
