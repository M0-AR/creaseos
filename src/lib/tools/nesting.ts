export interface SheetSpec {
  width: number;
  height: number;
  gripper: number;
  tail: number;
  sides: number;
  gutter: number;
  allowRotate: boolean;
  commonLine: boolean;
}

export function defaultSheetSpec(): SheetSpec {
  return {
    width: 707,
    height: 500,
    gripper: 10,
    tail: 10,
    sides: 5,
    gutter: 6,
    allowRotate: true,
    commonLine: false,
  };
}

export const PRESS_SHEETS: { id: string; name: string; width: number; height: number }[] = [
  { id: "sra3", name: "SRA3 (450 × 320 mm)", width: 450, height: 320 },
  { id: "b3", name: "B3 (500 × 353 mm)", width: 500, height: 353 },
  { id: "b2", name: "B2 (707 × 500 mm)", width: 707, height: 500 },
  { id: "b1", name: "B1 (1000 × 707 mm)", width: 1000, height: 707 },
  { id: "a1", name: "A1 (841 × 594 mm)", width: 841, height: 594 },
];

export interface Placement {
  x: number;
  y: number;
  rotated: boolean;
  reversed: boolean;
}

export interface LayoutResult {
  mode: "straight" | "reversed";
  rotated: boolean;
  cols: number;
  rows: number;
  perSheet: number;
  placements: Placement[];
  usedWidth: number;
  usedHeight: number;
  usableWidth: number;
  usableHeight: number;
  fits: boolean;
  grainWarning: boolean;
  blankWidth: number;
  blankHeight: number;
}

export function blanksPerSheet(blankW: number, blankH: number, sheet: SheetSpec, allowRotate = sheet.allowRotate): number {
  return layoutBlank(blankW, blankH, sheet, allowRotate ? "auto" : "straight").perSheet;
}

function layoutOrientation(
  blankW: number,
  blankH: number,
  sheet: SheetSpec,
  rotated: boolean,
  mode: "straight" | "reversed",
): LayoutResult {
  const w = rotated ? blankH : blankW;
  const h = rotated ? blankW : blankH;
  const gap = sheet.commonLine ? 0 : Math.max(0, sheet.gutter);
  const usableWidth = sheet.width - 2 * sheet.sides;
  const usableHeight = sheet.height - sheet.gripper - sheet.tail;
  const cols = w > 0 && usableWidth >= w ? Math.floor((usableWidth + gap) / (w + gap)) : 0;
  const rows = h > 0 && usableHeight >= h ? Math.floor((usableHeight + gap) / (h + gap)) : 0;
  const placements: Placement[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      placements.push({
        x: sheet.sides + c * (w + gap),
        y: sheet.gripper + r * (h + gap),
        rotated,
        reversed: mode === "reversed" && (r + c) % 2 === 1,
      });
    }
  }
  return {
    mode,
    rotated,
    cols,
    rows,
    perSheet: cols * rows,
    placements,
    usedWidth: cols > 0 ? cols * w + (cols - 1) * gap : 0,
    usedHeight: rows > 0 ? rows * h + (rows - 1) * gap : 0,
    usableWidth,
    usableHeight,
    fits: cols * rows > 0,
    grainWarning: rotated && !sheet.allowRotate,
    blankWidth: blankW,
    blankHeight: blankH,
  };
}

export function layoutBlank(
  blankW: number,
  blankH: number,
  sheet: SheetSpec,
  mode: "auto" | "straight" | "reversed" = "auto",
): LayoutResult {
  if (mode === "straight") return layoutOrientation(blankW, blankH, sheet, false, "straight");
  if (mode === "reversed") {
    if (sheet.allowRotate) {
      const r = layoutOrientation(blankW, blankH, sheet, true, "reversed");
      const s = layoutOrientation(blankW, blankH, sheet, false, "reversed");
      return r.perSheet > s.perSheet ? r : s;
    }
    return layoutOrientation(blankW, blankH, sheet, false, "reversed");
  }
  const options = [layoutOrientation(blankW, blankH, sheet, false, "straight")];
  if (sheet.allowRotate) {
    options.push(layoutOrientation(blankW, blankH, sheet, true, "straight"));
    options.push(layoutOrientation(blankW, blankH, sheet, true, "reversed"));
  }
  // Prefer the highest count, then non-rotated, then straight.
  options.sort((a, b) => {
    if (b.perSheet !== a.perSheet) return b.perSheet - a.perSheet;
    if (a.rotated !== b.rotated) return a.rotated ? 1 : -1;
    if (a.mode !== b.mode) return a.mode === "straight" ? -1 : 1;
    return 0;
  });
  return options[0];
}

export function sheetsNeeded(quantity: number, perSheet: number): number | null {
  if (!Number.isFinite(quantity) || quantity <= 0 || perSheet <= 0) return null;
  return Math.ceil(quantity / perSheet);
}

export function fitsWithoutRotation(blankW: number, blankH: number, sheet: SheetSpec): boolean {
  return (
    blankW > 0 &&
    blankH > 0 &&
    blankW <= sheet.width - 2 * sheet.sides &&
    blankH <= sheet.height - sheet.gripper - sheet.tail
  );
}
