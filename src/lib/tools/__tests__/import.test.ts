import { describe, expect, it } from "vitest";
import {
  buildFoldPlan,
  chainOpenPolylines,
  detectFormat,
  guessRole,
  importDieline,
  importedToDieline,
  parseCf2,
  parseDxf,
  parseSvg,
  unitScale,
} from "../import";
import { defaultDieline, dielineToDxf, dielineToSvg, getStructure } from "../../engine";

type Pair = [number | string, number | string];

function pairs(...items: Pair[]): string {
  return items.map(([c, v]) => `${c}\n${v}`).join("\n") + "\n";
}

function section(name: string, body: string): string {
  return pairs(["0", "SECTION"], ["2", name]) + body + pairs(["0", "ENDSEC"]);
}

function dxf(body: string, units?: number): string {
  const header =
    units === undefined ? "" : section("HEADER", pairs(["9", "$INSUNITS"], ["70", units]));
  return header + section("ENTITIES", body) + pairs(["0", "EOF"]);
}

function lw(layer: string, pts: [number, number][], closed = true): string {
  const head = pairs(["0", "LWPOLYLINE"], ["8", layer], ["90", pts.length], ["70", closed ? 1 : 0]);
  const coords = pts
    .flatMap(([x, y]): Pair[] => [
      ["10", x],
      ["20", y],
    ])
    .map(([c, v]) => `${c}\n${v}\n`)
    .join("");
  return head + coords;
}

function line(layer: string, x1: number, y1: number, x2: number, y2: number): string {
  return pairs(["0", "LINE"], ["8", layer], ["10", x1], ["20", y1], ["11", x2], ["21", y2]);
}

function close(actual: number, expected: number, tol = 0.01) {
  expect(Math.abs(actual - expected), `expected ${expected} ± ${tol}, got ${actual}`).toBeLessThanOrEqual(
    tol,
  );
}

const CROSS: [number, number][] = [
  [50, 100],
  [100, 100],
  [100, 50],
  [200, 50],
  [200, 100],
  [250, 100],
  [250, 200],
  [200, 200],
  [200, 250],
  [100, 250],
  [100, 200],
  [50, 200],
];

const CROSS_CREASES: [number, number, number, number][] = [
  [100, 100, 200, 100],
  [100, 200, 200, 200],
  [100, 100, 100, 200],
  [200, 100, 200, 200],
];

function crossDxf(cutLayer = "CUT", creaseLayer = "CREASE"): string {
  const body =
    lw(cutLayer, CROSS) +
    CROSS_CREASES.map(([x1, y1, x2, y2]) => line(creaseLayer, x1, y1, x2, y2)).join("") +
    line("DIMENSIONS", 0, 0, 10, 10) +
    pairs(["0", "TEXT"], ["8", "NOTES"], ["10", 0], ["20", 0], ["40", 2.5], ["1", "HELLO"]);
  return dxf(body, 4);
}

const svgLine = (x1: number, y1: number, x2: number, y2: number) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;

const svgCross = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200mm" height="200mm">
  <g id="cut">
    <path d="M 0 150 L 50 150 L 50 200 L 150 200 L 150 150 L 200 150 L 200 50 L 150 50 L 150 0 L 50 0 L 50 50 L 0 50 Z"/>
  </g>
  <g id="crease">
    ${CROSS_CREASES.map(([x1, y1, x2, y2]) => svgLine(x1 - 50, 250 - y1, x2 - 50, 250 - y2)).join("\n    ")}
  </g>
</svg>`;

describe("import helpers", () => {
  it("guesses layer roles from common names", () => {
    expect(guessRole("CUT")).toBe("cut");
    expect(guessRole("Die Cut")).toBe("cut");
    expect(guessRole("CutContour")).toBe("cut");
    expect(guessRole("CREASE")).toBe("crease");
    expect(guessRole("Fold Lines")).toBe("crease");
    expect(guessRole("Score")).toBe("crease");
    expect(guessRole("PERF")).toBe("perf");
    expect(guessRole("tear")).toBe("perf");
    expect(guessRole("GLUE")).toBe("glue");
    expect(guessRole("0")).toBe("cut");
    expect(guessRole("DIMENSIONS")).toBe("ignore");
    expect(guessRole("Notes")).toBe("ignore");
    expect(guessRole("bleed")).toBe("ignore");
    expect(guessRole("Text")).toBe("ignore");
  });

  it("maps units to millimetres", () => {
    expect(unitScale(null, "auto")).toBe(1);
    expect(unitScale("mm", "auto")).toBe(1);
    expect(unitScale("cm", "auto")).toBe(10);
    expect(unitScale("in", "auto")).toBe(25.4);
    expect(unitScale("mm", "in")).toBe(25.4);
    expect(unitScale("in", "mm")).toBe(1);
  });

  it("detects the import format", () => {
    expect(detectFormat("box.dxf", "0\nSECTION")).toBe("dxf");
    expect(detectFormat("box.SVG", "")).toBe("svg");
    expect(detectFormat("box.cf2", "")).toBe("cf2");
    expect(detectFormat("upload", "$BOF\nMAIN")).toBe("cf2");
    expect(detectFormat("upload", '<svg viewBox="0 0 1 1"></svg>')).toBe("svg");
    expect(detectFormat("upload", "  0\nSECTION\n2\nENTITIES")).toBe("dxf");
  });

  it("chains loose segments and detects closed loops", () => {
    const segs: [number, number][][] = [
      [[100, 0], [100, 100]],
      [[0, 100], [0, 0]],
      [[100, 100], [0, 100]],
      [[0, 0], [100, 0]],
    ];
    const chains = chainOpenPolylines(segs);
    expect(chains).toHaveLength(1);
    expect(chains[0].closed).toBe(true);
    expect(chains[0].points).toHaveLength(4);
  });

  it("keeps chains separate when the gap exceeds the tolerance", () => {
    const loose = chainOpenPolylines([
      [
        [0, 0],
        [100, 0],
      ],
      [
        [101, 0],
        [200, 0],
      ],
    ]);
    expect(loose).toHaveLength(2);
    expect(loose.every((c) => !c.closed)).toBe(true);

    const joined = chainOpenPolylines(
      [
        [
          [0, 0],
          [100, 0],
        ],
        [
          [101, 0],
          [200, 0],
        ],
      ],
      2,
    );
    expect(joined).toHaveLength(1);
    expect(joined[0].closed).toBe(false);
    expect(joined[0].points).toHaveLength(3);
  });
});

describe("DXF import", () => {
  it("reads units and entities, skipping unsupported types", () => {
    const raw = parseDxf(crossDxf());
    expect(raw.format).toBe("dxf");
    expect(raw.units).toBe("mm");
    expect(raw.shapes).toHaveLength(6);
    expect(raw.shapes.filter((s) => s.layer === "CREASE")).toHaveLength(4);
    expect(raw.warnings.some((w) => /TEXT/.test(w))).toBe(true);
  });

  it("imports a cross dieline with a fold plan and folded height", () => {
    const result = importDieline("box.dxf", crossDxf(), { units: "auto" });
    expect(result.format).toBe("dxf");
    expect(result.scale).toBe(1);
    expect(result.outline).toHaveLength(1);
    expect(result.openCut).toHaveLength(0);
    expect(result.creases).toHaveLength(4);
    expect(result.foldSegments).toHaveLength(4);
    expect(result.bbox.minX).toBe(50);
    expect(result.bbox.minY).toBe(50);
    expect(result.bbox.width).toBe(200);
    expect(result.bbox.height).toBe(200);
    close(result.stats.blankAreaMm2, 30000);
    close(result.stats.knifeMm, 800);
    close(result.stats.creaseMm, 400);
    expect(result.stats.perfMm).toBe(0);
    expect(result.stats.panels).toBe(5);
    expect(result.stats.folds).toBe(4);
    expect(result.stats.closedRings).toBe(1);
    expect(result.stats.openChains).toBe(0);
    expect(result.stats.shapes).toBe(6);

    const layer = (name: string) => result.layers.find((l) => l.layer === name);
    expect(layer("CUT")).toMatchObject({ role: "cut", count: 1 });
    expect(layer("CREASE")).toMatchObject({ role: "crease", count: 4 });
    expect(layer("DIMENSIONS")).toMatchObject({ role: "ignore", count: 1 });
    expect(layer("NOTES")).toBeUndefined();

    expect(result.issues.some((i) => i.level === "error")).toBe(false);
    expect(result.issues.some((i) => i.code === "ignored")).toBe(true);

    const plan = result.foldPlan!;
    expect(plan).not.toBeNull();
    expect(plan.panels).toHaveLength(5);
    expect(plan.folds).toBe(4);
    expect(plan.connected).toBe(true);
    expect(plan.insideLines).toBe(0);
    expect(plan.unmatched).toHaveLength(0);
    const root = plan.panels.find((p) => p.parent === null)!;
    expect(root.role).toBe("bottom");
    close(Math.abs(area(root.polygon)), 10000);
    for (const p of plan.panels.filter((x) => x.parent !== null)) {
      expect(p.foldDeg).toBe(90);
      expect(p.hinge).not.toBeNull();
      expect(p.parent).toBe(root.id);
      expect(p.role).toBe("wall");
      expect(p.polygon).toHaveLength(4);
    }

    const dieline = importedToDieline(result);
    expect(dieline.category).toBe("custom");
    expect(dieline.styleName).toBe("box");
    expect(dieline.board.id).toBe("e-flute-white");
    expect(dieline.panels).toHaveLength(5);
    close(dieline.dims.L, 200);
    close(dieline.dims.W, 200);
    close(dieline.dims.H, 50, 0.2);
  });

  it("lets the caller override layer roles", () => {
    const text = dxf(
      lw("A", CROSS) + CROSS_CREASES.map(([a, b, c, d]) => line("B", a, b, c, d)).join(""),
      4,
    );
    const withoutOverride = importDieline("box.dxf", text, { units: "auto" });
    expect(withoutOverride.creases).toHaveLength(0);
    expect(withoutOverride.outline).toHaveLength(2);
    expect(withoutOverride.foldPlan!.folds).toBe(0);

    const withOverride = importDieline("box.dxf", text, {
      units: "auto",
      layerRoles: { A: "cut", B: "crease" },
    });
    expect(withOverride.outline).toHaveLength(1);
    expect(withOverride.creases).toHaveLength(4);
    expect(withOverride.foldPlan!.panels).toHaveLength(5);
    expect(withOverride.foldPlan!.folds).toBe(4);
  });

  it("converts centimetre drawings to millimetres unless overridden", () => {
    const text = dxf(lw("CUT", [[0, 0], [10, 0], [10, 20], [0, 20]]), 5);
    const raw = parseDxf(text);
    expect(raw.units).toBe("cm");

    const auto = importDieline("cm.dxf", text, { units: "auto" });
    expect(auto.scale).toBe(10);
    close(auto.bbox.width, 100);
    close(auto.bbox.height, 200);
    close(auto.stats.blankAreaMm2, 20000);

    const mm = importDieline("cm.dxf", text, { units: "mm" });
    expect(mm.scale).toBe(1);
    close(mm.bbox.width, 10);
    close(mm.bbox.height, 20);
  });

  it("warns about a blank with no crease lines", () => {
    const text = dxf(lw("CUT", [[0, 0], [100, 0], [100, 50], [0, 50]]), 4);
    const result = importDieline("plain.dxf", text, { units: "auto" });
    expect(result.issues.some((i) => i.code === "no-crease" && i.level === "info")).toBe(true);
    expect(result.foldPlan!.panels).toHaveLength(1);
    expect(result.foldPlan!.folds).toBe(0);
    expect(result.foldPlan!.connected).toBe(true);
    const dieline = importedToDieline(result);
    expect(dieline.dims.H).toBe(0);
    expect(dieline.panels).toHaveLength(1);
    close(dieline.dims.L, 100);
    close(dieline.dims.W, 50);
  });

  it("reports a missing cut layer", () => {
    const text = dxf(line("CREASE", 0, 0, 100, 0), 4);
    const result = importDieline("nope.dxf", text, { units: "auto" });
    expect(result.issues.some((i) => i.code === "no-cut" && i.level === "error")).toBe(true);
    expect(result.outline).toHaveLength(0);
    expect(result.foldPlan).toBeNull();
    expect(result.stats.panels).toBe(0);
    expect(result.stats.closedRings).toBe(0);
  });

  it("reports open outlines and nearby gaps", () => {
    const text = dxf(line("CUT", 0, 0, 100, 0) + line("CUT", 101, 0, 200, 0), 4);
    const result = importDieline("gap.dxf", text, { units: "auto" });
    const issue = result.issues.find((i) => i.code === "open-outline");
    expect(issue).toBeDefined();
    expect(issue!.level).toBe("error");
    expect(issue!.message).toMatch(/2 open cut chains/);
    expect(issue!.message).toMatch(/likely a gap/);
    expect(result.openCut).toHaveLength(2);
    expect(result.foldPlan).toBeNull();
    expect(result.stats.openChains).toBe(2);
  });

  it("flags doubled cut lines", () => {
    const text = dxf(
      lw("CUT", [[0, 0], [100, 0], [100, 100], [0, 100]]) + line("CUT", 0, 0, 100, 0),
      4,
    );
    const result = importDieline("double.dxf", text, { units: "auto" });
    const issue = result.issues.find((i) => i.code === "doubled-lines");
    expect(issue).toBeDefined();
    expect(issue!.level).toBe("warning");
    expect(issue!.message).toMatch(/1 doubled cut line/);
  });

  it("reads arcs and circles, and skips unknown entities", () => {
    const body =
      pairs(["0", "CIRCLE"], ["8", "CUT"], ["10", 50], ["20", 50], ["40", 20]) +
      pairs(["0", "ARC"], ["8", "CUT"], ["10", 0], ["20", 0], ["40", 10], ["50", 0], ["51", 90]) +
      pairs(["0", "SPLINE"], ["8", "CUT"]) +
      pairs(["0", "INSERT"], ["8", "CUT"]);
    const raw = parseDxf(dxf(body, 4));
    expect(raw.shapes).toHaveLength(2);
    const circle = raw.shapes.find((s) => s.kind === "CIRCLE")!;
    expect(circle.closed).toBe(true);
    expect(circle.points).toHaveLength(64);
    close(Math.abs(area(circle.points)), Math.PI * 400, 20);
    const arc = raw.shapes.find((s) => s.kind === "ARC")!;
    expect(arc.closed).toBe(false);
    close(arc.points[0][0], 10);
    close(arc.points[0][1], 0);
    close(arc.points[arc.points.length - 1][0], 0);
    close(arc.points[arc.points.length - 1][1], 10);
    expect(raw.warnings.some((w) => /SPLINE/.test(w) && /INSERT/.test(w))).toBe(true);
  });
});

describe("SVG import", () => {
  it("imports a cross dieline and produces the same fold plan as DXF", () => {
    const raw = parseSvg(svgCross);
    expect(raw.format).toBe("svg");
    expect(raw.shapes).toHaveLength(5);
    expect(raw.warnings).toHaveLength(0);

    const result = importDieline("cross.svg", svgCross, { units: "auto" });
    expect(result.format).toBe("svg");
    close(result.bbox.minX, 0);
    close(result.bbox.minY, 0);
    close(result.bbox.width, 200);
    close(result.bbox.height, 200);
    close(result.stats.blankAreaMm2, 30000);
    close(result.stats.knifeMm, 800);
    close(result.stats.creaseMm, 400);
    expect(result.outline).toHaveLength(1);
    expect(result.creases).toHaveLength(4);
    expect(result.foldPlan!.panels).toHaveLength(5);
    expect(result.foldPlan!.folds).toBe(4);
    expect(result.foldPlan!.connected).toBe(true);
    expect(result.issues.some((i) => i.level === "error")).toBe(false);
    expect(result.issues.some((i) => i.code === "doubled-lines")).toBe(false);

    const dieline = importedToDieline(result, { name: "Cross", boardId: "b-flute" });
    expect(dieline.styleName).toBe("Cross");
    expect(dieline.board.id).toBe("b-flute");
    close(dieline.dims.H, 50, 0.2);
  });

  it("applies transforms and flips the Y axis", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100mm" height="100mm">
      <g id="cut" transform="translate(10,5)"><rect x="0" y="0" width="20" height="10"/></g>
    </svg>`;
    const raw = parseSvg(svg);
    expect(raw.shapes).toHaveLength(1);
    const shape = raw.shapes[0];
    expect(shape.kind).toBe("rect");
    expect(shape.closed).toBe(true);
    const xs = shape.points.map((p) => p[0]);
    const ys = shape.points.map((p) => p[1]);
    close(Math.min(...xs), 10);
    close(Math.max(...xs), 30);
    close(Math.min(...ys), 85);
    close(Math.max(...ys), 95);
  });

  it("parses relative path commands and arcs", () => {
    const rect = `<svg viewBox="0 0 100 100" width="100mm" height="100mm"><path id="cut" d="M10 10 h80 v80 h-80 z"/></svg>`;
    const rr = importDieline("r.svg", rect, { units: "auto" });
    expect(rr.outline).toHaveLength(1);
    close(rr.stats.blankAreaMm2, 6400);
    close(rr.bbox.width, 80);
    close(rr.bbox.height, 80);

    const circle = `<svg viewBox="0 0 100 100" width="100mm" height="100mm"><path id="cut" d="M 10 50 A 40 40 0 1 1 90 50 A 40 40 0 1 1 10 50 Z"/></svg>`;
    const rc = importDieline("c.svg", circle, { units: "auto" });
    expect(rc.outline).toHaveLength(1);
    close(rc.stats.blankAreaMm2, Math.PI * 1600, 120);
    close(rc.bbox.width, 80, 0.2);
    close(rc.bbox.height, 80, 0.2);
  });

  it("falls back to 96 dpi when there is no viewBox", () => {
    const svg = `<svg width="96" height="96"><rect id="cut" x="0" y="0" width="96" height="96"/></svg>`;
    const raw = parseSvg(svg);
    expect(raw.warnings.some((w) => /viewBox/.test(w))).toBe(true);
    const result = importDieline("px.svg", svg, { units: "auto" });
    close(result.bbox.width, 25.4);
    close(result.bbox.height, 25.4);
    close(result.bbox.minY, 0);
  });

  it("assumes 1 user unit = 1 mm without physical dimensions", () => {
    const svg = `<svg viewBox="0 0 50 50"><rect id="cut" x="0" y="0" width="50" height="50"/></svg>`;
    const raw = parseSvg(svg);
    expect(raw.warnings.some((w) => /user unit/.test(w))).toBe(true);
    const result = importDieline("u.svg", svg, { units: "auto" });
    close(result.bbox.width, 50);
    close(result.bbox.height, 50);
  });

  it("ignores non-cutting content and nested layers", () => {
    const svg = `<svg viewBox="0 0 10 10">
      <defs><path d="M0 0 L10 10"/></defs>
      <text x="0" y="5">Hello</text>
      <image href="x.png" width="5" height="5"/>
      <g data-layer="die cut"><path d="M0 0 L10 0 L10 10 L0 10 Z"/></g>
      <g inkscape:label="Fold"><line x1="0" y1="5" x2="10" y2="5"/></g>
    </svg>`;
    const raw = parseSvg(svg);
    expect(raw.shapes).toHaveLength(2);
    expect(raw.warnings.some((w) => /image/.test(w))).toBe(true);
    const result = importDieline("l.svg", svg, { units: "auto" });
    expect(result.outline).toHaveLength(1);
    expect(result.creases).toHaveLength(1);
    expect(result.layers.find((l) => l.layer === "die cut")?.role).toBe("cut");
    expect(result.layers.find((l) => l.layer === "Fold")?.role).toBe("crease");
    expect(result.issues.some((i) => i.code === "no-cut")).toBe(false);
  });
});

describe("CF2 import", () => {
  const cf2 = `$BOF
MAIN
UM
L,1,1,0,0,0,100,0
C,SUB1,0,0,0,1,1
END
SUB,SUB1
L,1,2,0,0,0,100,50
END
$EOF`;

  it("reads MAIN lines and subroutine creases", () => {
    const raw = parseCf2(cf2);
    expect(raw.format).toBe("cf2");
    expect(raw.units).toBe("mm");
    expect(raw.shapes).toHaveLength(2);
    const cut = raw.shapes.find((s) => s.layer === "CUT")!;
    expect(cut.points[0]).toEqual([0, 0]);
    expect(cut.points[1]).toEqual([100, 0]);
    const crease = raw.shapes.find((s) => s.layer === "CREASE")!;
    expect(crease.points[1]).toEqual([100, 50]);
    expect(raw.warnings).toHaveLength(0);
  });

  it("applies rotation and unit scaling to placed subroutines", () => {
    const text = `$BOF
MAIN
UI
C,SUB1,10,0,90,1,1
END
SUB,SUB1
L,1,1,0,0,0,10,0
END
$EOF`;
    const raw = parseCf2(text);
    expect(raw.units).toBe("in");
    expect(raw.shapes).toHaveLength(1);
    const [a, b] = raw.shapes[0].points;
    close(a[0], 10, 1e-6);
    close(a[1], 0, 1e-6);
    close(b[0], 10, 1e-6);
    close(b[1], 10, 1e-6);
    const result = importDieline("r.cf2", text, { units: "auto" });
    expect(result.scale).toBe(25.4);
    close(result.bbox.minX, 254, 1e-3);
    close(result.bbox.maxY, 254, 1e-3);
  });

  it("maps linetypes to layers and warns about missing subroutines", () => {
    const text = `$BOF
MAIN
UM
C,NOPE,0,0,0,1,1
L,1,3,0,0,0,20,0
L,1,2,0,0,10,20,10
END
$EOF`;
    const raw = parseCf2(text);
    expect(raw.shapes.map((s) => s.layer).sort()).toEqual(["CREASE", "PERF"]);
    expect(raw.warnings.some((w) => /NOPE/.test(w))).toBe(true);

    const empty = parseCf2("$BOF\nMAIN\nUM\nEND\n$EOF");
    expect(empty.shapes).toHaveLength(0);
    expect(empty.warnings.some((w) => /No drawable/.test(w))).toBe(true);
  });

  it("flattens arcs into polylines", () => {
    const text = `$BOF
MAIN
UM
A,1,1,0,10,0,10,20,10,10,1
END
$EOF`;
    const raw = parseCf2(text);
    expect(raw.shapes).toHaveLength(1);
    const pts = raw.shapes[0].points;
    close(pts[0][0], 10, 0.01);
    close(pts[0][1], 0, 0.01);
    close(pts[pts.length - 1][0], 10, 0.01);
    close(pts[pts.length - 1][1], 20, 0.01);
    const maxX = Math.max(...pts.map((p) => p[0]));
    close(maxX, 20, 0.05);
  });

  it("imports CF2 through the main entry point", () => {
    const result = importDieline("file.cf2", cf2, { units: "auto" });
    expect(result.format).toBe("cf2");
    expect(result.outline).toHaveLength(0);
    expect(result.openCut).toHaveLength(1);
    expect(result.creases).toHaveLength(1);
    expect(result.issues.some((i) => i.code === "no-cut")).toBe(false);
    expect(result.issues.some((i) => i.code === "open-outline" && i.level === "error")).toBe(true);
  });
});

describe("fold planner", () => {
  const square: [number, number][] = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];

  it("splits a square on a single crease", () => {
    const plan = buildFoldPlan([square], [{ a: [50, 0], b: [50, 100], role: "crease" }], 90)!;
    expect(plan).not.toBeNull();
    expect(plan.panels).toHaveLength(2);
    expect(plan.folds).toBe(1);
    expect(plan.connected).toBe(true);
    const root = plan.panels.find((p) => p.parent === null)!;
    const child = plan.panels.find((p) => p.parent !== null)!;
    expect(root.role).toBe("bottom");
    expect(child.parent).toBe(root.id);
    expect(child.hinge).not.toBeNull();
    expect(child.foldDeg).toBe(90);
    close(area(root.polygon), 5000);
    close(area(child.polygon), 5000);
  });

  it("uses the provided fold angle and marks glue/perf roles", () => {
    const plan = buildFoldPlan(
      [square],
      [
        { a: [50, 0], b: [50, 100], role: "crease" },
        { a: [50, 40], b: [100, 40], role: "perf" },
        { a: [0, 80], b: [50, 80], role: "glue" },
      ],
      120,
    )!;
    expect(plan.panels).toHaveLength(4);
    expect(plan.folds).toBe(3);
    expect(plan.connected).toBe(true);
    const roles = plan.panels.map((p) => p.role).sort();
    expect(roles).toEqual(["bottom", "glue", "wall", "wall"]);
    const areas = plan.panels.map((p) => Math.abs(area(p.polygon))).sort((x, y) => x - y);
    close(areas[0], 1000);
    close(areas[1], 2000);
    close(areas[2], 3000);
    close(areas[3], 4000);
    const folded = plan.panels.filter((p) => p.parent !== null);
    expect(folded.every((p) => p.foldDeg === 120)).toBe(true);
  });

  it("marks a perforation hinge as a lid", () => {
    const plan = buildFoldPlan([square], [{ a: [50, 0], b: [50, 100], role: "perf" }], 90)!;
    expect(plan.panels).toHaveLength(2);
    expect(plan.folds).toBe(1);
    expect(plan.panels.map((p) => p.role).sort()).toEqual(["bottom", "lid"]);
  });

  it("splits a 2x2 grid along crossing creases", () => {
    const plan = buildFoldPlan(
      [square],
      [
        { a: [50, 0], b: [50, 100], role: "crease" },
        { a: [0, 50], b: [100, 50], role: "crease" },
      ],
      90,
    )!;
    expect(plan.panels).toHaveLength(4);
    expect(plan.folds).toBe(3);
    expect(plan.connected).toBe(true);
    const folded = plan.panels.filter((p) => p.parent !== null);
    for (const p of folded) {
      expect(p.hinge).not.toBeNull();
      const len = Math.hypot(p.hinge![1][0] - p.hinge![0][0], p.hinge![1][1] - p.hinge![0][1]);
      close(len, 50, 0.05);
    }
  });

  it("leaves a cell intact when a crease stops inside it", () => {
    const plan = buildFoldPlan([square], [{ a: [50, 30], b: [50, 70], role: "crease" }], 90)!;
    expect(plan.panels).toHaveLength(1);
    expect(plan.folds).toBe(0);
    expect(plan.insideLines).toBe(1);
    expect(plan.unmatched).toHaveLength(0);
  });

  it("ignores degenerate fold lines and records lines outside the blank", () => {
    const plan = buildFoldPlan(
      [square],
      [
        { a: [10, 10], b: [10, 10.1], role: "crease" },
        { a: [200, 0], b: [200, 100], role: "crease" },
      ],
      90,
    )!;
    expect(plan.panels).toHaveLength(1);
    expect(plan.folds).toBe(0);
    expect(plan.unmatched).toHaveLength(1);
    expect(plan.connected).toBe(true);
  });

  it("returns null without rings", () => {
    expect(buildFoldPlan([], [])).toBeNull();
  });
});

function area(ring: [number, number][]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    s += x0 * y1 - x1 * y0;
  }
  return s / 2;
}

describe("round trip: CreaseOS export → import", () => {
  it("reads the ISO 19593-1 layer names CreaseOS writes", () => {
    expect(guessRole("Cutting")).toBe("cut");
    expect(guessRole("Creasing")).toBe("crease");
    expect(guessRole("REVERSE_CREASE")).toBe("crease");
    expect(guessRole("PARTIAL_CUT")).toBe("crease");
    expect(guessRole("PERFORATION")).toBe("perf");
    expect(guessRole("TEAR")).toBe("perf");
  });

  it.each(["reverse-tuck-end", "mailer-box", "shipping-box", "gable-top-carton", "tamper-evident-carton"])(
    "%s comes back with its creases and a closed outline",
    (id) => {
      const d = defaultDieline(getStructure(id)!);
      for (const [name, text] of [
        [`${id}.svg`, dielineToSvg(d)],
        [`${id}.dxf`, dielineToDxf(d)],
      ] as const) {
        const result = importDieline(name, text, { units: "auto" });
        expect(result.issues.filter((i) => i.level === "error"), name).toEqual([]);
        expect(result.creases.length, name).toBe(d.creases.length);
        expect(result.outline.length, name).toBeGreaterThanOrEqual(1);
      }
    },
  );
});
