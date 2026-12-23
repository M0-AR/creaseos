import { describe, expect, it } from "vitest";
import {
  EMPTY_SPACE_THRESHOLD_PCT,
  UK_EPR_FEES_2026_27,
  boxVolumeMl,
  calculateEmptySpace,
  calculateEprFee,
  eprMaterial,
  PPWR_MILESTONES,
} from "../compliance";

describe("UK EPR fee estimator", () => {
  it("uses the confirmed 2026 to 2027 rates and major-material defaults", () => {
    expect(UK_EPR_FEES_2026_27).toHaveLength(8);
    expect(eprMaterial("plastic").majorityRating).toBe("red");
    expect(eprMaterial("paper-and-card").majorityRating).toBe("green");
    expect(eprMaterial("plastic").fees).toEqual({ green: 467, amber: 505, red: 606 });
    expect(eprMaterial("paper-and-card").fees).toEqual({ green: 199, amber: 215, red: 258 });
  });

  it("calculates annual and per-pack fees for one tonne of plastic", () => {
    const r = calculateEprFee({ material: "plastic", rating: "amber", weightGramsPerPack: 100, annualUnits: 10_000 });
    expect(r.issues).toEqual([]);
    expect(r.feePerTonneGbp).toBe(505);
    expect(r.totalWeightKg).toBe(1000);
    expect(r.totalWeightTonnes).toBe(1);
    expect(r.annualFeeGbp).toBe(505);
    expect(r.feePerPackGbp).toBeCloseTo(0.0505, 6);
  });

  it("applies the selected RAM rating", () => {
    const green = calculateEprFee({ material: "paper-and-card", rating: "green", weightGramsPerPack: 35, annualUnits: 10_000 });
    const red = calculateEprFee({ material: "paper-and-card", rating: "red", weightGramsPerPack: 35, annualUnits: 10_000 });
    expect(green.feePerTonneGbp).toBe(199);
    expect(red.feePerTonneGbp).toBe(258);
    expect(red.annualFeeGbp!).toBeGreaterThan(green.annualFeeGbp!);
  });

  it("defaults to the current majority rating", () => {
    const r = calculateEprFee({ material: "glass", weightGramsPerPack: 500, annualUnits: 2000 });
    expect(r.rating).toBe("green");
    expect(r.feePerTonneGbp).toBe(192);
  });

  it("rejects non-positive weights and unit counts", () => {
    const r = calculateEprFee({ material: "wood", weightGramsPerPack: 0, annualUnits: -5 });
    expect(r.issues).toHaveLength(2);
    expect(r.annualFeeGbp).toBeNull();
  });
});

describe("PPWR empty-space check", () => {
  it("computes box volume", () => {
    expect(boxVolumeMl({ lengthMm: 100, widthMm: 100, heightMm: 100 })).toBe(1000);
    expect(boxVolumeMl({ lengthMm: 0, widthMm: 100, heightMm: 100 })).toBeNull();
  });

  it("passes grouped/transport/e-commerce packaging at or under 50%", () => {
    const r = calculateEmptySpace({
      packagingUse: "outer",
      outerBox: { lengthMm: 300, widthMm: 200, heightMm: 100 },
      contentsBox: { lengthMm: 300, widthMm: 200, heightMm: 50 },
    });
    expect(r.outerVolumeMl).toBe(6000);
    expect(r.contentsVolumeMl).toBe(3000);
    expect(r.emptySpaceRatioPct).toBeCloseTo(50, 6);
    expect(r.thresholdPct).toBe(EMPTY_SPACE_THRESHOLD_PCT);
    expect(r.status).toBe("within-limit");
  });

  it("flags outer packaging above 50%", () => {
    const r = calculateEmptySpace({
      packagingUse: "outer",
      outerBox: { lengthMm: 300, widthMm: 200, heightMm: 100 },
      contentsBox: { lengthMm: 280, widthMm: 180, heightMm: 50 },
    });
    expect(r.emptySpaceRatioPct).toBeGreaterThan(50);
    expect(r.status).toBe("over-limit");
  });

  it("treats sales packaging as a minimise duty with no threshold", () => {
    const r = calculateEmptySpace({
      packagingUse: "sales",
      outerBox: { lengthMm: 100, widthMm: 100, heightMm: 100 },
      contentsBox: { lengthMm: 50, widthMm: 50, heightMm: 50 },
    });
    expect(r.emptySpaceRatioPct).toBeCloseTo(87.5, 6);
    expect(r.thresholdPct).toBeNull();
    expect(r.status).toBe("minimise");
  });

  it("rejects contents larger than the pack and invalid dimensions", () => {
    expect(
      calculateEmptySpace({
        packagingUse: "outer",
        outerBox: { lengthMm: 100, widthMm: 100, heightMm: 100 },
        contentsBox: { lengthMm: 200, widthMm: 100, heightMm: 100 },
      }).status,
    ).toBe("invalid");
    expect(
      calculateEmptySpace({
        packagingUse: "outer",
        outerBox: { lengthMm: 100, widthMm: 0, heightMm: 100 },
        contentsBox: { lengthMm: 50, widthMm: 50, heightMm: 50 },
      }).issues[0],
    ).toMatch(/outer length/);
  });

  it("lists the verified PPWR milestone dates", () => {
    expect(PPWR_MILESTONES.map((m) => m.date)).toEqual([
      "12 Aug 2026",
      "12 Feb 2028",
      "12 Aug 2028",
      "12 Feb 2029",
      "1 Jan 2030",
      "1 Jan 2030",
    ]);
  });
});
