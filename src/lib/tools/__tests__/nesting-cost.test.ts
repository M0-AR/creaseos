import { describe, expect, it } from "vitest";
import {
  blanksPerSheet,
  defaultSheetSpec,
  fitsWithoutRotation,
  layoutBlank,
  sheetsNeeded,
  type SheetSpec,
} from "../nesting";
import {
  calculateCost,
  defaultCostInput,
  formatMoney,
  requiredBlanks,
  type CostInput,
} from "../cost";

const sheet: SheetSpec = {
  width: 707,
  height: 500,
  gripper: 10,
  tail: 10,
  sides: 5,
  gutter: 6,
  allowRotate: true,
  commonLine: false,
};

describe("sheet nesting", () => {
  it("finds the best grid and records placements", () => {
    const layout = layoutBlank(300, 200, sheet);
    expect(layout.perSheet).toBe(4);
    expect(layout.cols).toBe(2);
    expect(layout.rows).toBe(2);
    expect(layout.rotated).toBe(false);
    expect(layout.mode).toBe("straight");
    expect(layout.usableWidth).toBe(697);
    expect(layout.usableHeight).toBe(480);
    expect(layout.usedWidth).toBe(606);
    expect(layout.usedHeight).toBe(406);
    expect(layout.placements[0]).toMatchObject({ x: 5, y: 10, rotated: false });
    expect(layout.placements[1]).toMatchObject({ x: 311, y: 10 });
    expect(layout.placements[2]).toMatchObject({ x: 5, y: 216 });
    expect(layout.grainWarning).toBe(false);
  });

  it("rotates the blank when it gives more ups, or when only rotation fits", () => {
    const tall = layoutBlank(200, 600, sheet);
    expect(tall.perSheet).toBe(2);
    expect(tall.rotated).toBe(true);
    expect(tall.cols).toBe(1);
    expect(tall.rows).toBe(2);
    expect(tall.placements.every((p) => p.rotated)).toBe(true);

    const grainOnly = { ...sheet, allowRotate: false };
    expect(blanksPerSheet(200, 600, grainOnly)).toBe(0);
    expect(blanksPerSheet(200, 600, sheet, false)).toBe(0);
    expect(blanksPerSheet(300, 200, grainOnly)).toBe(4);
  });

  it("supports common-line cutting with no gutter", () => {
    const cl = { ...sheet, commonLine: true };
    const layout = layoutBlank(300, 200, cl);
    expect(layout.perSheet).toBe(4);
    expect(layout.placements[1].x).toBe(305);
    expect(layout.usedWidth).toBe(600);
    const withGutter = { ...cl, commonLine: false, gutter: 0 };
    expect(layoutBlank(300, 200, withGutter).placements[1].x).toBe(305);
  });

  it("alternates placements in reversed mode", () => {
    const layout = layoutBlank(300, 200, sheet, "reversed");
    expect(layout.mode).toBe("reversed");
    expect(layout.perSheet).toBe(4);
    expect(layout.placements.map((p) => p.reversed)).toEqual([false, true, true, false]);
  });

  it("reports blanks that do not fit", () => {
    const layout = layoutBlank(900, 200, sheet);
    expect(layout.fits).toBe(false);
    expect(layout.perSheet).toBe(0);
    expect(sheetsNeeded(100, 0)).toBeNull();
    expect(fitsWithoutRotation(300, 200, sheet)).toBe(true);
    expect(fitsWithoutRotation(700, 200, sheet)).toBe(false);
    expect(fitsWithoutRotation(200, 600, sheet)).toBe(false);
    expect(blanksPerSheet(0, 200, sheet)).toBe(0);
  });

  it("counts sheets and exposes press presets", () => {
    expect(sheetsNeeded(437, 2)).toBe(219);
    expect(sheetsNeeded(437, 4)).toBe(110);
    expect(defaultSheetSpec().width).toBe(707);
  });
});

describe("packaging cost calculator", () => {
  it("adds the spoilage allowance to the blanks required", () => {
    expect(requiredBlanks(437, 7.5)).toBe(470);
    expect(requiredBlanks(100, 10)).toBe(110);
    expect(requiredBlanks(200, 10)).toBe(220);
    expect(requiredBlanks(437, 0)).toBe(437);
    expect(requiredBlanks(0, 10)).toBe(0);
  });

  const priced: CostInput = {
    ...defaultCostInput(),
    parts: [
      { name: "Base", width: 300, height: 200, stockPerSheet: 1.2 },
      { name: "Lid", width: 300, height: 200, stockPerSheet: 1.4, ruleLengthM: 1.6 },
    ],
    setupPerLayout: 45,
    pressPerSheet: 0.85,
    toolingPerMetre: 18,
  };

  it("prices stock, setup, press and tooling per part", () => {
    const res = calculateCost(priced);
    expect(res.complete).toBe(true);
    const [base, lid] = res.parts;
    expect(base.ups).toBe(4);
    expect(base.required).toBe(470);
    expect(base.sheets).toBe(118);
    expect(base.stock).toBeCloseTo(118 * 1.2, 6);
    expect(base.setup).toBe(45);
    expect(base.press).toBeCloseTo(118 * 0.85, 6);
    expect(base.ruleLengthM).toBeCloseTo(1.0, 6);
    expect(base.tooling).toBeCloseTo(18, 6);
    expect(base.subtotal).toBeCloseTo(118 * 1.2 + 45 + 118 * 0.85 + 18, 6);
    expect(lid.sheets).toBe(118);
    expect(lid.ruleLengthM).toBe(1.6);
    expect(lid.tooling).toBeCloseTo(28.8, 6);
    const expectedTotal = base.subtotal! + lid.subtotal!;
    expect(res.totals.total).toBeCloseTo(expectedTotal, 6);
    expect(res.perPack).toBeCloseTo(expectedTotal / 437, 6);
    expect(res.perPart[0] + res.perPart[1]).toBeCloseTo(res.perPack!, 6);
    expect(res.missing).toEqual([]);
  });

  it("waits for prices without inventing zeros", () => {
    const res = calculateCost(defaultCostInput());
    expect(res.complete).toBe(false);
    expect(res.totals.total).toBeNull();
    expect(res.perPack).toBeNull();
    expect(res.missing).toContain("setup per layout");
    expect(res.missing).toContain("press cost per sheet");
    expect(res.missing).toContain("tooling cost per metre");
    expect(res.missing).toContain("Base stock per sheet");
    expect(res.missing).toContain("Lid stock per sheet");
    expect(formatMoney(null)).toBe("Waiting for prices");
    expect(formatMoney(12.5)).toBe("$12.50");
    expect(formatMoney(0.004)).toBe("$0.0040");
  });

  it("accepts known zero prices and reports a known subtotal", () => {
    const res = calculateCost({
      ...priced,
      setupPerLayout: 0,
      pressPerSheet: 0,
      toolingPerMetre: 0,
      parts: [{ name: "Base", width: 300, height: 200, stockPerSheet: 0 }],
    });
    expect(res.complete).toBe(true);
    expect(res.totals.total).toBe(0);
    expect(formatMoney(res.totals.total)).toBe("$0.00");

    const partial = calculateCost({
      ...priced,
      parts: [{ name: "Base", width: 300, height: 200, stockPerSheet: null }],
    });
    expect(partial.complete).toBe(false);
    expect(partial.totals.knownSubtotal).toBeCloseTo(45 + 118 * 0.85 + 18, 6);
  });

  it("flags blanks that cannot fit and missing quantity", () => {
    const res = calculateCost({
      ...priced,
      parts: [{ name: "Huge", width: 1200, height: 900, stockPerSheet: 1 }],
    });
    expect(res.complete).toBe(false);
    expect(res.parts[0].errors[0]).toMatch(/does not fit/);
    expect(res.parts[0].sheets).toBe(0);
    const noQty = calculateCost({ ...priced, quantity: 0 });
    expect(noQty.complete).toBe(false);
    expect(noQty.warnings.length).toBeGreaterThan(0);
  });
});
