"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  PPWR_MILESTONES,
  UK_EPR_FEES_2026_27,
  UK_EPR_PRICE_YEAR,
  calculateEmptySpace,
  calculateEprFee,
  eprMaterial,
  type BoxDims,
  type PackagingUse,
  type RamRating,
  type UkEprMaterialId,
} from "@/lib/tools/compliance";

const INPUT =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
const LABEL = "block text-xs font-medium text-muted";

function money(value: number, digits = 2): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function num(value: number, digits = 2): string {
  return new Intl.NumberFormat("en-GB", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function BoxInputs({
  label,
  box,
  onChange,
}: {
  label: string;
  box: BoxDims;
  onChange: (box: BoxDims) => void;
}) {
  const fields: { key: keyof BoxDims; label: string }[] = [
    { key: "lengthMm", label: "Length (mm)" },
    { key: "widthMm", label: "Width (mm)" },
    { key: "heightMm", label: "Height (mm)" },
  ];
  return (
    <div>
      <p className="text-xs font-medium text-muted">{label}</p>
      <div className="mt-1 grid grid-cols-3 gap-2">
        {fields.map((field) => (
          <label key={field.key} className="text-[11px] text-muted">
            {field.label}
            <input
              type="number"
              min={0}
              step={1}
              value={box[field.key]}
              onChange={(e) => onChange({ ...box, [field.key]: Number(e.target.value) })}
              className={INPUT}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export default function ComplianceTool() {
  const [material, setMaterial] = useState<UkEprMaterialId>("paper-and-card");
  const [rating, setRating] = useState<RamRating>("green");
  const [weightGrams, setWeightGrams] = useState(35);
  const [annualUnits, setAnnualUnits] = useState(10_000);

  const [packagingUse, setPackagingUse] = useState<PackagingUse>("outer");
  const [outerBox, setOuterBox] = useState<BoxDims>({ lengthMm: 300, widthMm: 200, heightMm: 100 });
  const [contentsBox, setContentsBox] = useState<BoxDims>({ lengthMm: 280, widthMm: 180, heightMm: 60 });

  const epr = useMemo(
    () => calculateEprFee({ material, rating, weightGramsPerPack: weightGrams, annualUnits }),
    [material, rating, weightGrams, annualUnits],
  );
  const empty = useMemo(
    () => calculateEmptySpace({ packagingUse, outerBox, contentsBox }),
    [packagingUse, outerBox, contentsBox],
  );

  function chooseMaterial(id: UkEprMaterialId) {
    setMaterial(id);
    setRating(eprMaterial(id).majorityRating);
  }

  const statusCopy: Record<typeof empty.status, { label: string; className: string }> = {
    "within-limit": {
      label: "Within 50% limit",
      className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    },
    "over-limit": {
      label: "Above 50% limit",
      className: "bg-red-50 text-red-800 border-red-200",
    },
    minimise: {
      label: "Minimise — no maximum",
      className: "bg-brand-soft text-brand-dark border-brand/20",
    },
    invalid: {
      label: "Check dimensions",
      className: "bg-amber-50 text-amber-900 border-amber-200",
    },
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink">UK EPR fee estimator</h2>
              <p className="mt-0.5 text-xs text-muted">Large-producer packaging fees for {UK_EPR_PRICE_YEAR}</p>
            </div>
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-dark">
              Per tonne rates
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className={LABEL}>
              Main packaging material
              <select
                value={material}
                onChange={(e) => chooseMaterial(e.target.value as UkEprMaterialId)}
                className={INPUT}
              >
                {UK_EPR_FEES_2026_27.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={LABEL}>
              RAM rating
              <select value={rating} onChange={(e) => setRating(e.target.value as RamRating)} className={INPUT}>
                <option value="green">Green — recyclable</option>
                <option value="amber">Amber — base rate</option>
                <option value="red">Red — harder to recycle</option>
              </select>
            </label>
            <label className={LABEL}>
              Packaging weight per pack (g)
              <input
                type="number"
                min={0}
                step={0.1}
                value={weightGrams}
                onChange={(e) => setWeightGrams(Number(e.target.value))}
                className={INPUT}
              />
            </label>
            <label className={LABEL}>
              Annual units placed on the UK market
              <input
                type="number"
                min={0}
                step={1000}
                value={annualUnits}
                onChange={(e) => setAnnualUnits(Number(e.target.value))}
                className={INPUT}
              />
            </label>
          </div>

          {epr.issues.length > 0 ? (
            <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {epr.issues.join(" ")}
            </div>
          ) : null}

          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-line bg-paper px-3 py-2.5">
              <dt className="text-[11px] text-muted">Fee rate</dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums text-ink">
                {money(epr.feePerTonneGbp, 0)}
                <span className="text-[11px] font-normal text-muted">/t</span>
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-paper px-3 py-2.5">
              <dt className="text-[11px] text-muted">Reported weight</dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums text-ink">
                {epr.totalWeightTonnes === null ? "—" : `${num(epr.totalWeightTonnes, 3)} t`}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-paper px-3 py-2.5">
              <dt className="text-[11px] text-muted">Annual EPR fee</dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums text-ink">
                {epr.annualFeeGbp === null ? "—" : money(epr.annualFeeGbp)}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-paper px-3 py-2.5">
              <dt className="text-[11px] text-muted">Per pack</dt>
              <dd className="mt-0.5 text-base font-semibold tabular-nums text-ink">
                {epr.feePerPackGbp === null ? "—" : money(epr.feePerPackGbp, 4)}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            Amber is the base rate; red is 20% above amber. The green discount depends on the proportion of
            green, amber and red packaging reported. This estimate covers the material fee only — registration
            fees and PRN/PERN costs are separate. Rates are the confirmed 2026 to 2027 figures for large
            producers, published 25 Nov 2026 and still subject to the scheme&apos;s rules. Includes{" "}
            {epr.option.includes.toLowerCase()}.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-ink">PPWR empty-space check</h2>
              <p className="mt-0.5 text-xs text-muted">Compare outer volume with the volume it contains</p>
            </div>
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-dark">
              PPWR Art. 24
            </span>
          </div>

          <label className={`${LABEL} mt-4`}>
            Packaging type
            <select
              value={packagingUse}
              onChange={(e) => setPackagingUse(e.target.value as PackagingUse)}
              className={INPUT}
            >
              <option value="outer">Grouped, transport or e-commerce packaging (50% limit)</option>
              <option value="sales">Sales packaging (minimise, no maximum threshold)</option>
            </select>
          </label>

          <div className="mt-4 space-y-3">
            <BoxInputs label="Outer packaging dimensions" box={outerBox} onChange={setOuterBox} />
            <BoxInputs
              label={packagingUse === "outer" ? "Contained sales-packaging dimensions" : "Product / contents dimensions"}
              box={contentsBox}
              onChange={setContentsBox}
            />
          </div>

          {empty.issues.length > 0 ? (
            <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {empty.issues.join(" ")}
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-end justify-between gap-4 rounded-xl border border-line bg-paper px-4 py-4">
            <div>
              <p className="text-[11px] text-muted">Empty-space volume</p>
              <p className="mt-0.5 text-3xl font-semibold tabular-nums tracking-tight text-ink">
                {empty.emptySpaceRatioPct === null ? "—" : `${num(empty.emptySpaceRatioPct, 1)}%`}
              </p>
            </div>
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusCopy[empty.status].className}`}>
              {statusCopy[empty.status].label}
            </span>
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
            <div>
              <dt className="text-muted">Outer</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                {empty.outerVolumeMl === null ? "—" : `${num(empty.outerVolumeMl, 0)} mL`}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Contents</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                {empty.contentsVolumeMl === null ? "—" : `${num(empty.contentsVolumeMl, 0)} mL`}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Empty</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                {empty.emptyVolumeMl === null ? "—" : `${num(empty.emptyVolumeMl, 0)} mL`}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            For grouped, transport and e-commerce packaging the empty-space ratio must be at most 50% from
            1 Jan 2030, or three years after the implementing act if later. Sales packaging has no maximum
            threshold but must be reduced to the minimum necessary from 12 Feb 2028. Filling materials such
            as paper, air pillows or foam count as empty space.
          </p>
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">PPWR compliance timeline</h2>
            <p className="mt-0.5 text-xs text-muted">Regulation (EU) 2025/40 — key dates for packaging teams</p>
          </div>
          <Link
            href="/tools/qr-code-generator"
            className="rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark"
          >
            Build a GS1 Digital Link →
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PPWR_MILESTONES.map((m) => (
            <div key={`${m.date}-${m.title}`} className="rounded-xl border border-line bg-paper p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-dark">{m.date}</p>
              <h3 className="mt-1 text-sm font-semibold tracking-tight text-ink">{m.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{m.detail}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl border border-brand/20 bg-brand-soft/60 px-4 py-3 text-xs leading-relaxed text-brand-dark">
          Add a GS1 Digital Link QR to connect a pack to digital product information. Keep a linear barcode
          for checkout during the 2D transition and test the code at its final printed size.{" "}
          <Link href="/tools/qr-code-generator" className="font-semibold underline decoration-brand/40 underline-offset-2">
            Open the QR generator
          </Link>
          .
        </div>
      </section>
    </div>
  );
}
