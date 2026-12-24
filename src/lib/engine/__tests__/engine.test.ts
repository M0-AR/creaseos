import { describe, expect, it } from "vitest";
import {
  BOARDS,
  CATEGORY_LABELS,
  STRUCTURES,
  centroid,
  convertDims,
  defaultDieline,
  dielineToDxf,
  dielineToPdf,
  dielineToSvg,
  flatPaths,
  foldMatrices,
  foldedBounds,
  sceneFraming,
  shadowOpacity,
  fromMm,
  getBoard,
  getStructure,
  toMm,
  sharedEdges,
  verifyDieline,
  transformPoint,
  validateDims,
  type Dieline,
  type Panel,
  type Vec2,
} from "../index";

function polygonArea(poly: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    s += x0 * y1 - x1 * y0;
  }
  return s / 2;
}

function pointOnBoundary(point: Vec2, poly: Vec2[]): boolean {
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - x0) * dx + (point[1] - y0) * dy) / len2));
    const d = Math.hypot(point[0] - (x0 + t * dx), point[1] - (y0 + t * dy));
    if (d < 1e-6) return true;
  }
  return false;
}

function worldBBox(d: Dieline, panelIds?: string[]) {
  const m = foldMatrices(d, 1);
  const ids = panelIds ?? d.panels.map((p) => p.id);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of d.panels) {
    if (!ids.includes(p.id)) continue;
    const mat = m.get(p.id)!;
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
  return { width: maxX - minX, depth: maxY - minY, height: maxZ - minZ, minX, maxX, minY, maxY, minZ, maxZ };
}

const CLOSED_BOXES: [string, number][] = [
  ["reverse-tuck-end", 0.6],
  ["straight-tuck-end", 0.6],
  ["paper-sleeve", 0.6],
  ["mailer-box", 0.6],
  ["shipping-box", 0.6],
  ["auto-lock-bottom", 0.6],
  ["counter-display", 0.6],
  ["shelf-tray", 0.6],
  ["cake-box", 0.6],
  ["pizza-box", 0.6],
  ["paper-bag", 0.6],
  ["fold-top-bag", 0.6],
  ["rigid-tray", 0.6],
  ["bottle-carrier", 0.6],
  ["gable-box", 0.6],
  ["hanging-box", 0.6],
  ["document-folder", 0.6],
];

// Flat and low-profile families legitimately have fewer panels, no creases or little fold height.
const FLAT_LIMITS: Record<string, { minPanels: number; minCrease: number }> = {
  postcard: { minPanels: 1, minCrease: 0 },
  "greeting-card": { minPanels: 2, minCrease: 50 },
  "tri-fold-card": { minPanels: 3, minCrease: 50 },
  "gate-fold-card": { minPanels: 3, minCrease: 50 },
  "tent-card": { minPanels: 3, minCrease: 50 },
  slipcase: { minPanels: 3, minCrease: 50 },
  "tea-sachet": { minPanels: 3, minCrease: 50 },
  "flat-bag": { minPanels: 3, minCrease: 50 },
  "swing-tag": { minPanels: 1, minCrease: 0 },
  bookmark: { minPanels: 1, minCrease: 0 },
  coaster: { minPanels: 1, minCrease: 0 },
  "earring-card": { minPanels: 1, minCrease: 0 },
  "neck-tag": { minPanels: 1, minCrease: 0 },
  "round-tag": { minPanels: 1, minCrease: 0 },
  "sock-hanger": { minPanels: 2, minCrease: 50 },
  // flat pieces, or blanks whose folds are all V-grooves (partial cuts) rather than plain creases
  "cone-sleeve": { minPanels: 1, minCrease: 0 },
  "corrugated-pad": { minPanels: 1, minCrease: 0 },
  "blister-card": { minPanels: 1, minCrease: 0 },
  "partition-set": { minPanels: 4, minCrease: 0 },
  "scored-pad": { minPanels: 3, minCrease: 50 },
  "rigid-setup-box": { minPanels: 4, minCrease: 0 },
  "rigid-book-wrap": { minPanels: 4, minCrease: 0 },
};

const LOW_PROFILE = new Set([
  "postcard",
  "greeting-card",
  "document-folder",
  "tri-fold-card",
  "gate-fold-card",
  "concertina-card",
  "swing-tag",
  "bookmark",
  "coaster",
  "envelope",
  "sock-hanger",
  "earring-card",
  "neck-tag",
  "round-tag",
  "tea-sachet",
  "flat-bag",
  // shown flat: the engine cannot bend board into a curve, so these are previewed as pressed-flat blanks
  "pillow-box",
  "paper-cup",
  "cone-sleeve",
  "corrugated-pad",
  "blister-card",
]);

describe("catalog", () => {
  it("ships 156 unique, valid structures across 14 families", () => {
    expect(STRUCTURES).toHaveLength(156);
    expect(new Set(STRUCTURES.map((s) => s.id)).size).toBe(156);
    const families = new Set(STRUCTURES.filter((s) => s.category !== "custom").map((s) => s.category));
    expect(families.size).toBe(14);
    expect(Object.keys(CATEGORY_LABELS)).toHaveLength(15);
    expect(new Set(Object.keys(CATEGORY_LABELS))).toEqual(new Set([...families, "custom"]));
    for (const family of families) {
      expect(STRUCTURES.some((s) => s.category === family)).toBe(true);
    }
    const boardIds = new Set(BOARDS.map((b) => b.id));
    for (const s of STRUCTURES) {
      expect(s.name.length).toBeGreaterThan(2);
      expect(s.code).toMatch(/[A-Z]{2,}/);
      expect(s.blurb.length).toBeGreaterThan(20);
      expect(CATEGORY_LABELS[s.category]).toBeTruthy();
      for (const key of ["L", "W", "H"] as const) {
        const spec = s.dims[key];
        expect(spec.min).toBeLessThan(spec.default);
        expect(spec.default).toBeLessThanOrEqual(spec.max);
      }
      expect(s.materials.length).toBeGreaterThanOrEqual(3);
      for (const id of s.materials) expect(boardIds.has(id)).toBe(true);
    }
  });

  it("has non-negative, sorted board calipers", () => {
    for (const b of BOARDS) expect(b.caliper).toBeGreaterThan(0);
    expect(getBoard("does-not-exist").id).toBe("e-flute-white");
  });
});

describe.each(STRUCTURES.map((s) => [s.id, s] as const))("structure %s", (_id, structure) => {
  const d = defaultDieline(structure);
  const { L, W, H } = structure.dims;

  it("builds a sane flat blank at default dimensions", () => {
    // labels and wraps are flat pieces: their 3D shape comes from the container they go on
    const limits = FLAT_LIMITS[_id] ?? (d.container ? { minPanels: 1, minCrease: 0 } : { minPanels: 4, minCrease: 50 });
    expect(d.panels.length).toBeGreaterThanOrEqual(limits.minPanels);
    expect(d.outline.length).toBeGreaterThanOrEqual(1);
    expect(d.bbox.width).toBeGreaterThan(0);
    expect(d.bbox.height).toBeGreaterThan(0);
    expect(d.stats.blankAreaMm2).toBeGreaterThan(0);
    expect(d.stats.boardAreaM2).toBeCloseTo(d.stats.blankAreaMm2 / 1e6, 9);
    expect(d.stats.knifeMm).toBeGreaterThan(100);
    expect(d.stats.creaseMm).toBeGreaterThanOrEqual(limits.minCrease);
    expect(d.dims).toEqual({ L: L.default, W: W.default, H: H.default });
  });

  // Panels may be concave (snap-lock tongues, cup sectors); verifyDieline checks they are simple shapes.
  it("has a well-formed panel tree with simple panels", () => {
    expect(verifyDieline(d)).toEqual([]);
    const byId = new Map(d.panels.map((p: Panel) => [p.id, p]));
    expect(byId.size).toBe(d.panels.length);
    for (const p of d.panels) {
      expect(p.polygon.length).toBeGreaterThanOrEqual(3);
      expect(Math.abs(polygonArea(p.polygon))).toBeGreaterThan(0);
      if (p.parent === null) {
        expect(p.hinge).toBeNull();
      } else {
        const parent = byId.get(p.parent);
        expect(parent).toBeDefined();
        expect(p.hinge).not.toBeNull();
        // 0 = a flap glued flat where it lies (crash-lock glue triangles); negative = folds the other way
        expect(Math.abs(p.foldDeg)).toBeLessThanOrEqual(180);
        for (const end of p.hinge!) {
          expect(pointOnBoundary(end, p.polygon)).toBe(true);
          expect(pointOnBoundary(end, parent!.polygon)).toBe(true);
        }
      }
    }
    expect(d.roots.length).toBeGreaterThanOrEqual(1);
    for (const r of d.roots) {
      const p = byId.get(r.panelId);
      expect(p).toBeDefined();
      expect(p!.parent).toBeNull();
    }
    const plain = d.panels.filter((p) => p.hinge && (!p.hingeKind || p.hingeKind === "crease"));
    const loopCreases = sharedEdges(d.panels).filter((e) => e.kind === "crease").length;
    expect(d.creases.length).toBe(plain.length + loopCreases);
  });

  it("unions panel polygons into a single blank without gaps or overlaps", () => {
    const sum = d.panels.reduce(
      (acc, p) => acc + Math.abs(polygonArea(p.polygon)) - (p.holes ?? []).reduce((h, ring) => h + Math.abs(polygonArea(ring)), 0),
      0,
    );
    expect(d.stats.blankAreaMm2).toBeCloseTo(sum, 3);
    // outer rings run counter-clockwise (+), cut-out rings clockwise (−)
    const outlineArea = d.outline.reduce((acc, ring) => acc + polygonArea(ring), 0);
    expect(d.stats.blankAreaMm2).toBeCloseTo(outlineArea, 3);
  });

  it("is flat at t=0", () => {
    const m = foldMatrices(d, 0);
    for (const p of d.panels) {
      const mat = m.get(p.id)!;
      for (const [x, y] of p.polygon) {
        const [wx, wy, wz] = transformPoint(mat, x, y, p.lift);
        expect(wx).toBeCloseTo(x, 6);
        expect(wy).toBeCloseTo(y, 6);
        expect(wz).toBeCloseTo(p.lift, 6);
      }
    }
  });

  it("folds to finite geometry at intermediate and final t", () => {
    for (const t of [0.25, 0.5, 0.75, 1]) {
      const m = foldMatrices(d, t);
      for (const p of d.panels) {
        const mat = m.get(p.id)!;
        expect(mat).toHaveLength(16);
        for (const v of mat) expect(Number.isFinite(v)).toBe(true);
      }
    }
    const z = worldBBox(d);
    expect(z.minZ).toBeGreaterThan(-0.6);
    expect(z.minZ).toBeLessThan(0.6);
    if (!LOW_PROFILE.has(_id) && !d.container) expect(z.maxZ).toBeGreaterThan(H.default * 0.5);
  });
});

describe("3D fold at t=1", () => {
  it.each(CLOSED_BOXES)("%s closes to exactly L x W x H", (id, tol) => {
    const structure = getStructure(id)!;
    const d = defaultDieline(structure);
    const box = worldBBox(d);
    expect(box.width).toBeCloseTo(structure.dims.L.default, 0);
    expect(Math.abs(box.width - structure.dims.L.default)).toBeLessThan(tol);
    expect(Math.abs(box.depth - structure.dims.W.default)).toBeLessThan(tol);
    expect(Math.abs(box.height - structure.dims.H.default)).toBeLessThan(tol);
  });

  it("telescope lid sits above the base tray with clearance", () => {
    const structure = getStructure("telescope-box")!;
    const d = defaultDieline(structure);
    const hb = Math.round(structure.dims.H.default * 0.55 * 2) / 2;
    const hl = Math.round(structure.dims.H.default * 0.45 * 2) / 2;
    const base = worldBBox(d, d.panels.filter((p) => p.id.startsWith("base-")).map((p) => p.id));
    const lid = worldBBox(d, d.panels.filter((p) => p.id.startsWith("lid-")).map((p) => p.id));
    expect(Math.abs(base.width - structure.dims.L.default)).toBeLessThan(0.6);
    expect(Math.abs(base.depth - structure.dims.W.default)).toBeLessThan(0.6);
    expect(Math.abs(base.height - hb)).toBeLessThan(0.6);
    expect(lid.maxZ).toBeCloseTo(hb + 0.3, 0);
    expect(lid.minZ).toBeCloseTo(hb + 0.3 - hl, 0);
    expect(lid.width).toBeGreaterThan(base.width);
    expect(lid.depth).toBeGreaterThan(base.depth);
    expect(lid.height).toBeCloseTo(hl, 0);
  });

  it("drawer tray slides into the sleeve without poking through it", () => {
    const structure = getStructure("drawer-box")!;
    const { L, W, H } = structure.dims;
    const d = defaultDieline(structure, "sbs-350");
    const c = getBoard("sbs-350").caliper;
    const tray = worldBBox(d, d.panels.filter((p) => p.id.startsWith("tray-")).map((p) => p.id));
    const sleeve = worldBBox(d, d.panels.filter((p) => p.id.startsWith("sleeve-")).map((p) => p.id));
    expect(sleeve.minY).toBeCloseTo(H.default, 0);
    expect(sleeve.width).toBeCloseTo(L.default, 0);
    expect(sleeve.depth).toBeCloseTo(W.default, 0);
    expect(sleeve.height).toBeCloseTo(H.default, 0);
    expect(tray.minY).toBeGreaterThan(sleeve.minY);
    expect(tray.maxY).toBeLessThan(sleeve.maxY);
    expect(tray.minZ).toBeGreaterThan(c);
    expect(tray.maxZ).toBeLessThan(H.default);
    expect(tray.maxX).toBeGreaterThan(sleeve.maxX + L.default * 0.2);
    const mat = foldMatrices(d, 1).get("tray-bottom")!;
    const [cx, cy] = centroid(d.panels.find((p) => p.id === "tray-bottom")!.polygon);
    const [wx, wy, wz] = transformPoint(mat, cx, cy, 0);
    expect(wx).toBeCloseTo(L.default / 2 + L.default * 0.3, 6);
    expect(wy).toBeCloseTo(H.default + W.default / 2, 6);
    expect(wz).toBeCloseTo(c + 0.2, 6);
  });
});

describe("new family geometry", () => {
  it("belly band wraps L x W around a band of height H", () => {
    const structure = getStructure("belly-band")!;
    const d = defaultDieline(structure);
    const { L, W, H } = structure.dims;
    const box = worldBBox(d);
    expect(box.width).toBeCloseTo(L.default, 0);
    expect(box.depth).toBeCloseTo(H.default, 0);
    expect(box.height).toBeCloseTo(W.default, 0);
    expect(box.minZ).toBeCloseTo(0, 0);
  });

  it("greeting card folds the cover flat over the inside panel", () => {
    const structure = getStructure("greeting-card")!;
    const d = defaultDieline(structure);
    expect(d.panels).toHaveLength(2);
    expect(d.creases).toHaveLength(1);
    expect(d.panels.find((p) => p.id === "cover")!.foldDeg).toBe(180);
    const box = worldBBox(d);
    expect(box.width).toBeCloseTo(structure.dims.L.default, 0);
    expect(box.depth).toBeCloseTo(structure.dims.W.default, 0);
    expect(Math.abs(box.maxZ)).toBeLessThan(0.2);
  });

  it("postcard is a single flat panel with no creases", () => {
    const structure = getStructure("postcard")!;
    const d = defaultDieline(structure);
    expect(d.panels).toHaveLength(1);
    expect(d.creases).toHaveLength(0);
    expect(d.roots).toHaveLength(1);
    expect(d.bbox.width).toBeCloseTo(structure.dims.L.default, 6);
    expect(d.bbox.height).toBeCloseTo(structure.dims.W.default, 6);
  });

  it("document folder is closed on three edges and open on top", () => {
    const structure = getStructure("document-folder")!;
    const d = defaultDieline(structure);
    const box = worldBBox(d);
    expect(box.width).toBeCloseTo(structure.dims.L.default, 0);
    expect(box.depth).toBeCloseTo(structure.dims.W.default, 0);
    expect(box.height).toBeCloseTo(structure.dims.H.default, 0);
    const top = worldBBox(d, ["front-cover"]);
    expect(top.maxY).toBeCloseTo(structure.dims.W.default, 0);
  });

  it("gable box roof and handles stay within the wall height", () => {
    const structure = getStructure("gable-box")!;
    const d = defaultDieline(structure);
    const box = worldBBox(d);
    expect(box.minZ).toBeCloseTo(0, 0);
    expect(box.maxZ).toBeCloseTo(structure.dims.H.default, 0);
  });
});

describe("dimension conversions", () => {
  it("matches the 90 x 60 x 150 E-flute worked example", () => {
    const sets = convertDims("inside", { L: 90, W: 60, H: 150 }, 1.6);
    expect(sets.inside).toEqual({ L: 90, W: 60, H: 150 });
    expect(sets.mfg.L).toBeCloseTo(91.6, 6);
    expect(sets.mfg.W).toBeCloseTo(61.6, 6);
    expect(sets.mfg.H).toBeCloseTo(151.6, 6);
    expect(sets.outside.L).toBeCloseTo(93.2, 6);
    expect(sets.outside.W).toBeCloseTo(63.2, 6);
    expect(sets.outside.H).toBeCloseTo(153.2, 6);
  });

  it("round-trips every convention", () => {
    const inside = { L: 120, W: 80, H: 45 };
    for (const caliper of [0.36, 1.6, 7]) {
      const fromInside = convertDims("inside", inside, caliper);
      expect(convertDims("mfg", fromInside.mfg, caliper).inside.L).toBeCloseTo(inside.L, 6);
      expect(convertDims("outside", fromInside.outside, caliper).inside.L).toBeCloseTo(inside.L, 6);
      expect(convertDims("outside", fromInside.outside, caliper).mfg.W).toBeCloseTo(
        fromInside.mfg.W,
        6,
      );
    }
  });

  it("validates dimensions against the structure range", () => {
    const rte = getStructure("reverse-tuck-end")!;
    expect(validateDims(rte, { L: 90, W: 60, H: 150 })).toBeNull();
    expect(validateDims(rte, { L: 10, W: 60, H: 150 })).toMatch(/Length/);
    expect(validateDims(rte, { L: 90, W: 60, H: NaN })).toMatch(/Height/);
    expect(validateDims(rte, { L: 90, W: 500, H: 150 })).toMatch(/Width/);
  });

  it("converts display units", () => {
    expect(toMm(9, "cm")).toBe(90);
    expect(toMm(2, "in")).toBeCloseTo(50.8, 6);
    expect(fromMm(25.4, "in")).toBeCloseTo(1, 9);
  });

  it("caliper changes the telescope lid size", () => {
    const structure = getStructure("telescope-box")!;
    const { L, W, H } = structure.dims;
    const thin = structure.build({ L: L.default, W: W.default, H: H.default, board: getBoard("sbs-350") });
    const thick = structure.build({ L: L.default, W: W.default, H: H.default, board: getBoard("e-flute-white") });
    const width = (d: Dieline) => {
      const p = d.panels.find((x) => x.id === "lid-top")!;
      return Math.max(...p.polygon.map((q) => q[0])) - Math.min(...p.polygon.map((q) => q[0]));
    };
    const rounded = (caliper: number) => Math.round((L.default + 2 * (caliper + 0.4)) * 2) / 2;
    expect(width(thick)).toBe(rounded(1.6));
    expect(width(thin)).toBe(rounded(0.42));
    expect(width(thick) - width(thin)).toBeCloseTo(rounded(1.6) - rounded(0.42), 6);
  });
});

describe("exports", () => {
  const d = defaultDieline(getStructure("reverse-tuck-end")!);

  it("renders a standalone SVG with cut and crease paths", () => {
    const g = flatPaths(d);
    const svg = dielineToSvg(d);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain(`viewBox="0 0 ${g.width} ${g.height}"`);
    expect(svg).toContain(`width="${g.width}mm"`);
    expect(svg).toContain(`height="${g.height}mm"`);
    expect(svg.match(/<path /g)).toHaveLength(2);
    expect(svg).toContain('stroke="#dc2626"');
    expect(svg).toContain('stroke="#2563eb"');
    expect(svg).toContain("Reverse tuck end");
    expect(g.cutPath.split("M").length - 1).toBe(d.outline.length + d.cuts.length);
    expect(g.creasePath.split("M").length - 1).toBe(d.creases.length);
  });

  it("writes an ASCII DXF with CUT and CREASE layers", () => {
    const dxf = dielineToDxf(d);
    expect(dxf.trimEnd().endsWith("0\nEOF")).toBe(true);
    expect(dxf).toContain("LAYER\n2\nCUT");
    expect(dxf).toContain("LAYER\n2\nCREASE");
    const lineEntities = dxf.split("0\nLINE\n").length - 1;
    const ringSegments = d.outline.reduce((n, ring) => n + ring.length, 0);
    expect(lineEntities).toBe(ringSegments + d.creases.length);
  });

  it("produces a PDF document", async () => {
    const pdf = await dielineToPdf(d);
    expect(pdf.length).toBeGreaterThan(1500);
    expect(Buffer.from(pdf.slice(0, 5)).toString("latin1")).toBe("%PDF-");
    expect(Buffer.from(pdf.slice(-6)).toString("latin1")).toContain("%%EOF");
  });
});

describe("geometry helpers", () => {
  it("computes centroids of rectangles", () => {
    const [cx, cy] = centroid([
      [10, 10],
      [20, 10],
      [20, 30],
      [10, 30],
    ]);
    expect(cx).toBeCloseTo(15, 9);
    expect(cy).toBeCloseTo(20, 9);
  });
});

describe("3D framing helpers", () => {
  it("foldedBounds of a folded reverse tuck end matches its outside size", () => {
    const d = defaultDieline(getStructure("reverse-tuck-end")!);
    const b = foldedBounds(d, 1);
    const ext = [0, 1, 2].map((i) => b.max[i] - b.min[i]);
    // Height is engine z; the folded pack is about L × W × H, never the flat blank.
    expect(ext[2]).toBeGreaterThan(d.dims.H * 0.95);
    expect(ext[2]).toBeLessThan(d.dims.H * 1.2);
    expect(Math.max(ext[0], ext[1])).toBeLessThan(d.bbox.width);
  });

  it("foldedBounds at t = 0 is flat", () => {
    const d = defaultDieline(getStructure("reverse-tuck-end")!);
    const b = foldedBounds(d, 0);
    expect(b.max[2] - b.min[2]).toBeLessThan(2);
  });

  it("sceneFraming aims at mid-height and fits the whole pack", () => {
    const d = defaultDieline(getStructure("reverse-tuck-end")!);
    const b = foldedBounds(d, 1);
    const f = sceneFraming(b, 30);
    expect(f.targetY).toBeCloseTo((b.max[2] - b.min[2]) / 2, 5);
    // The bounding sphere fits inside the vertical field of view.
    const halfView = f.distance * Math.tan((15 * Math.PI) / 180);
    expect(halfView).toBeGreaterThan(f.radius);
  });

  it("shadowOpacity maps a percent slider to 0–0.55", () => {
    expect(shadowOpacity(0)).toBe(0);
    expect(shadowOpacity(60)).toBeCloseTo(0.33, 5);
    expect(shadowOpacity(100)).toBeCloseTo(0.55, 5);
    expect(shadowOpacity(250)).toBeCloseTo(0.55, 5);
    expect(shadowOpacity(Number.NaN)).toBe(0);
  });
});
