import { describe, expect, it } from "vitest";
import {
  BOARDS,
  CATEGORY_LABELS,
  STRUCTURES,
  defaultDieline,
  foldMatrices,
  getBoard,
  getStructure,
  transformPoint,
  type Dieline,
} from "../index";

const RING_SLEEVES = [
  "tri-sleeve",
  "square-sleeve",
  "pent-sleeve",
  "hex-sleeve",
  "hept-sleeve",
  "oct-sleeve",
  "nonagon-sleeve",
  "dec-sleeve",
  "cup-sleeve",
  "jar-sleeve",
  "bottle-band",
  "drum-band",
];

const TWO_PIECE = [
  "two-piece-mailer",
  "two-piece-shipper",
  "two-piece-tray",
  "rigid-lid",
  "rigid-shoulder-box",
  "rigid-collar-box",
];

function worldBBox(d: Dieline, include: (id: string) => boolean = () => true) {
  const matrices = foldMatrices(d, 1);
  let width = 0;
  let depth = 0;
  let height = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of d.panels) {
    if (!include(p.id)) continue;
    const mat = matrices.get(p.id)!;
    for (const [x, y] of p.polygon) {
      const [wx, wy, wz] = transformPoint(mat, x, y, p.lift);
      minX = Math.min(minX, wx);
      maxX = Math.max(maxX, wx);
      minY = Math.min(minY, wy);
      maxY = Math.max(maxY, wy);
      minZ = Math.min(minZ, wz);
      maxZ = Math.max(maxZ, wz);
    }
  }
  width = maxX - minX;
  depth = maxY - minY;
  height = maxZ - minZ;
  return { width, depth, height, minX, maxX, minY, maxY, minZ, maxZ };
}

describe("expanded catalog", () => {
  it("ships 156 unique structures across 14 families", () => {
    expect(STRUCTURES).toHaveLength(156);
    expect(new Set(STRUCTURES.map((s) => s.id)).size).toBe(156);
    expect(new Set(STRUCTURES.map((s) => s.code)).size).toBe(156);
    const families = new Set(STRUCTURES.map((s) => s.category));
    expect(families.size).toBe(14);
    expect(families.has("custom")).toBe(false);
    expect(Object.keys(CATEGORY_LABELS)).toHaveLength(15);
  });

  it("ships 32 boards across carton, corrugated and rigid stock", () => {
    expect(BOARDS).toHaveLength(32);
    expect(new Set(BOARDS.map((b) => b.id)).size).toBe(32);
    for (const kind of ["carton", "corrugated", "rigid"] as const) {
      expect(BOARDS.filter((b) => b.kind === kind).length).toBeGreaterThanOrEqual(3);
    }
    for (const board of BOARDS) {
      expect(board.caliper).toBeGreaterThan(0);
      expect(board.name.length).toBeGreaterThan(2);
      expect(board.note.length).toBeGreaterThan(8);
    }
    expect(getBoard("missing-board").id).toBe("e-flute-white");
  });

  it("every structure has valid metadata and board references", () => {
    const boardIds = new Set(BOARDS.map((b) => b.id));
    for (const s of STRUCTURES) {
      expect(s.name.length).toBeGreaterThan(2);
      expect(s.code).toMatch(/[A-Z]{2,}/);
      expect(s.blurb.length).toBeGreaterThan(20);
      expect(CATEGORY_LABELS[s.category]).toBeTruthy();
      expect(s.materials.length).toBeGreaterThanOrEqual(3);
      for (const id of s.materials) expect(boardIds.has(id)).toBe(true);
      for (const key of ["L", "W", "H"] as const) {
        const spec = s.dims[key];
        expect(spec.label.length).toBeGreaterThan(1);
        expect(spec.min).toBeGreaterThan(0);
        expect(spec.min).toBeLessThan(spec.default);
        expect(spec.default).toBeLessThanOrEqual(spec.max);
      }
    }
    for (const category of Object.keys(CATEGORY_LABELS)) {
      if (category === "custom") continue;
      expect(STRUCTURES.some((s) => s.category === category)).toBe(true);
    }
  });
});

describe("new family geometry", () => {
  it("pyramid folds to its base footprint at full height", () => {
    const structure = getStructure("pyramid-box")!;
    const d = defaultDieline(structure);
    const { L, W, H } = structure.dims;
    const box = worldBBox(d);
    expect(box.width).toBeCloseTo(L.default, 0);
    expect(box.depth).toBeCloseTo(W.default, 0);
    expect(box.height).toBeCloseTo(H.default, 0);
    expect(d.panels).toHaveLength(5);
  });

  it("tent card rises above half its panel height", () => {
    const structure = getStructure("tent-card")!;
    const d = defaultDieline(structure);
    expect(d.panels).toHaveLength(3);
    const box = worldBBox(d);
    expect(box.height).toBeGreaterThan(structure.dims.H.default * 0.5);
    expect(box.width).toBeCloseTo(structure.dims.L.default, 0);
  });

  it.each(RING_SLEEVES)("%s turns through a full 360 degrees", (id) => {
    const structure = getStructure(id)!;
    expect(structure).toBeDefined();
    const d = defaultDieline(structure);
    const creasePanels = d.panels.filter((p) => p.hinge);
    expect(creasePanels.length).toBeGreaterThanOrEqual(3);
    const turn = creasePanels.reduce((sum, p) => sum + p.foldDeg, 0);
    expect(turn).toBeCloseTo(360, 5);
    const box = worldBBox(d);
    expect(Number.isFinite(box.height)).toBe(true);
    expect(box.maxZ).toBeGreaterThan(0.1);
  });

  it.each(TWO_PIECE)("%s lid clears the base tray", (id) => {
    const structure = getStructure(id)!;
    expect(structure).toBeDefined();
    const d = defaultDieline(structure);
    const base = worldBBox(d, (pid) => pid.startsWith("base-"));
    const lid = worldBBox(d, (pid) => pid.startsWith("lid-"));
    expect(lid.width).toBeGreaterThan(base.width);
    expect(lid.depth).toBeGreaterThan(base.depth);
    expect(lid.minZ).toBeGreaterThan(0);
    expect(lid.maxZ).toBeGreaterThan(base.maxZ);
  });
});

describe.each(STRUCTURES.map((s) => [s.id, s] as const))("build %s across its range", (_id, structure) => {
  it("builds valid dielines at minimum and maximum dimensions", () => {
    for (const bound of ["min", "max"] as const) {
      const dims = {
        L: structure.dims.L[bound],
        W: structure.dims.W[bound],
        H: structure.dims.H[bound],
      };
      const d = structure.build({ ...dims, board: getBoard(structure.materials[0]) });
      expect(d.dims).toEqual(dims);
      expect(d.outline.length).toBeGreaterThanOrEqual(1);
      expect(d.bbox.width).toBeGreaterThan(0);
      expect(d.bbox.height).toBeGreaterThan(0);
      expect(d.stats.blankAreaMm2).toBeGreaterThan(0);
      expect(d.stats.knifeMm).toBeGreaterThan(0);
      expect(Number.isFinite(d.stats.creaseMm)).toBe(true);
      expect(new Set(d.panels.map((p) => p.id)).size).toBe(d.panels.length);
      const ids = new Set(d.panels.map((p) => p.id));
      for (const panel of d.panels) {
        if (panel.parent !== null) expect(ids.has(panel.parent)).toBe(true);
      }
      for (const root of d.roots) expect(ids.has(root.panelId)).toBe(true);
      const matrices = foldMatrices(d, 1);
      for (const panel of d.panels) {
        const mat = matrices.get(panel.id)!;
        for (const value of mat) expect(Number.isFinite(value)).toBe(true);
      }
    }
  });
});
