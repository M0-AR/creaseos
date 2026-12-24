import { describe, expect, it } from "vitest";
import {
  STRUCTURES,
  defaultDieline,
  defineStructure,
  dielineToDxf,
  dielineToSvg,
  foldedBounds,
  getBoard,
  getStructure,
  rect,
  verifyDieline,
  type StructureMeta,
} from "../index";

const META: StructureMeta = {
  id: "test-box",
  name: "Test box",
  code: "TEST 01",
  category: "custom",
  blurb: "A tiny two-panel test structure for the geometry checker.",
  dims: { L: { label: "L", min: 10, max: 200, default: 50 }, W: { label: "W", min: 10, max: 200, default: 40 }, H: { label: "H", min: 10, max: 200, default: 30 } },
  materials: ["sbs-350", "fbb-400", "kraft-350"],
};
const input = { L: 50, W: 40, H: 30, board: getBoard("sbs-350") };

describe("geometry checker", () => {
  it.each(STRUCTURES.map((s) => s.id))("%s is valid at min, default and max size", (id) => {
    const s = STRUCTURES.find((x) => x.id === id)!;
    const board = defaultDieline(s).board;
    for (const k of ["min", "default", "max"] as const) {
      const d = s.build({ L: s.dims.L[k], W: s.dims.W[k], H: s.dims.H[k], board });
      expect(verifyDieline(d), `${id} at ${k} size`).toEqual([]);
    }
  });

  it("reports a crease that is not on the panel edges", () => {
    const bad = defineStructure(META, ({ L, W, H }, b) => {
      b.add({ id: "base", name: "Base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
      b.add({ id: "wall", name: "Wall", parent: "base", hinge: [[0, W + 5], [L, W + 5]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    }).build(input);
    expect(verifyDieline(bad).some((i) => i.panel === "wall" && /not on/.test(i.problem))).toBe(true);
  });

  it("reports panels that overlap on the flat sheet", () => {
    const bad = defineStructure(META, ({ L, W, H }, b) => {
      b.add({ id: "base", name: "Base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
      b.add({ id: "wall", name: "Wall", parent: "base", hinge: [[0, W], [L, W]], polygon: rect(0, W - 10, L, H + 10), foldDeg: 90, role: "wall" });
    }).build(input);
    expect(verifyDieline(bad).some((i) => /overlaps/.test(i.problem))).toBe(true);
  });

  it("reports a cut-out outside its panel", () => {
    const bad = defineStructure(META, ({ L, W }, b) => {
      b.add({ id: "base", name: "Base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom", holes: [rect(L - 5, 5, 20, 10)] });
    }).build(input);
    expect(verifyDieline(bad).some((i) => /cut-out/.test(i.problem))).toBe(true);
  });
});

describe("cut-outs and extra line types", () => {
  const box = defineStructure(META, ({ L, W, H }, b) => {
    b.add({ id: "base", name: "Base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom", holes: [rect(10, 10, 20, 15)] });
    b.add({
      id: "front",
      name: "Tear-off front",
      parent: "base",
      hinge: [[0, W], [L, W]],
      hingeKind: "perforation",
      polygon: rect(0, W, L, H),
      foldDeg: 90,
      role: "wall",
      marks: [{ kind: "tear", points: [[5, W + 10], [L - 5, W + 10]] }],
    });
  }).build(input);

  it("is a valid blank", () => {
    expect(verifyDieline(box)).toEqual([]);
  });

  it("cuts the window out of the board", () => {
    expect(box.outline).toHaveLength(2); // outer edge + window
    expect(box.stats.blankAreaMm2).toBeCloseTo(50 * 40 + 50 * 30 - 20 * 15, 3);
    expect(box.stats.knifeMm).toBeCloseTo(2 * (50 + 70) + 2 * (20 + 15), 3);
  });

  it("keeps a perforated hinge out of the plain creases", () => {
    expect(box.creases).toHaveLength(0);
    expect(box.marks.map((m) => m.kind).sort()).toEqual(["perforation", "tear"]);
  });

  it("exports every line type to SVG and DXF", () => {
    const svg = dielineToSvg(box);
    expect(svg).toContain('id="PERFORATION"');
    expect(svg).toContain('data-iso19593="Perforating"');
    expect(svg).toContain('id="TEAR"');
    const dxf = dielineToDxf(box);
    expect(dxf).toContain("PERFORATION");
    expect(dxf).toContain("\nTEAR\n");
    // layer table + outer edge (one 50 × 70 rectangle) + the window's 4 sides
    expect(dxf.split("\nCUT\n").length - 1).toBe(1 + 4 + 4);
  });
});

describe("cuts where panels touch without a crease", () => {
  it("cuts the six flap slots of the FEFCO 0201 shipping box", () => {
    const d = defaultDieline(getStructure("shipping-box")!);
    expect(d.cuts).toHaveLength(6);
    const outer = d.outline.reduce((sum, ring) => sum + ring.reduce((t, v, i) => t + Math.hypot(ring[(i + 1) % ring.length][0] - v[0], ring[(i + 1) % ring.length][1] - v[1]), 0), 0);
    const slits = d.cuts.reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
    expect(d.stats.knifeMm).toBeCloseTo(outer + slits, 6);
    expect(dielineToSvg(d).match(/<path id="Cutting" d="[^"]*"/)![0].split("M").length - 1).toBe(d.outline.length + 6);
  });

  it("does not cut along a crease", () => {
    for (const s of STRUCTURES) {
      const d = defaultDieline(s);
      for (const [a, b] of d.cuts) {
        for (const [c, e] of d.creases) {
          const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          const along = Math.abs((e[0] - c[0]) * (mid[1] - c[1]) - (e[1] - c[1]) * (mid[0] - c[0])) / Math.hypot(e[0] - c[0], e[1] - c[1]);
          const t = ((mid[0] - c[0]) * (e[0] - c[0]) + (mid[1] - c[1]) * (e[1] - c[1])) / ((e[0] - c[0]) ** 2 + (e[1] - c[1]) ** 2);
          expect(along < 0.01 && t > 0 && t < 1, `${s.id}: a cut lies on a crease`).toBe(false);
        }
      }
    }
  });
});

describe("separate pieces can be turned in 3D", () => {
  it("stands a flat strip upright with rotate", () => {
    const strip = defineStructure(META, ({ L, H }, b) => {
      b.add({ id: "strip", name: "Strip", parent: null, hinge: null, polygon: rect(0, 0, L, H), foldDeg: 0, role: "wall" });
      b.root("strip", { target: [L / 2, 0, H / 2], rotate: [90, 0, 0] });
    }).build(input);
    const size = (t: number) => {
      const { min, max } = foldedBounds(strip, t);
      return [0, 1, 2].map((k) => max[k] - min[k]);
    };
    const flat = size(0);
    const up = size(1);
    expect(flat[2]).toBeCloseTo(0, 6);
    expect(up[0]).toBeCloseTo(50, 6);
    expect(up[1]).toBeCloseTo(0, 6);
    expect(up[2]).toBeCloseTo(30, 6);
    expect(foldedBounds(strip, 1).min[2]).toBeCloseTo(0, 6);
  });
});

describe("random sizes in random order", () => {
  // Builds every structure at seeded random sizes, shuffled, so a blank that only fails after some other build
  // (or at an unlucky size) shows up. The geometry library is floating-point; this guards its robustness.
  it("every structure stays valid across 8 random sizes each", () => {
    let seed = 20261224;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const jobs = STRUCTURES.flatMap((s) => Array.from({ length: 8 }, () => s));
    for (let i = jobs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [jobs[i], jobs[j]] = [jobs[j], jobs[i]];
    }
    const failures: string[] = [];
    for (const s of jobs) {
      const pick = (k: "L" | "W" | "H") => Math.round((s.dims[k].min + rand() * (s.dims[k].max - s.dims[k].min)) * 10) / 10;
      const dims = { L: pick("L"), W: pick("W"), H: pick("H") };
      const board = getBoard(s.materials[Math.floor(rand() * s.materials.length)]);
      try {
        const issues = verifyDieline(s.build({ ...dims, board }));
        if (issues.length) failures.push(`${s.id} ${JSON.stringify(dims)} ${board.id}: ${issues[0].panel} ${issues[0].problem}`);
      } catch (e) {
        failures.push(`${s.id} ${JSON.stringify(dims)} ${board.id}: ${(e as Error).message}`);
      }
    }
    expect(failures).toEqual([]);
  }, 120_000);
});

describe("how touching edges are made", () => {
  // three panels in a row: base, wall hinged to the base, and a flap hinged to the base that touches the wall
  const build = (joins?: Record<string, "crease" | "none">) =>
    defineStructure(META, ({ L, W, H }, b) => {
      b.add({ id: "base", name: "Base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
      b.add({ id: "wall", name: "Wall", parent: "base", hinge: [[0, W], [L / 2, W]], polygon: rect(0, W, L / 2, H), foldDeg: 90, role: "wall" });
      b.add({ id: "flap", name: "Flap", parent: "base", hinge: [[L / 2, W], [L, W]], polygon: rect(L / 2, W, L / 2, H), foldDeg: 90, role: "flap", joins });
    }).build(input);

  it("cuts by default", () => {
    const d = build();
    expect(d.cuts.map((c) => [...c].sort((a, b) => a[1] - b[1]))).toEqual([[[25, 40], [25, 70]]]);
    expect(d.creases).toHaveLength(2);
  });

  it("creases when joins says crease, and counts it", () => {
    const d = build({ wall: "crease" });
    expect(d.cuts).toHaveLength(0);
    expect(d.creases).toHaveLength(3);
    expect(d.stats.creaseMm).toBeCloseTo(25 + 25 + 30, 6);
  });

  it("draws nothing when joins says none", () => {
    const d = build({ wall: "none" });
    expect(d.cuts).toHaveLength(0);
    expect(d.creases).toHaveLength(2);
    expect(d.stats.knifeMm).toBeCloseTo(2 * (50 + 70), 6);
  });
});
