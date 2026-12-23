export type UkEprMaterialId =
  | "aluminium"
  | "fibre-based-composite"
  | "glass"
  | "paper-and-card"
  | "plastic"
  | "steel"
  | "wood"
  | "other";

export type RamRating = "green" | "amber" | "red";

export interface UkEprMaterial {
  id: UkEprMaterialId;
  label: string;
  majorityRating: RamRating;
  fees: Record<RamRating, number>;
  includes: string;
}

export const UK_EPR_PRICE_YEAR = "2026 to 2027";

export const UK_EPR_FEES_2026_27: UkEprMaterial[] = [
  {
    id: "aluminium",
    label: "Aluminium",
    majorityRating: "green",
    fees: { green: 269, amber: 290, red: 349 },
    includes: "Aluminium packaging",
  },
  {
    id: "fibre-based-composite",
    label: "Fibre-based composite",
    majorityRating: "amber",
    fees: { green: 480, amber: 518, red: 622 },
    includes: "Composite packaging with a fibre-based main material",
  },
  {
    id: "glass",
    label: "Glass",
    majorityRating: "green",
    fees: { green: 192, amber: 207, red: 249 },
    includes: "Glass packaging",
  },
  {
    id: "paper-and-card",
    label: "Paper and card",
    majorityRating: "green",
    fees: { green: 199, amber: 215, red: 258 },
    includes: "Paper and board packaging, including cartons and corrugated cases",
  },
  {
    id: "plastic",
    label: "Plastic",
    majorityRating: "red",
    fees: { green: 467, amber: 505, red: 606 },
    includes: "Rigid and flexible plastic packaging",
  },
  {
    id: "steel",
    label: "Steel",
    majorityRating: "green",
    fees: { green: 274, amber: 296, red: 356 },
    includes: "Steel packaging",
  },
  {
    id: "wood",
    label: "Wood",
    majorityRating: "red",
    fees: { green: 538, amber: 581, red: 697 },
    includes: "Wood packaging",
  },
  {
    id: "other",
    label: "Other",
    majorityRating: "red",
    fees: { green: 214, amber: 232, red: 278 },
    includes: "Bamboo, ceramic, copper, cork, hemp, rubber, silicone and other materials",
  },
];

export function eprMaterial(id: UkEprMaterialId): UkEprMaterial {
  return UK_EPR_FEES_2026_27.find((m) => m.id === id) ?? UK_EPR_FEES_2026_27[UK_EPR_FEES_2026_27.length - 1];
}

export interface EprFeeInput {
  material: UkEprMaterialId;
  rating?: RamRating;
  weightGramsPerPack: number;
  annualUnits: number;
}

export interface EprFeeResult {
  option: UkEprMaterial;
  rating: RamRating;
  feePerTonneGbp: number;
  totalWeightKg: number | null;
  totalWeightTonnes: number | null;
  annualFeeGbp: number | null;
  feePerPackGbp: number | null;
  issues: string[];
}

export function calculateEprFee(input: EprFeeInput): EprFeeResult {
  const option = eprMaterial(input.material);
  const rating = input.rating ?? option.majorityRating;
  const feePerTonneGbp = option.fees[rating];
  const issues: string[] = [];
  if (!Number.isFinite(input.weightGramsPerPack) || input.weightGramsPerPack <= 0) {
    issues.push("Enter a pack weight greater than 0 g.");
  }
  if (!Number.isFinite(input.annualUnits) || input.annualUnits <= 0) {
    issues.push("Enter annual units greater than 0.");
  }
  if (issues.length > 0) {
    return {
      option,
      rating,
      feePerTonneGbp,
      totalWeightKg: null,
      totalWeightTonnes: null,
      annualFeeGbp: null,
      feePerPackGbp: null,
      issues,
    };
  }
  const totalWeightKg = (input.weightGramsPerPack * input.annualUnits) / 1000;
  const totalWeightTonnes = totalWeightKg / 1000;
  const annualFeeGbp = totalWeightTonnes * feePerTonneGbp;
  const feePerPackGbp = (input.weightGramsPerPack / 1_000_000) * feePerTonneGbp;
  return {
    option,
    rating,
    feePerTonneGbp,
    totalWeightKg,
    totalWeightTonnes,
    annualFeeGbp,
    feePerPackGbp,
    issues,
  };
}

export type PackagingUse = "outer" | "sales";

export interface BoxDims {
  lengthMm: number;
  widthMm: number;
  heightMm: number;
}

export function boxVolumeMl(box: BoxDims): number | null {
  const values = [box.lengthMm, box.widthMm, box.heightMm];
  if (values.some((v) => !Number.isFinite(v) || v <= 0)) return null;
  return (box.lengthMm * box.widthMm * box.heightMm) / 1000;
}

export type EmptySpaceStatus = "within-limit" | "over-limit" | "minimise" | "invalid";

export interface EmptySpaceInput {
  packagingUse: PackagingUse;
  outerBox: BoxDims;
  contentsBox: BoxDims;
}

export interface EmptySpaceResult {
  outerVolumeMl: number | null;
  contentsVolumeMl: number | null;
  emptyVolumeMl: number | null;
  emptySpaceRatioPct: number | null;
  thresholdPct: number | null;
  status: EmptySpaceStatus;
  issues: string[];
}

export const EMPTY_SPACE_THRESHOLD_PCT = 50;

export function calculateEmptySpace(input: EmptySpaceInput): EmptySpaceResult {
  const issues: string[] = [];
  const outerVolumeMl = boxVolumeMl(input.outerBox);
  const contentsVolumeMl = boxVolumeMl(input.contentsBox);
  if (outerVolumeMl === null) issues.push("Enter outer length, width and height greater than 0 mm.");
  if (contentsVolumeMl === null) issues.push("Enter contents length, width and height greater than 0 mm.");
  const thresholdPct = input.packagingUse === "outer" ? EMPTY_SPACE_THRESHOLD_PCT : null;
  if (outerVolumeMl === null || contentsVolumeMl === null) {
    return {
      outerVolumeMl,
      contentsVolumeMl,
      emptyVolumeMl: null,
      emptySpaceRatioPct: null,
      thresholdPct,
      status: "invalid",
      issues,
    };
  }
  if (contentsVolumeMl > outerVolumeMl + 0.01) {
    return {
      outerVolumeMl,
      contentsVolumeMl,
      emptyVolumeMl: null,
      emptySpaceRatioPct: null,
      thresholdPct,
      status: "invalid",
      issues: ["Contents volume cannot exceed outer packaging volume."],
    };
  }
  const emptyVolumeMl = outerVolumeMl - contentsVolumeMl;
  const emptySpaceRatioPct = (emptyVolumeMl / outerVolumeMl) * 100;
  const status: EmptySpaceStatus =
    input.packagingUse === "outer"
      ? emptySpaceRatioPct <= EMPTY_SPACE_THRESHOLD_PCT + 1e-9
        ? "within-limit"
        : "over-limit"
      : "minimise";
  return {
    outerVolumeMl,
    contentsVolumeMl,
    emptyVolumeMl,
    emptySpaceRatioPct,
    thresholdPct,
    status,
    issues,
  };
}

export interface PpwrMilestone {
  date: string;
  title: string;
  detail: string;
}

export const PPWR_MILESTONES: PpwrMilestone[] = [
  {
    date: "12 Aug 2026",
    title: "PPWR applies",
    detail:
      "Regulation (EU) 2025/40 applies, including the recyclability requirement for packaging placed on the EU market.",
  },
  {
    date: "12 Feb 2028",
    title: "Sales packaging minimisation",
    detail:
      "Sales packaging must be reduced to the minimum necessary volume and weight, with technical documentation showing compliance. Filling materials count as empty space.",
  },
  {
    date: "12 Aug 2028",
    title: "Harmonised material-composition label",
    detail:
      "Labels must show material composition and sorting information in the harmonised format, or 24 months after the implementing act if that is later. Recycled and bio-based content labels follow the same timing.",
  },
  {
    date: "12 Feb 2029",
    title: "Reusable packaging label",
    detail:
      "Reusable packaging must carry the required label, or 30 months after the implementing act if that is later.",
  },
  {
    date: "1 Jan 2030",
    title: "50% maximum empty-space ratio",
    detail:
      "Grouped, transport and e-commerce packaging must keep empty space at or below 50%, or 3 years after the implementing act if that is later. Filling materials count as empty space.",
  },
  {
    date: "1 Jan 2030",
    title: "Recyclability performance grades",
    detail:
      "Recyclability performance grading applies from 1 Jan 2030, or two years after the delegated act if that is later.",
  },
];
