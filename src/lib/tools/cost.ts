import { layoutBlank, type LayoutResult, type SheetSpec } from "./nesting";

export interface CostPartInput {
  name: string;
  width: number;
  height: number;
  /** Stock cost of one full press sheet. null = price not known yet. */
  stockPerSheet: number | null;
  /** Unique rule length for one layout in metres. Defaults to the blank perimeter. */
  ruleLengthM?: number;
}

export interface CostInput {
  sheet: SheetSpec;
  quantity: number;
  oversPercent: number;
  parts: CostPartInput[];
  setupPerLayout: number | null;
  pressPerSheet: number | null;
  toolingPerMetre: number | null;
}

export interface CostPartResult {
  name: string;
  required: number;
  ups: number;
  rotated: boolean;
  sheets: number;
  layout: LayoutResult;
  stock: number | null;
  setup: number | null;
  press: number | null;
  tooling: number | null;
  ruleLengthM: number;
  subtotal: number | null;
  knownSubtotal: number;
  errors: string[];
}

export interface CostTotals {
  stock: number | null;
  setup: number | null;
  press: number | null;
  tooling: number | null;
  total: number | null;
  knownSubtotal: number;
}

export interface CostResult {
  parts: CostPartResult[];
  totals: CostTotals;
  perPack: number | null;
  perPart: number[];
  complete: boolean;
  missing: string[];
  warnings: string[];
}

export function defaultCostInput(): CostInput {
  return {
    sheet: {
      width: 707,
      height: 500,
      gripper: 10,
      tail: 10,
      sides: 5,
      gutter: 6,
      allowRotate: true,
      commonLine: false,
    },
    quantity: 437,
    oversPercent: 7.5,
    parts: [
      { name: "Base", width: 392, height: 356, stockPerSheet: null },
      { name: "Lid", width: 398, height: 362, stockPerSheet: null },
    ],
    setupPerLayout: null,
    pressPerSheet: null,
    toolingPerMetre: null,
  };
}

export function requiredBlanks(quantity: number, oversPercent: number): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  const overs = Number.isFinite(oversPercent) && oversPercent > 0 ? oversPercent : 0;
  return Math.ceil(quantity * (1 + overs / 100) - 1e-9);
}

function sumOrNull(values: (number | null)[]): number | null {
  let total = 0;
  for (const v of values) {
    if (v === null || !Number.isFinite(v)) return null;
    total += v;
  }
  return total;
}

export function calculateCost(input: CostInput): CostResult {
  const { sheet, quantity, oversPercent, parts } = input;
  const warnings: string[] = [];
  const missing = new Set<string>();
  const required = requiredBlanks(quantity, oversPercent);
  if (!Number.isFinite(quantity) || quantity <= 0) warnings.push("Enter the number of finished packs you need.");
  if (parts.length === 0) warnings.push("Add at least one part to the layout.");

  const setupRate = validRate(input.setupPerLayout);
  const pressRate = validRate(input.pressPerSheet);
  const toolingRate = validRate(input.toolingPerMetre);
  if (setupRate === null) missing.add("setup per layout");
  if (pressRate === null) missing.add("press cost per sheet");
  if (toolingRate === null) missing.add("tooling cost per metre");

  const partResults: CostPartResult[] = parts.map((part) => {
    const errors: string[] = [];
    const layout = layoutBlank(part.width, part.height, sheet, "auto");
    const ups = layout.perSheet;
    const sheets = ups > 0 ? Math.ceil(required / ups) : 0;
    if (part.width <= 0 || part.height <= 0) errors.push(`${part.name}: enter the blank size.`);
    if (ups === 0) errors.push(`${part.name}: the blank does not fit on this sheet.`);
    if (layout.grainWarning) warnings.push(`${part.name}: rotated against the grain direction.`);
    const ruleLengthM =
      part.ruleLengthM !== undefined && Number.isFinite(part.ruleLengthM) && part.ruleLengthM > 0
        ? part.ruleLengthM
        : (2 * (part.width + part.height)) / 1000;
    const valid = ups > 0 && part.width > 0 && part.height > 0 && required > 0;
    const stockRate = validRate(part.stockPerSheet);
    if (stockRate === null) missing.add(`${part.name} stock per sheet`);
    const stock = valid ? (stockRate === null ? null : sheets * stockRate) : null;
    const setup = valid ? (setupRate === null ? null : setupRate) : null;
    const press = valid ? (pressRate === null ? null : sheets * pressRate) : null;
    const tooling = valid ? (toolingRate === null ? null : ruleLengthM * toolingRate) : null;
    const subtotal = valid ? sumOrNull([stock, setup, press, tooling]) : null;
    const knownParts = [stock, setup, press, tooling].filter((v): v is number => v !== null);
    return {
      name: part.name,
      required,
      ups,
      rotated: layout.rotated,
      sheets,
      layout,
      stock,
      setup,
      press,
      tooling,
      ruleLengthM,
      subtotal,
      knownSubtotal: knownParts.reduce((a, b) => a + b, 0),
      errors,
    };
  });

  const validParts = partResults.filter((p) => p.errors.length === 0);
  const allValid = validParts.length === partResults.length && partResults.length > 0 && required > 0;
  const totals: CostTotals = {
    stock: allValid ? sumOrNull(partResults.map((p) => p.stock)) : null,
    setup: allValid ? sumOrNull(partResults.map((p) => p.setup)) : null,
    press: allValid ? sumOrNull(partResults.map((p) => p.press)) : null,
    tooling: allValid ? sumOrNull(partResults.map((p) => p.tooling)) : null,
    total: allValid ? sumOrNull(partResults.map((p) => p.subtotal)) : null,
    knownSubtotal: partResults.reduce((a, p) => a + p.knownSubtotal, 0),
  };
  const complete = totals.total !== null;
  const perPack = complete && totals.total !== null && quantity > 0 ? totals.total / quantity : null;
  const perPart = partResults.map((p) =>
    p.errors.length === 0 && p.subtotal !== null && quantity > 0 ? p.subtotal / quantity : 0,
  );
  return {
    parts: partResults,
    totals,
    perPack,
    perPart,
    complete,
    missing: [...missing],
    warnings,
  };
}

function validRate(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

export function formatMoney(value: number | null, currency = "$"): string {
  if (value === null || !Number.isFinite(value)) return "Waiting for prices";
  const abs = Math.abs(value);
  const digits = abs > 0 && abs < 0.01 ? 4 : 2;
  return `${value < 0 ? "-" : ""}${currency}${abs.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function formatNumber(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
