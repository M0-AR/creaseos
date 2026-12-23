import { clamp, defineStructure, r05, rect } from "./dieline";
import type { Blank } from "./dieline";
import type { BuildInput, CategoryId, DimSpec, PanelRole, StructureDef, Vec2 } from "./types";

type DimTuple = [label: string, min: number, max: number, def: number];
type TuckOpts = {
  topFrom: "front" | "back";
  top: "tuck" | "lid";
  bottom: "tuck" | "lid";
  dust: boolean;
};

const dd = ([label, min, max, def]: DimTuple): DimSpec => ({ label, min, max, default: def });
const dims = (L: DimTuple, W: DimTuple, H: DimTuple) => ({ L: dd(L), W: dd(W), H: dd(H) });

const CARTON: string[] = ["sbs-350", "fbb-400", "sbs-300", "kraft-350", "e-flute-white"];
const CORR: string[] = ["e-flute-white", "e-flute-kraft", "f-flute", "b-flute", "kraft-350"];
const RIGID: string[] = ["rigid-1200", "rigid-1500", "rigid-2000", "sbs-350", "fbb-400"];
const FOOD: string[] = ["e-flute-white", "e-flute-kraft", "kraft-350", "f-flute", "sbs-350"];
const CARD: string[] = ["sbs-350", "fbb-400", "sbs-300", "kraft-350"];

function S(
  id: string,
  name: string,
  code: string,
  category: CategoryId,
  blurb: string,
  dimSpecs: { L: DimSpec; W: DimSpec; H: DimSpec },
  materials: string[],
  build: (input: BuildInput, b: Blank) => void,
): StructureDef {
  return defineStructure({ id, name, code, category, blurb, dims: dimSpecs, materials }, build);
}

function regularVertices(n: number, cx: number, cy: number, rx: number, ry: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

function outwardWall(p1: Vec2, p2: Vec2, h: number): Vec2[] {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = dy / len;
  const ny = -dx / len;
  const a: Vec2 = [p1[0] + nx * h, p1[1] + ny * h];
  const b: Vec2 = [p2[0] + nx * h, p2[1] + ny * h];
  return [a, b, p2, p1];
}

function dustTop(xa: number, xb: number, y: number, depth: number, chamfer: number): Vec2[] {
  return [
    [xa, y],
    [xb, y],
    [xb - chamfer, y + depth],
    [xa + chamfer, y + depth],
  ];
}

function dustBottom(xa: number, xb: number, y: number, depth: number, chamfer: number): Vec2[] {
  return [
    [xa, y],
    [xa + chamfer, y - depth],
    [xb - chamfer, y - depth],
    [xb, y],
  ];
}

function chamferedRect(x: number, y: number, w: number, h: number, cut: number): Vec2[] {
  const c = clamp(cut, 0, Math.min(w, h) * 0.45);
  return [
    [x + c, y],
    [x + w - c, y],
    [x + w, y + c],
    [x + w, y + h - c],
    [x + w - c, y + h],
    [x + c, y + h],
    [x, y + h - c],
    [x, y + c],
  ];
}

function strip(
  b: Blank,
  prefix: string,
  widths: number[],
  height: number,
  folds: number[],
  opts: { names?: string[]; roles?: PanelRole[]; lifts?: number[] } = {},
): void {
  let x = 0;
  widths.forEach((w, i) => {
    const id = `${prefix}-${i + 1}`;
    const prev = i === 0 ? null : `${prefix}-${i}`;
    b.add({
      id,
      name: opts.names?.[i] ?? `${prefix} panel ${i + 1}`,
      parent: prev,
      hinge: i === 0 ? null : [[x, 0], [x, height]],
      polygon: rect(x, 0, w, height),
      foldDeg: i === 0 ? 0 : (folds[i - 1] ?? folds[0] ?? 90),
      role: opts.roles?.[i] ?? (i === 0 ? "wall" : "flap"),
      lift: opts.lifts?.[i] ?? 0,
    });
    x += w;
  });
  b.root(`${prefix}-1`);
}

function polygonTrayFromVerts(L: number, W: number, H: number, verts: Vec2[], b: Blank): void {
  b.add({
    id: "base",
    name: "Base",
    parent: null,
    hinge: null,
    polygon: verts,
    foldDeg: 0,
    role: "bottom",
  });
  verts.forEach((p1, i) => {
    const p2 = verts[(i + 1) % verts.length];
    b.add({
      id: `wall-${i + 1}`,
      name: `Wall ${i + 1}`,
      parent: "base",
      hinge: [p1, p2],
      polygon: outwardWall(p1, p2, H),
      foldDeg: 90,
      role: "wall",
    });
  });
  b.root("base");
  void L;
  void W;
}

function tuckCarton(input: BuildInput, b: Blank, opts: TuckOpts): void {
  const { L, W, H } = input;
  const g = clamp(r05(W * 0.25), 8, 20);
  const xBack = g;
  const xSideA = g + L;
  const xFront = g + L + W;
  const xSideB = g + 2 * L + W;
  const tuckT = clamp(r05(W * 0.35), 8, 30);
  const inset = Math.min(3, L * 0.06);
  const dustD = clamp(r05(W * 0.45), 6, 40);
  const dustCh = Math.min(dustD * 0.55, W * 0.18);

  b.add({
    id: "bottom",
    name: "Bottom lid",
    parent: null,
    hinge: null,
    polygon: rect(xFront, -W, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  if (opts.bottom === "tuck") {
    b.add({
      id: "bottom-tuck",
      name: "Bottom tuck",
      parent: "bottom",
      hinge: [[xFront + inset, -W], [xFront + L - inset, -W]],
      polygon: rect(xFront + inset, -W - tuckT, L - 2 * inset, tuckT),
      foldDeg: 90,
      role: "tuck",
      lift: 0.15,
    });
  }

  b.add({
    id: "front",
    name: "Front wall",
    parent: "bottom",
    hinge: [[xFront, 0], [xFront + L, 0]],
    polygon: rect(xFront, 0, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "side-a",
    name: "Side wall A",
    parent: "front",
    hinge: [[xFront, 0], [xFront, H]],
    polygon: rect(xSideA, 0, W, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "back",
    name: "Back wall",
    parent: "side-a",
    hinge: [[xSideA, 0], [xSideA, H]],
    polygon: rect(xBack, 0, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "glue",
    name: "Glue flap",
    parent: "back",
    hinge: [[xBack, 0], [xBack, H]],
    polygon: rect(0, 0, g, H),
    foldDeg: 90,
    role: "glue",
    lift: 0.2,
  });
  b.add({
    id: "side-b",
    name: "Side wall B",
    parent: "front",
    hinge: [[xFront + L, 0], [xFront + L, H]],
    polygon: rect(xSideB, 0, W, H),
    foldDeg: 90,
    role: "wall",
  });

  const xTop = opts.topFrom === "back" ? xBack : xFront;
  b.add({
    id: "top",
    name: "Top lid",
    parent: opts.topFrom,
    hinge: [[xTop, H], [xTop + L, H]],
    polygon: rect(xTop, H, L, W),
    foldDeg: 90,
    role: "lid",
    lift: 0.1,
  });
  if (opts.top === "tuck") {
    b.add({
      id: "top-tuck",
      name: "Top tuck",
      parent: "top",
      hinge: [[xTop + inset, H + W], [xTop + L - inset, H + W]],
      polygon: rect(xTop + inset, H + W, L - 2 * inset, tuckT),
      foldDeg: 90,
      role: "tuck",
      lift: 0.2,
    });
  }

  if (opts.dust) {
    for (const side of [
      { id: "side-a", x: xSideA },
      { id: "side-b", x: xSideB },
    ]) {
      b.add({
        id: `${side.id}-dust-top`,
        name: "Top dust flap",
        parent: side.id,
        hinge: [[side.x, H], [side.x + W, H]],
        polygon: dustTop(side.x, side.x + W, H, dustD, dustCh),
        foldDeg: 90,
        role: "dust",
      });
      b.add({
        id: `${side.id}-dust-bottom`,
        name: "Bottom dust flap",
        parent: side.id,
        hinge: [[side.x, 0], [side.x + W, 0]],
        polygon: dustBottom(side.x, side.x + W, 0, dustD, dustCh),
        foldDeg: 90,
        role: "dust",
      });
    }
  }
  b.root("bottom");
}

function hingedBox(
  input: BuildInput,
  b: Blank,
  opts: { front: "none" | "tuck" | "skirt"; sides: "none" | "dust" | "skirt" },
): void {
  const { L, W, H } = input;
  const skirt = clamp(r05(H * 0.36), 12, 80);
  const tuckT = clamp(r05(H * 0.5), 10, 50);
  const inset = Math.min(4, L * 0.05);

  b.add({
    id: "base",
    name: "Base",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "front",
    name: "Front wall",
    parent: "base",
    hinge: [[0, 0], [L, 0]],
    polygon: rect(0, -H, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "back",
    name: "Back wall",
    parent: "base",
    hinge: [[0, W], [L, W]],
    polygon: rect(0, W, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "left",
    name: "Left wall",
    parent: "base",
    hinge: [[0, 0], [0, W]],
    polygon: rect(-H, 0, H, W),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "right",
    name: "Right wall",
    parent: "base",
    hinge: [[L, 0], [L, W]],
    polygon: rect(L, 0, H, W),
    foldDeg: 90,
    role: "wall",
  });

  const yLid = W + H;
  b.add({
    id: "lid",
    name: "Hinged lid",
    parent: "back",
    hinge: [[0, yLid], [L, yLid]],
    polygon: rect(0, yLid, L, W),
    foldDeg: 90,
    role: "lid",
    lift: 0.15,
  });

  if (opts.front === "tuck") {
    b.add({
      id: "lid-tuck",
      name: "Front tuck",
      parent: "lid",
      hinge: [[inset, yLid + W], [L - inset, yLid + W]],
      polygon: rect(inset, yLid + W, L - 2 * inset, tuckT),
      foldDeg: 90,
      role: "tuck",
      lift: 0.15,
    });
  } else if (opts.front === "skirt") {
    b.add({
      id: "lid-front-skirt",
      name: "Front skirt",
      parent: "lid",
      hinge: [[0, yLid + W], [L, yLid + W]],
      polygon: rect(0, yLid + W, L, skirt),
      foldDeg: 90,
      role: "wall",
      lift: 0.15,
    });
  }

  if (opts.sides === "dust") {
    const depth = clamp(r05(H * 0.45), 10, 60);
    const ch = Math.min(depth * 0.5, W * 0.12);
    b.add({
      id: "lid-dust-left",
      name: "Lid dust flap (left)",
      parent: "lid",
      hinge: [[0, yLid], [0, yLid + W]],
      polygon: [
        [0, yLid],
        [0, yLid + W],
        [-depth, yLid + W - ch],
        [-depth, yLid + ch],
      ],
      foldDeg: 90,
      role: "dust",
      lift: 0.1,
    });
    b.add({
      id: "lid-dust-right",
      name: "Lid dust flap (right)",
      parent: "lid",
      hinge: [[L, yLid], [L, yLid + W]],
      polygon: [
        [L, yLid],
        [L + depth, yLid + ch],
        [L + depth, yLid + W - ch],
        [L, yLid + W],
      ],
      foldDeg: 90,
      role: "dust",
      lift: 0.1,
    });
  } else if (opts.sides === "skirt") {
    b.add({
      id: "lid-skirt-left",
      name: "Lid left skirt",
      parent: "lid",
      hinge: [[0, yLid], [0, yLid + W]],
      polygon: rect(-skirt, yLid, skirt, W),
      foldDeg: 90,
      role: "wall",
      lift: 0.1,
    });
    b.add({
      id: "lid-skirt-right",
      name: "Lid right skirt",
      parent: "lid",
      hinge: [[L, yLid], [L, yLid + W]],
      polygon: rect(L, yLid, skirt, W),
      foldDeg: 90,
      role: "wall",
      lift: 0.1,
    });
  }
  b.root("base");
}

function displayTray(
  input: BuildInput,
  b: Blank,
  opts: { front: number; side: number; header: number },
): void {
  const { L, W, H } = input;
  const hFront = Math.max(5, r05(H * opts.front));
  const hSide = Math.max(5, r05(H * opts.side));
  const hHeader = opts.header > 0 ? Math.max(8, r05(H * opts.header)) : 0;

  b.add({
    id: "base",
    name: "Base",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "front",
    name: "Front lip",
    parent: "base",
    hinge: [[0, 0], [L, 0]],
    polygon: rect(0, -hFront, L, hFront),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "back",
    name: "Back panel",
    parent: "base",
    hinge: [[0, W], [L, W]],
    polygon: rect(0, W, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "left",
    name: "Left wall",
    parent: "base",
    hinge: [[0, 0], [0, W]],
    polygon: rect(-hSide, 0, hSide, W),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "right",
    name: "Right wall",
    parent: "base",
    hinge: [[L, 0], [L, W]],
    polygon: rect(L, 0, hSide, W),
    foldDeg: 90,
    role: "wall",
  });
  if (hHeader > 0) {
    b.add({
      id: "header",
      name: "Header canopy",
      parent: "back",
      hinge: [[0, W + H], [L, W + H]],
      polygon: rect(0, W + H, L, hHeader),
      foldDeg: 90,
      role: "flap",
      lift: 0.2,
    });
  }
  b.root("base");
}

function pyramidBox(input: BuildInput, b: Blank): void {
  const { L, W, H } = input;
  const verts = rect(0, 0, L, W);
  b.add({
    id: "base",
    name: "Base",
    parent: null,
    hinge: null,
    polygon: verts,
    foldDeg: 0,
    role: "bottom",
  });
  verts.forEach((p1, i) => {
    const p2 = verts[(i + 1) % verts.length];
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len;
    const ny = -dx / len;
    const mid: Vec2 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
    const apothem = Math.hypot(mid[0] - L / 2, mid[1] - W / 2);
    const slant = Math.hypot(H, apothem);
    const apex: Vec2 = [mid[0] + nx * slant, mid[1] + ny * slant];
    const foldDeg = 180 - (Math.atan2(H, apothem) * 180) / Math.PI;
    b.add({
      id: `wall-${i + 1}`,
      name: `Pyramid face ${i + 1}`,
      parent: "base",
      hinge: [p1, p2],
      polygon: [p1, apex, p2],
      foldDeg,
      role: "wall",
    });
  });
  b.root("base");
}

function tentCard(input: BuildInput, b: Blank): void {
  const { L, W, H } = input;
  const foldDeg = 180 - (Math.acos(clamp(W / (2 * H), 0.05, 0.85)) * 180) / Math.PI;
  b.add({
    id: "base",
    name: "Base",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "front",
    name: "Front card",
    parent: "base",
    hinge: [[0, 0], [L, 0]],
    polygon: rect(0, -H, L, H),
    foldDeg,
    role: "wall",
  });
  b.add({
    id: "back",
    name: "Back card",
    parent: "base",
    hinge: [[0, W], [L, W]],
    polygon: rect(0, W, L, H),
    foldDeg,
    role: "wall",
  });
  b.root("base");
}

function ringSleeve(input: BuildInput, b: Blank, n: number): void {
  const { L, W, H } = input;
  const verts = regularVertices(n, L / 2, W / 2, L / 2, W / 2);
  const vecs = verts.map((p, i) => {
    const q = verts[(i + 1) % n];
    return [q[0] - p[0], q[1] - p[1]] as Vec2;
  });
  const lens = vecs.map(([dx, dy]) => Math.hypot(dx, dy));
  const turns = vecs.map((next, i) => {
    const prev = vecs[(i + n - 1) % n];
    return (
      (Math.atan2(prev[0] * next[1] - prev[1] * next[0], prev[0] * next[0] + prev[1] * next[1]) * 180) /
      Math.PI
    );
  });
  const perimeter = lens.reduce((a, v) => a + v, 0);
  const glue = clamp(r05(perimeter * 0.05), 8, 25);
  const widths = [...lens, glue];
  const folds = [...turns.slice(1), turns[0]];
  const names = [...lens.map((_, i) => `Sleeve panel ${i + 1}`), "Glue tab"];
  const roles: PanelRole[] = [...lens.map(() => "wall" as PanelRole), "glue"];
  strip(b, "sleeve", widths, H, folds, { names, roles });
}

function twoPiece(input: BuildInput, b: Blank, split: number): void {
  const { L, W, H, board } = input;
  const hb = r05(H * split);
  const hl = Math.max(1, r05(H - hb));
  const clr = board.caliper + 0.4;
  const L2 = r05(L + 2 * clr);
  const W2 = r05(W + 2 * clr);

  b.add({
    id: "base-bottom",
    name: "Base bottom",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "base-front",
    name: "Base front wall",
    parent: "base-bottom",
    hinge: [[0, 0], [L, 0]],
    polygon: rect(0, -hb, L, hb),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "base-back",
    name: "Base back wall",
    parent: "base-bottom",
    hinge: [[0, W], [L, W]],
    polygon: rect(0, W, L, hb),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "base-left",
    name: "Base left wall",
    parent: "base-bottom",
    hinge: [[0, 0], [0, W]],
    polygon: rect(-hb, 0, hb, W),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "base-right",
    name: "Base right wall",
    parent: "base-bottom",
    hinge: [[L, 0], [L, W]],
    polygon: rect(L, 0, hb, W),
    foldDeg: 90,
    role: "wall",
  });

  const xo = L + hb + 120 + hl;
  b.add({
    id: "lid-top",
    name: "Lid top",
    parent: null,
    hinge: null,
    polygon: rect(xo, 0, L2, W2),
    foldDeg: 0,
    role: "lid",
  });
  b.add({
    id: "lid-front",
    name: "Lid front wall",
    parent: "lid-top",
    hinge: [[xo, 0], [xo + L2, 0]],
    polygon: rect(xo, -hl, L2, hl),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "lid-back",
    name: "Lid back wall",
    parent: "lid-top",
    hinge: [[xo, W2], [xo + L2, W2]],
    polygon: rect(xo, W2, L2, hl),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "lid-left",
    name: "Lid left wall",
    parent: "lid-top",
    hinge: [[xo, 0], [xo, W2]],
    polygon: rect(xo - hl, 0, hl, W2),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "lid-right",
    name: "Lid right wall",
    parent: "lid-top",
    hinge: [[xo + L2, 0], [xo + L2, W2]],
    polygon: rect(xo + L2, 0, hl, W2),
    foldDeg: 90,
    role: "wall",
  });

  b.root("base-bottom");
  b.root("lid-top", { target: [L / 2, W / 2, hb + 0.3], flip: true });
}

function walletFolder(input: BuildInput, b: Blank, tabFactor: number): void {
  const { L, W, H } = input;
  b.add({
    id: "back-cover",
    name: "Back cover",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "gusset-bottom",
    name: "Bottom gusset",
    parent: "back-cover",
    hinge: [[0, 0], [L, 0]],
    polygon: rect(0, -H, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "front-cover",
    name: "Front cover",
    parent: "gusset-bottom",
    hinge: [[0, -H], [L, -H]],
    polygon: rect(0, -H - W, L, W),
    foldDeg: 90,
    role: "lid",
    lift: 0.15,
  });
  b.add({
    id: "gusset-left",
    name: "Left gusset",
    parent: "back-cover",
    hinge: [[0, 0], [0, W]],
    polygon: rect(-H, 0, H, W),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "gusset-right",
    name: "Right gusset",
    parent: "back-cover",
    hinge: [[L, 0], [L, W]],
    polygon: rect(L, 0, H, W),
    foldDeg: 90,
    role: "wall",
  });

  const tabW = Math.min(clamp(r05(L * tabFactor), 12, 70), H * 0.8);
  const tabH = Math.min(clamp(r05(W * 0.28), 20, 60), W * 0.8);
  const y0 = -H - W;
  b.add({
    id: "closure-tab",
    name: "Closure tab",
    parent: "front-cover",
    hinge: [[L, y0 + tabH], [L, y0]],
    polygon: rect(L, y0, tabW, tabH),
    foldDeg: 90,
    role: "flap",
    lift: 0.1,
  });
  b.root("back-cover");
}

function openTopBox(input: BuildInput, b: Blank, frontD: number, sideD: number): void {
  const { L, W, H } = input;
  b.add({
    id: "bottom",
    name: "Bottom",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "front",
    name: "Front wall",
    parent: "bottom",
    hinge: [[0, 0], [L, 0]],
    polygon: rect(0, -H, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "back",
    name: "Back wall",
    parent: "bottom",
    hinge: [[0, W], [L, W]],
    polygon: rect(0, W, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "left",
    name: "Left wall",
    parent: "bottom",
    hinge: [[0, 0], [0, W]],
    polygon: rect(-H, 0, H, W),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "right",
    name: "Right wall",
    parent: "bottom",
    hinge: [[L, 0], [L, W]],
    polygon: rect(L, 0, H, W),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "front-flap",
    name: "Front top flap",
    parent: "front",
    hinge: [[0, -H], [L, -H]],
    polygon: rect(0, -H - frontD, L, frontD),
    foldDeg: 90,
    role: "lid",
    lift: 0.15,
  });
  b.add({
    id: "back-flap",
    name: "Back top flap",
    parent: "back",
    hinge: [[0, W + H], [L, W + H]],
    polygon: rect(0, W + H, L, frontD),
    foldDeg: 90,
    role: "lid",
    lift: 0.2,
  });
  b.add({
    id: "left-flap",
    name: "Left top flap",
    parent: "left",
    hinge: [[-H, 0], [-H, W]],
    polygon: rect(-H - sideD, 0, sideD, W),
    foldDeg: 90,
    role: "lid",
    lift: 0.25,
  });
  b.add({
    id: "right-flap",
    name: "Right top flap",
    parent: "right",
    hinge: [[L + H, 0], [L + H, W]],
    polygon: rect(L + H, 0, sideD, W),
    foldDeg: 90,
    role: "lid",
    lift: 0.3,
  });
  b.root("bottom");
}

function carrierBox(input: BuildInput, b: Blank, handles: boolean): void {
  const { L, W, H } = input;
  const hLow = clamp(r05(H * 0.45), 20, H * 0.6);
  b.add({
    id: "bottom",
    name: "Bottom",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "front",
    name: "Front carry panel",
    parent: "bottom",
    hinge: [[0, 0], [L, 0]],
    polygon: rect(0, -H, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "back",
    name: "Back carry panel",
    parent: "bottom",
    hinge: [[0, W], [L, W]],
    polygon: rect(0, W, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "left",
    name: "Left wall",
    parent: "bottom",
    hinge: [[0, 0], [0, W]],
    polygon: rect(-hLow, 0, hLow, W),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "right",
    name: "Right wall",
    parent: "bottom",
    hinge: [[L, 0], [L, W]],
    polygon: rect(L, 0, hLow, W),
    foldDeg: 90,
    role: "wall",
  });
  if (handles) {
    const grip = clamp(r05(H * 0.15), 15, 40);
    const inset = Math.min(12, L * 0.12);
    b.add({
      id: "front-handle",
      name: "Front handle flap",
      parent: "front",
      hinge: [[inset, -H], [L - inset, -H]],
      polygon: rect(inset, -H - grip, L - 2 * inset, grip),
      foldDeg: 90,
      role: "flap",
      lift: 0.15,
    });
    b.add({
      id: "back-handle",
      name: "Back handle flap",
      parent: "back",
      hinge: [[inset, W + H], [L - inset, W + H]],
      polygon: rect(inset, W + H, L - 2 * inset, grip),
      foldDeg: 90,
      role: "flap",
      lift: 0.2,
    });
  }
  b.root("bottom");
}

function gussetBag(input: BuildInput, b: Blank): void {
  const { L, W, H } = input;
  const flap = clamp(r05(H * 0.14), 25, 80);
  b.add({
    id: "bottom",
    name: "Bottom",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "front",
    name: "Front panel",
    parent: "bottom",
    hinge: [[0, 0], [L, 0]],
    polygon: rect(0, -H, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "back",
    name: "Back panel",
    parent: "bottom",
    hinge: [[0, W], [L, W]],
    polygon: rect(0, W, L, H),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "left",
    name: "Left gusset",
    parent: "bottom",
    hinge: [[0, 0], [0, W]],
    polygon: rect(-H, 0, H, W),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "right",
    name: "Right gusset",
    parent: "bottom",
    hinge: [[L, 0], [L, W]],
    polygon: rect(L, 0, H, W),
    foldDeg: 90,
    role: "wall",
  });
  b.add({
    id: "front-fold",
    name: "Fold-over front top",
    parent: "front",
    hinge: [[0, -H], [L, -H]],
    polygon: rect(0, -H - flap, L, flap),
    foldDeg: 90,
    role: "lid",
    lift: 0.1,
  });
  b.add({
    id: "back-fold",
    name: "Fold-over back top",
    parent: "back",
    hinge: [[0, W + H], [L, W + H]],
    polygon: rect(0, W + H, L, flap),
    foldDeg: 90,
    role: "lid",
    lift: 0.15,
  });
  b.root("bottom");
}

function flatBag(input: BuildInput, b: Blank): void {
  const { L, W } = input;
  const flap = clamp(r05(L * 0.18), 20, 60);
  b.add({
    id: "back",
    name: "Back panel",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "front",
    name: "Front panel",
    parent: "back",
    hinge: [[0, 0], [0, W]],
    polygon: rect(-L, 0, L, W),
    foldDeg: 180,
    role: "flap",
  });
  b.add({
    id: "closure",
    name: "Closure flap",
    parent: "back",
    hinge: [[0, W], [L, W]],
    polygon: rect(0, W, L, flap),
    foldDeg: 180,
    role: "flap",
  });
  b.root("back");
}

function envelopeCard(input: BuildInput, b: Blank): void {
  const { L, W, H } = input;
  const fb = clamp(r05(W * 0.3), 15, 50);
  const fs = clamp(r05(L * 0.18), 15, 60);
  const tw = Math.min(L * 0.15, 30);
  b.add({
    id: "back",
    name: "Envelope back",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, L, W),
    foldDeg: 0,
    role: "bottom",
  });
  b.add({
    id: "top-flap",
    name: "Top flap",
    parent: "back",
    hinge: [[0, W], [L, W]],
    polygon: [
      [0, W],
      [L, W],
      [L - tw, W + H],
      [tw, W + H],
    ],
    foldDeg: 180,
    role: "flap",
  });
  b.add({
    id: "bottom-flap",
    name: "Bottom flap",
    parent: "back",
    hinge: [[0, 0], [L, 0]],
    polygon: [
      [0, 0],
      [tw, -fb],
      [L - tw, -fb],
      [L, 0],
    ],
    foldDeg: 180,
    role: "flap",
  });
  b.add({
    id: "left-flap",
    name: "Left side flap",
    parent: "back",
    hinge: [[0, 0], [0, W]],
    polygon: rect(-fs, 0, fs, W),
    foldDeg: 180,
    role: "flap",
  });
  b.add({
    id: "right-flap",
    name: "Right side flap",
    parent: "back",
    hinge: [[L, 0], [L, W]],
    polygon: rect(L, 0, fs, W),
    foldDeg: 180,
    role: "flap",
  });
  b.root("back");
}

export const FAMILY_STRUCTURES: StructureDef[] = [
  S(
    "full-tuck-end",
    "Full Tuck End Carton",
    "DM-TUCK-01",
    "tuck",
    "Reverse tuck carton with top and bottom tuck flaps plus dust flaps for a secure retail closure.",
    dims(["Length", 20, 400, 90], ["Width", 12, 300, 60], ["Height", 20, 500, 120]),
    CARTON,
    (d, b) => tuckCarton(d, b, { topFrom: "back", top: "tuck", bottom: "tuck", dust: true }),
  ),
  S(
    "seal-end",
    "Seal End Carton",
    "DM-TUCK-02",
    "tuck",
    "Seal end carton with glued top and bottom seams and dust flaps, suited to high-speed filling lines.",
    dims(["Length", 20, 400, 100], ["Width", 15, 300, 70], ["Height", 20, 500, 130]),
    CARTON,
    (d, b) => tuckCarton(d, b, { topFrom: "back", top: "lid", bottom: "lid", dust: true }),
  ),
  S(
    "tuck-top-carton",
    "Tuck Top Carton",
    "DM-TUCK-03",
    "tuck",
    "Tuck top carton with a hinged top tuck and glued bottom seam for fast hand packing.",
    dims(["Length", 25, 400, 100], ["Width", 15, 300, 50], ["Height", 20, 500, 140]),
    CARTON,
    (d, b) => tuckCarton(d, b, { topFrom: "back", top: "tuck", bottom: "lid", dust: true }),
  ),
  S(
    "straight-tuck-mailer",
    "Straight Tuck Mailer",
    "DM-TUCK-04",
    "mailer",
    "Straight tuck end mailer carton with tuck closures at both ends for e-commerce despatch.",
    dims(["Length", 40, 600, 220], ["Width", 20, 400, 120], ["Height", 30, 400, 75]),
    CARTON,
    (d, b) => tuckCarton(d, b, { topFrom: "back", top: "tuck", bottom: "tuck", dust: true }),
  ),
  S(
    "ecommerce-mailer",
    "E-commerce Mailer Box",
    "DM-TUCK-05",
    "mailer",
    "E-commerce mailer box with a hinged tuck lid, bottom tuck and dust flaps for protective shipping.",
    dims(["Length", 40, 600, 240], ["Width", 25, 400, 150], ["Height", 30, 400, 90]),
    CARTON,
    (d, b) => tuckCarton(d, b, { topFrom: "back", top: "tuck", bottom: "tuck", dust: true }),
  ),
  S(
    "document-mailer",
    "Document Mailer",
    "DM-TUCK-06",
    "mailer",
    "Slim document mailer with a tuck top, tucked base and side dust flaps for paper despatch.",
    dims(["Length", 40, 500, 230], ["Width", 20, 300, 60], ["Height", 30, 350, 45]),
    CARTON,
    (d, b) => tuckCarton(d, b, { topFrom: "back", top: "tuck", bottom: "tuck", dust: true }),
  ),
  S(
    "one-piece-shipper",
    "One Piece Shipper",
    "DM-TUCK-07",
    "shipping",
    "One piece shipper carton with a hinged top tuck and double dust flaps for transit protection.",
    dims(["Length", 60, 800, 300], ["Width", 40, 500, 200], ["Height", 40, 500, 160]),
    CORR,
    (d, b) => tuckCarton(d, b, { topFrom: "front", top: "tuck", bottom: "tuck", dust: true }),
  ),
  S(
    "donut-box",
    "Donut Box",
    "DM-HINGE-01",
    "food",
    "Square hinged-lid donut box with a tuck closure and dust side flaps to keep pastries secure.",
    dims(["Length", 120, 400, 220], ["Width", 120, 400, 220], ["Height", 25, 200, 55]),
    FOOD,
    (d, b) => hingedBox(d, b, { front: "tuck", sides: "dust" }),
  ),
  S(
    "takeaway-box",
    "Takeaway Box",
    "DM-HINGE-02",
    "food",
    "Hinged takeaway food box with a tuck front closure and dust side flaps for hot meals.",
    dims(["Length", 100, 400, 200], ["Width", 80, 320, 150], ["Height", 40, 400, 110]),
    FOOD,
    (d, b) => hingedBox(d, b, { front: "tuck", sides: "dust" }),
  ),
  S(
    "burger-clamshell",
    "Burger Clamshell",
    "DM-HINGE-03",
    "food",
    "Hinged burger clamshell with a tuck front lock and plain sides for quick one-hand opening.",
    dims(["Length", 100, 400, 180], ["Width", 80, 300, 140], ["Height", 30, 250, 80]),
    FOOD,
    (d, b) => hingedBox(d, b, { front: "tuck", sides: "none" }),
  ),
  S(
    "bakery-box",
    "Bakery Box",
    "DM-HINGE-04",
    "food",
    "Hinged bakery box with a deep front skirt and dust side flaps for cakes and pastries.",
    dims(["Length", 140, 500, 260], ["Width", 100, 400, 180], ["Height", 45, 350, 120]),
    FOOD,
    (d, b) => hingedBox(d, b, { front: "skirt", sides: "dust" }),
  ),
  S(
    "cookie-box",
    "Cookie Box",
    "DM-HINGE-05",
    "food",
    "Hinged cookie box with a tuck front closure and dust side flaps for stackable retail packs.",
    dims(["Length", 100, 400, 200], ["Width", 70, 300, 140], ["Height", 30, 250, 65]),
    FOOD,
    (d, b) => hingedBox(d, b, { front: "tuck", sides: "dust" }),
  ),
  S(
    "pastry-box",
    "Pastry Box",
    "DM-HINGE-06",
    "food",
    "Hinged pastry box with a full front skirt and side skirts that fold over the base.",
    dims(["Length", 120, 500, 240], ["Width", 90, 400, 160], ["Height", 40, 300, 90]),
    FOOD,
    (d, b) => hingedBox(d, b, { front: "skirt", sides: "skirt" }),
  ),
  S(
    "wing-mailer",
    "Wing Mailer",
    "DM-HINGE-07",
    "mailer",
    "Wing mailer with a hinged lid, front tuck and dust wings for flat product despatch.",
    dims(["Length", 100, 500, 220], ["Width", 80, 350, 140], ["Height", 40, 300, 90]),
    CORR,
    (d, b) => hingedBox(d, b, { front: "tuck", sides: "dust" }),
  ),
  S(
    "hinged-lid-shipper",
    "Hinged Lid Shipper",
    "DM-HINGE-08",
    "shipping",
    "Heavy duty hinged lid shipper with front and side skirts for repeated transit handling.",
    dims(["Length", 180, 800, 360], ["Width", 120, 600, 280], ["Height", 80, 600, 240]),
    CORR,
    (d, b) => hingedBox(d, b, { front: "skirt", sides: "skirt" }),
  ),
  S(
    "magnetic-book-box",
    "Magnetic Book Box",
    "DM-HINGE-09",
    "rigid",
    "Rigid magnetic book box with a hinged lid, front skirt and side skirts in rigid board.",
    dims(["Length", 130, 500, 230], ["Width", 90, 400, 170], ["Height", 25, 200, 45]),
    RIGID,
    (d, b) => hingedBox(d, b, { front: "skirt", sides: "skirt" }),
  ),
  S(
    "open-tray",
    "Open Top Tray",
    "DM-TRAY-01",
    "tray",
    "Open top tray with dust flaps on all four walls for quick packing and product presentation.",
    dims(["Length", 60, 600, 200], ["Width", 40, 400, 140], ["Height", 15, 300, 60]),
    CARTON,
    (d, b) => openTopBox(d, b, r05(d.W * 0.35), r05(d.L * 0.25)),
  ),
  S(
    "lipped-tray",
    "Lipped Tray",
    "DM-TRAY-02",
    "tray",
    "Lipped tray with deeper full flaps on every wall for a stronger rim and easy stacking.",
    dims(["Length", 60, 600, 180], ["Width", 40, 400, 120], ["Height", 15, 250, 50]),
    CARTON,
    (d, b) => openTopBox(d, b, r05(d.W * 0.5), r05(d.L * 0.5)),
  ),
  S(
    "nesting-tray",
    "Nesting Tray",
    "DM-TRAY-03",
    "tray",
    "Nesting tray with shallow top flaps sized to the wall height so empty trays stack flat.",
    dims(["Length", 60, 600, 220], ["Width", 40, 400, 150], ["Height", 20, 200, 55]),
    CARTON,
    (d, b) => openTopBox(d, b, r05(Math.min(d.W, d.H) * 0.5), r05(Math.min(d.L, d.H) * 0.5)),
  ),
  S(
    "shelf-ready-tray",
    "Shelf Ready Tray",
    "DM-DISP-01",
    "display",
    "Shelf ready retail tray with a low front lip and tall sides for high visibility on shelf.",
    dims(["Shelf width", 120, 600, 300], ["Shelf depth", 80, 400, 200], ["Back height", 60, 400, 160]),
    CARTON,
    (d, b) => displayTray(d, b, { front: 0.25, side: 0.65, header: 0 }),
  ),
  S(
    "header-display",
    "Header Display",
    "DM-DISP-02",
    "display",
    "Counter display tray with a low front, mid side walls and a folded header canopy.",
    dims(["Display width", 100, 500, 240], ["Display depth", 80, 400, 160], ["Back height", 80, 400, 180]),
    CARTON,
    (d, b) => displayTray(d, b, { front: 0.22, side: 0.6, header: 0.3 }),
  ),
  S(
    "floor-display",
    "Floor Display",
    "DM-DISP-03",
    "display",
    "Floor standing display tray with a low front lip, deep sides and a tall header canopy.",
    dims(["Display width", 150, 700, 360], ["Display depth", 120, 500, 260], ["Back height", 150, 600, 320]),
    CORR,
    (d, b) => displayTray(d, b, { front: 0.15, side: 0.8, header: 0.35 }),
  ),
  S(
    "tent-card",
    "Tent Card",
    "DM-DISP-04",
    "display",
    "Self standing tent card with a base and two angled panels that meet at the top.",
    dims(["Length", 60, 400, 140], ["Width", 40, 300, 100], ["Height", 50, 400, 140]),
    CARD,
    (d, b) => tentCard(d, b),
  ),
  S(
    "triangle-tray",
    "Triangle Tray",
    "DM-POLY-01",
    "tray",
    "Three sided tray with a triangular base and upright walls for gift sets and sampler packs.",
    dims(["Side length", 40, 400, 120], ["Depth", 40, 400, 120], ["Wall height", 15, 250, 45]),
    CARTON,
    (d, b) => polygonTrayFromVerts(d.L, d.W, d.H, regularVertices(3, d.L / 2, d.W / 2, d.L / 2, d.W / 2), b),
  ),
  S(
    "pentagon-tray",
    "Pentagon Tray",
    "DM-POLY-02",
    "tray",
    "Five sided tray with a pentagonal base and walls that fold up around the perimeter.",
    dims(["Length", 60, 500, 140], ["Depth", 60, 500, 140], ["Wall height", 15, 250, 45]),
    CARTON,
    (d, b) => polygonTrayFromVerts(d.L, d.W, d.H, regularVertices(5, d.L / 2, d.W / 2, d.L / 2, d.W / 2), b),
  ),
  S(
    "hexagon-tray",
    "Hexagon Tray",
    "DM-POLY-03",
    "tray",
    "Six sided tray with a hexagonal base and fold-up walls for premium confectionery and gifts.",
    dims(["Length", 80, 500, 160], ["Depth", 80, 500, 140], ["Wall height", 15, 250, 45]),
    CARTON,
    (d, b) => polygonTrayFromVerts(d.L, d.W, d.H, regularVertices(6, d.L / 2, d.W / 2, d.L / 2, d.W / 2), b),
  ),
  S(
    "heptagon-tray",
    "Heptagon Tray",
    "DM-POLY-04",
    "tray",
    "Seven sided tray with a heptagonal base and upright walls for distinctive retail sets.",
    dims(["Length", 90, 500, 160], ["Depth", 90, 500, 150], ["Wall height", 15, 250, 45]),
    CARTON,
    (d, b) => polygonTrayFromVerts(d.L, d.W, d.H, regularVertices(7, d.L / 2, d.W / 2, d.L / 2, d.W / 2), b),
  ),
  S(
    "octagon-tray",
    "Octagon Tray",
    "DM-POLY-05",
    "tray",
    "Eight sided tray with an octagonal base and fold-up walls for gift and presentation packs.",
    dims(["Length", 100, 500, 170], ["Depth", 100, 500, 170], ["Wall height", 15, 250, 45]),
    CARTON,
    (d, b) => polygonTrayFromVerts(d.L, d.W, d.H, regularVertices(8, d.L / 2, d.W / 2, d.L / 2, d.W / 2), b),
  ),
  S(
    "nonagon-tray",
    "Nonagon Tray",
    "DM-POLY-06",
    "tray",
    "Nine sided tray with a nonagonal base and short walls for multi-piece presentation packs.",
    dims(["Length", 100, 500, 170], ["Depth", 100, 500, 170], ["Wall height", 15, 250, 45]),
    CARTON,
    (d, b) => polygonTrayFromVerts(d.L, d.W, d.H, regularVertices(9, d.L / 2, d.W / 2, d.L / 2, d.W / 2), b),
  ),
  S(
    "decagon-tray",
    "Decagon Tray",
    "DM-POLY-07",
    "tray",
    "Ten sided tray with a decagonal base and upright walls for round gift and sampler packs.",
    dims(["Length", 100, 500, 180], ["Depth", 100, 500, 180], ["Wall height", 15, 250, 45]),
    CARTON,
    (d, b) => polygonTrayFromVerts(d.L, d.W, d.H, regularVertices(10, d.L / 2, d.W / 2, d.L / 2, d.W / 2), b),
  ),
  S(
    "dodecagon-tray",
    "Dodecagon Tray",
    "DM-POLY-08",
    "tray",
    "Twelve sided tray with a dodecagonal base and upright walls for smooth circular presentation.",
    dims(["Length", 100, 500, 180], ["Depth", 100, 500, 180], ["Wall height", 15, 250, 45]),
    CARTON,
    (d, b) => polygonTrayFromVerts(d.L, d.W, d.H, regularVertices(12, d.L / 2, d.W / 2, d.L / 2, d.W / 2), b),
  ),
  S(
    "round-tray",
    "Round Tray",
    "DM-POLY-09",
    "tray",
    "Round tray approximated with twenty four sides for cakes, candles and circular gift sets.",
    dims(["Diameter", 80, 500, 180], ["Depth", 80, 500, 180], ["Wall height", 15, 250, 50]),
    CARTON,
    (d, b) => polygonTrayFromVerts(d.L, d.W, d.H, regularVertices(24, d.L / 2, d.W / 2, d.L / 2, d.W / 2), b),
  ),
  S(
    "pyramid-box",
    "Pyramid Box",
    "DM-POLY-10",
    "tray",
    "Four sided pyramid box with triangular faces that fold up from a rectangular base to an apex.",
    dims(["Base length", 60, 500, 160], ["Base width", 60, 500, 160], ["Height", 30, 400, 110]),
    CARTON,
    (d, b) => pyramidBox(d, b),
  ),
  S(
    "tri-sleeve",
    "Triangle Sleeve",
    "DM-SLV-01",
    "sleeve",
    "Three panel wrap sleeve that folds around a triangular product and closes with a glue tab.",
    dims(["Face length", 30, 300, 90], ["Face depth", 30, 300, 90], ["Sleeve height", 20, 250, 45]),
    CARTON,
    (d, b) => ringSleeve(d, b, 3),
  ),
  S(
    "square-sleeve",
    "Square Sleeve",
    "DM-SLV-02",
    "sleeve",
    "Four panel square wrap sleeve with a glue tab for boxed confectionery and small gifts.",
    dims(["Face length", 40, 300, 100], ["Face depth", 40, 300, 100], ["Sleeve height", 20, 250, 45]),
    CARTON,
    (d, b) => ringSleeve(d, b, 4),
  ),
  S(
    "pent-sleeve",
    "Pentagon Sleeve",
    "DM-SLV-03",
    "sleeve",
    "Five panel pentagonal wrap sleeve that folds around a prism shaped product with one glue joint.",
    dims(["Face length", 50, 320, 110], ["Face depth", 40, 300, 105], ["Sleeve height", 20, 250, 45]),
    CARTON,
    (d, b) => ringSleeve(d, b, 5),
  ),
  S(
    "hex-sleeve",
    "Hexagon Sleeve",
    "DM-SLV-04",
    "sleeve",
    "Six panel hexagonal wrap sleeve for jars, bottles and gift packs with a single glue tab.",
    dims(["Face length", 50, 320, 120], ["Face depth", 40, 300, 105], ["Sleeve height", 20, 250, 45]),
    CARTON,
    (d, b) => ringSleeve(d, b, 6),
  ),
  S(
    "hept-sleeve",
    "Heptagon Sleeve",
    "DM-SLV-05",
    "sleeve",
    "Seven panel heptagonal wrap sleeve with a continuous scored band and one glue joint.",
    dims(["Face length", 50, 320, 120], ["Face depth", 50, 320, 115], ["Sleeve height", 20, 250, 45]),
    CARTON,
    (d, b) => ringSleeve(d, b, 7),
  ),
  S(
    "oct-sleeve",
    "Octagon Sleeve",
    "DM-SLV-06",
    "sleeve",
    "Eight panel octagonal wrap sleeve for round and multi-sided packs with a glued closure.",
    dims(["Face length", 50, 320, 120], ["Face depth", 50, 320, 120], ["Sleeve height", 20, 250, 45]),
    CARTON,
    (d, b) => ringSleeve(d, b, 8),
  ),
  S(
    "nonagon-sleeve",
    "Nonagon Sleeve",
    "DM-SLV-07",
    "sleeve",
    "Nine panel wrap sleeve with narrow scored faces for smooth curved presentation.",
    dims(["Face length", 50, 320, 120], ["Face depth", 50, 320, 120], ["Sleeve height", 20, 250, 45]),
    CARTON,
    (d, b) => ringSleeve(d, b, 9),
  ),
  S(
    "dec-sleeve",
    "Decagon Sleeve",
    "DM-SLV-08",
    "sleeve",
    "Ten panel decagonal wrap sleeve with a fine faceted look and a single glue tab.",
    dims(["Face length", 50, 320, 130], ["Face depth", 50, 320, 130], ["Sleeve height", 20, 250, 45]),
    CARTON,
    (d, b) => ringSleeve(d, b, 10),
  ),
  S(
    "cup-sleeve",
    "Cup Sleeve",
    "DM-SLV-09",
    "sleeve",
    "Twelve sided cup sleeve that wraps a takeaway cup and glues at the back seam.",
    dims(["Cup diameter", 50, 160, 80], ["Cup depth", 50, 160, 80], ["Band height", 20, 120, 40]),
    CARTON,
    (d, b) => ringSleeve(d, b, 12),
  ),
  S(
    "jar-sleeve",
    "Jar Sleeve",
    "DM-SLV-10",
    "sleeve",
    "Fourteen sided jar sleeve for candles, preserves and cosmetics with a clean glued seam.",
    dims(["Jar diameter", 40, 180, 75], ["Jar depth", 40, 180, 75], ["Band height", 20, 150, 50]),
    CARTON,
    (d, b) => ringSleeve(d, b, 14),
  ),
  S(
    "bottle-band",
    "Bottle Band",
    "DM-SLV-11",
    "sleeve",
    "Sixteen sided bottle band that wraps a bottle neck or body with a neat glued back seam.",
    dims(["Bottle diameter", 40, 180, 75], ["Bottle depth", 40, 180, 75], ["Band height", 15, 100, 35]),
    CARTON,
    (d, b) => ringSleeve(d, b, 16),
  ),
  S(
    "drum-band",
    "Drum Band",
    "DM-SLV-12",
    "sleeve",
    "Twenty sided drum band for large round tubs and drums with a smooth curved wrap.",
    dims(["Drum diameter", 80, 400, 180], ["Drum depth", 80, 400, 180], ["Band height", 20, 150, 50]),
    CORR,
    (d, b) => ringSleeve(d, b, 20),
  ),
  S(
    "slipcase",
    "Slipcase",
    "DM-SLV-13",
    "sleeve",
    "Three panel slipcase with a spine and two covers, open on one edge for books and rigid boxes.",
    dims(["Cover width", 80, 400, 210], ["Case height", 120, 400, 285], ["Spine width", 15, 120, 35]),
    RIGID,
    (d, b) =>
      strip(b, "slipcase", [d.L, d.H, d.L], d.W, [90, 90], {
        names: ["Back cover", "Spine", "Front cover"],
        roles: ["bottom", "wall", "lid"],
        lifts: [0, 0, 0.1],
      }),
  ),
  S(
    "tri-fold-card",
    "Tri-fold Card",
    "DM-CRD-01",
    "card",
    "Three panel roll-fold card with two parallel scores for invitations, leaflets and menus.",
    dims(["Inside panel width", 40, 300, 99], ["Card height", 40, 350, 210], ["Fold panel width", 40, 300, 99]),
    CARD,
    (d, b) =>
      strip(b, "trifold", [d.L, d.H, d.H], d.W, [180, 180], {
        names: ["Inside panel", "Second panel", "Cover panel"],
        roles: ["bottom", "flap", "flap"],
      }),
  ),
  S(
    "gate-fold-card",
    "Gate-fold Card",
    "DM-CRD-02",
    "card",
    "Gate-fold card with two side panels that meet over a centre panel for invitations and menus.",
    dims(["Center panel width", 40, 300, 100], ["Card height", 40, 350, 210], ["Gate panel width", 30, 220, 60]),
    CARD,
    (d, b) =>
      strip(b, "gatefold", [d.H, d.L, d.H], d.W, [180, 180], {
        names: ["Left gate", "Center panel", "Right gate"],
        roles: ["flap", "bottom", "flap"],
      }),
  ),
  S(
    "concertina-card",
    "Concertina Card",
    "DM-CRD-03",
    "card",
    "Four panel accordion fold card with three scores for timelines, leaflets and mini guides.",
    dims(["Panel width", 30, 250, 85], ["Card height", 40, 300, 170], ["Thickness", 0.2, 4, 0.4]),
    CARD,
    (d, b) =>
      strip(b, "concertina", [d.L, d.L, d.L, d.L], d.W, [180, 180, 180], {
        names: ["Panel 1", "Panel 2", "Panel 3", "Panel 4"],
        roles: ["bottom", "flap", "flap", "flap"],
      }),
  ),
  S(
    "book-jacket",
    "Book Jacket",
    "DM-CRD-04",
    "card",
    "Five panel book jacket with two cover panels, a spine panel and fold-in flaps.",
    dims(["Cover width", 100, 400, 220], ["Spine width", 15, 120, 30], ["Cover height", 150, 450, 280]),
    CARD,
    (d, b) => {
      const f = clamp(r05(d.L * 0.35), 30, 90);
      strip(b, "jacket", [f, d.L, d.W, d.L, f], d.H, [90, 90, 90, 90], {
        names: ["Left flap", "Back cover", "Spine", "Front cover", "Right flap"],
        roles: ["flap", "bottom", "wall", "lid", "flap"],
        lifts: [0, 0, 0, 0, 0.1],
      });
    },
  ),
  S(
    "swing-tag",
    "Swing Tag",
    "DM-CRD-05",
    "card",
    "Flat swing tag with clipped top corners for apparel, gifts and retail labelling.",
    dims(["Tag width", 25, 200, 70], ["Tag height", 40, 300, 120], ["Thickness", 0.2, 4, 0.4]),
    CARD,
    (d, b) => {
      const c = clamp(r05(Math.min(d.L, d.W) * 0.15), 2, 16);
      b.add({
        id: "tag",
        name: "Tag blank",
        parent: null,
        hinge: null,
        polygon: [
          [0, 0],
          [d.L, 0],
          [d.L, d.W - c],
          [d.L - c, d.W],
          [c, d.W],
          [0, d.W - c],
        ],
        foldDeg: 0,
        role: "flap",
      });
      b.root("tag");
    },
  ),
  S(
    "bookmark",
    "Bookmark",
    "DM-CRD-06",
    "card",
    "Slim flat bookmark with chamfered corners for books, inserts and printed giveaways.",
    dims(["Bookmark width", 15, 120, 50], ["Bookmark height", 80, 350, 180], ["Thickness", 0.2, 4, 0.4]),
    CARD,
    (d, b) => {
      const c = clamp(r05(d.L * 0.25), 2, 12);
      b.add({
        id: "bookmark",
        name: "Bookmark blank",
        parent: null,
        hinge: null,
        polygon: chamferedRect(0, 0, d.L, d.W, c),
        foldDeg: 0,
        role: "flap",
      });
      b.root("bookmark");
    },
  ),
  S(
    "coaster",
    "Coaster",
    "DM-CRD-07",
    "card",
    "Single piece coaster with chamfered corners for promotions, bars and table settings.",
    dims(["Coaster width", 50, 200, 95], ["Coaster height", 50, 200, 95], ["Thickness", 0.2, 4, 0.4]),
    CARD,
    (d, b) => {
      const c = clamp(r05(Math.min(d.L, d.W) * 0.22), 2, 20);
      b.add({
        id: "coaster",
        name: "Coaster blank",
        parent: null,
        hinge: null,
        polygon: chamferedRect(0, 0, d.L, d.W, c),
        foldDeg: 0,
        role: "flap",
      });
      b.root("coaster");
    },
  ),
  S(
    "envelope",
    "Envelope",
    "DM-CRD-08",
    "card",
    "Flat envelope blank with a top flap, bottom flap and side flaps that fold in around the contents.",
    dims(["Envelope width", 80, 400, 220], ["Envelope height", 60, 350, 110], ["Flap depth", 20, 150, 45]),
    CARD,
    (d, b) => envelopeCard(d, b),
  ),
  S(
    "two-piece-mailer",
    "Two Piece Mailer",
    "DM-2PC-01",
    "mailer",
    "Two piece mailer with a separate tray base and telescoping lid for premium e-commerce despatch.",
    dims(["Length", 80, 600, 220], ["Width", 60, 400, 140], ["Height", 60, 400, 160]),
    CARTON,
    (d, b) => twoPiece(d, b, 0.55),
  ),
  S(
    "two-piece-shipper",
    "Two Piece Shipper",
    "DM-2PC-02",
    "shipping",
    "Two piece telescope shipper with a deep base and a separate lid for heavy or fragile goods.",
    dims(["Length", 100, 800, 320], ["Width", 80, 600, 220], ["Height", 80, 500, 240]),
    CORR,
    (d, b) => twoPiece(d, b, 0.6),
  ),
  S(
    "two-piece-tray",
    "Two Piece Tray",
    "DM-2PC-03",
    "tray",
    "Two piece tray with a shallow base and a matching lid that lifts off to present the contents.",
    dims(["Length", 80, 600, 200], ["Width", 60, 400, 140], ["Height", 50, 300, 100]),
    CARTON,
    (d, b) => twoPiece(d, b, 0.5),
  ),
  S(
    "rigid-lid",
    "Rigid Lid Box",
    "DM-2PC-04",
    "rigid",
    "Rigid style lid and base box with a separate telescoping lid in wrapped rigid board.",
    dims(["Length", 100, 600, 240], ["Width", 80, 400, 160], ["Height", 60, 350, 120]),
    RIGID,
    (d, b) => twoPiece(d, b, 0.5),
  ),
  S(
    "rigid-shoulder-box",
    "Rigid Shoulder Box",
    "DM-2PC-05",
    "rigid",
    "Rigid shoulder neck box with a tall base tray and a separate lid that sits on the shoulder.",
    dims(["Length", 100, 600, 240], ["Width", 80, 400, 160], ["Height", 60, 350, 130]),
    RIGID,
    (d, b) => twoPiece(d, b, 0.58),
  ),
  S(
    "rigid-collar-box",
    "Rigid Collar Box",
    "DM-2PC-06",
    "rigid",
    "Rigid collar box with a base tray and a deep separate lid that covers the base walls.",
    dims(["Length", 100, 600, 220], ["Width", 80, 400, 160], ["Height", 50, 300, 100]),
    RIGID,
    (d, b) => twoPiece(d, b, 0.52),
  ),
  S(
    "document-wallet",
    "Document Wallet",
    "DM-FOLD-02",
    "folder",
    "Document wallet with a gusseted pocket, a fold-over front cover and a side closure tab.",
    dims(["Width", 120, 500, 240], ["Height", 100, 450, 180], ["Gusset depth", 15, 120, 25]),
    CARD,
    (d, b) => walletFolder(d, b, 0.25),
  ),
  S(
    "presentation-folder",
    "Presentation Folder",
    "DM-FOLD-03",
    "folder",
    "Presentation folder with a deeper gusset, fold-over cover and a wider closure tab for proposals.",
    dims(["Width", 150, 500, 310], ["Height", 120, 450, 220], ["Gusset depth", 15, 100, 30]),
    CARD,
    (d, b) => walletFolder(d, b, 0.35),
  ),
  S(
    "ring-binder",
    "Ring Binder",
    "DM-FOLD-04",
    "folder",
    "Ring binder outer cover with back and front covers, a spine panel and a closing tab.",
    dims(["Cover width", 100, 400, 220], ["Binder height", 150, 400, 280], ["Spine width", 15, 80, 30]),
    RIGID,
    (d, b) => {
      const tab = Math.min(clamp(r05(d.W * 0.15), 10, 60), r05(d.H * 0.8));
      strip(b, "binder", [d.L, d.H, d.L, tab], d.W, [90, 90, 90], {
        names: ["Back cover", "Spine", "Front cover", "Closure tab"],
        roles: ["bottom", "wall", "lid", "flap"],
        lifts: [0, 0, 0.1, 0.1],
      });
    },
  ),
  S(
    "cup-carrier",
    "Cup Carrier",
    "DM-CARR-01",
    "carrier",
    "Open cup carrier box with four low walls and tall front and back carry panels.",
    dims(["Length", 100, 500, 220], ["Width", 80, 400, 160], ["Height", 60, 300, 110]),
    CORR,
    (d, b) => carrierBox(d, b, false),
  ),
  S(
    "basket-carrier",
    "Basket Carrier",
    "DM-CARR-02",
    "carrier",
    "Basket style carrier with tall carry panels and fold-over handle flaps for bottles and picnics.",
    dims(["Length", 150, 600, 300], ["Width", 120, 450, 220], ["Height", 100, 400, 180]),
    CORR,
    (d, b) => carrierBox(d, b, true),
  ),
  S(
    "sock-hanger",
    "Sock Hanger",
    "DM-MERCH-01",
    "merchandise",
    "Two panel folded sock hanger card with a rear panel that folds flat behind the front.",
    dims(["Front panel width", 40, 250, 70], ["Card height", 60, 400, 190], ["Rear panel width", 40, 250, 65]),
    CARD,
    (d, b) =>
      strip(b, "sockhanger", [d.L, d.H], d.W, [180], {
        names: ["Front panel", "Rear panel"],
        roles: ["bottom", "flap"],
      }),
  ),
  S(
    "earring-card",
    "Earring Card",
    "DM-MERCH-02",
    "merchandise",
    "Flat earring display card with chamfered corners for jewellery and small accessory packs.",
    dims(["Card width", 40, 300, 90], ["Card height", 50, 350, 120], ["Thickness", 0.2, 4, 0.4]),
    CARD,
    (d, b) => {
      const c = clamp(r05(Math.min(d.L, d.W) * 0.12), 2, 18);
      b.add({
        id: "card",
        name: "Earring card blank",
        parent: null,
        hinge: null,
        polygon: chamferedRect(0, 0, d.L, d.W, c),
        foldDeg: 0,
        role: "flap",
      });
      b.root("card");
    },
  ),
  S(
    "neck-tag",
    "Neck Tag",
    "DM-MERCH-03",
    "merchandise",
    "Flat neck tag with clipped top corners for bottles, apparel and gift labelling.",
    dims(["Tag width", 25, 200, 60], ["Tag height", 40, 300, 110], ["Thickness", 0.2, 4, 0.4]),
    CARD,
    (d, b) => {
      const c = clamp(r05(Math.min(d.L, d.W) * 0.2), 2, 16);
      b.add({
        id: "tag",
        name: "Neck tag blank",
        parent: null,
        hinge: null,
        polygon: [
          [0, 0],
          [d.L, 0],
          [d.L, d.W - c],
          [d.L - c, d.W],
          [c, d.W],
          [0, d.W - c],
        ],
        foldDeg: 0,
        role: "flap",
      });
      b.root("tag");
    },
  ),
  S(
    "round-tag",
    "Round Tag",
    "DM-MERCH-04",
    "merchandise",
    "Round multi-sided tag for bottles, jars and gift packs with a clean circular outline.",
    dims(["Tag width", 30, 200, 70], ["Tag height", 30, 200, 70], ["Thickness", 0.2, 4, 0.4]),
    CARD,
    (d, b) => {
      b.add({
        id: "tag",
        name: "Round tag blank",
        parent: null,
        hinge: null,
        polygon: regularVertices(16, d.L / 2, d.W / 2, d.L / 2, d.W / 2),
        foldDeg: 0,
        role: "flap",
      });
      b.root("tag");
    },
  ),
  S(
    "half-slotted-container",
    "Half Slotted Container",
    "DM-SHIP-01",
    "shipping",
    "Half slotted corrugated container with an open top and half-depth flaps on all four walls.",
    dims(["Length", 150, 900, 400], ["Width", 100, 700, 300], ["Height", 100, 600, 250]),
    CORR,
    (d, b) => openTopBox(d, b, r05(d.W * 0.5), r05(d.L * 0.5)),
  ),
  S(
    "full-overlap-container",
    "Full Overlap Container",
    "DM-SHIP-02",
    "shipping",
    "Full overlap corrugated container with wide outer flaps that meet and overlap across the top.",
    dims(["Length", 150, 900, 400], ["Width", 100, 700, 300], ["Height", 100, 600, 250]),
    CORR,
    (d, b) => openTopBox(d, b, r05(d.W * 0.55), r05(d.L * 0.3)),
  ),
  S(
    "edge-protector",
    "Edge Protector",
    "DM-SHIP-03",
    "shipping",
    "Corner edge protector with two flanges and a locking tab that wraps over pallet and carton edges.",
    dims(["Protector length", 100, 900, 400], ["Panel width", 80, 500, 220], ["Flange depth", 30, 200, 80]),
    CORR,
    (d, b) => {
      const g = clamp(r05(d.H * 0.4), 5, 20);
      strip(b, "edge", [d.H, d.W, d.H, g], d.L, [90, 90, 90], {
        names: ["Top flange", "Front face", "Bottom flange", "Lock tab"],
        roles: ["flap", "wall", "flap", "flap"],
        lifts: [0, 0, 0.15, 0.2],
      });
    },
  ),
  S(
    "food-boat",
    "Food Boat",
    "DM-FOOD-01",
    "food",
    "Open food boat tray with a low front lip and taller back and sides for takeaway snacks.",
    dims(["Length", 80, 400, 180], ["Width", 60, 300, 110], ["Height", 20, 200, 70]),
    FOOD,
    (d, b) => displayTray(d, b, { front: 0.35, side: 0.7, header: 0 }),
  ),
  S(
    "tea-sachet",
    "Tea Sachet",
    "DM-FOOD-02",
    "food",
    "Three panel folded tea sachet with a centre pocket and two side panels that fold flat.",
    dims(["Side panel width", 35, 120, 50], ["Sachet height", 40, 150, 70], ["Center panel width", 35, 120, 50]),
    FOOD,
    (d, b) =>
      strip(b, "sachet", [d.L, d.H, d.L], d.W, [180, 180], {
        names: ["Left panel", "Center panel", "Right panel"],
        roles: ["flap", "bottom", "flap"],
      }),
  ),
  S(
    "boutique-bag",
    "Boutique Bag",
    "DM-BAG-03",
    "bag",
    "Boutique paper bag with side gussets and fold-over top panels for premium retail carry.",
    dims(["Bag width", 80, 500, 220], ["Gusset depth", 30, 250, 90], ["Bag height", 80, 500, 260]),
    CARTON,
    (d, b) => gussetBag(d, b),
  ),
  S(
    "gift-bag",
    "Gift Bag",
    "DM-BAG-04",
    "bag",
    "Compact gift bag with side gussets and folding top edges for small presents and favours.",
    dims(["Bag width", 60, 400, 160], ["Gusset depth", 30, 220, 70], ["Bag height", 80, 450, 210]),
    CARTON,
    (d, b) => gussetBag(d, b),
  ),
  S(
    "flat-bag",
    "Flat Bag",
    "DM-BAG-05",
    "bag",
    "Flat paper bag with a front panel folded over a back panel and a fold-over closure flap.",
    dims(["Bag width", 60, 500, 200], ["Bag height", 80, 600, 280], ["Thickness", 0.2, 4, 0.4]),
    CARTON,
    (d, b) => flatBag(d, b),
  ),
  S(
    "wine-bag",
    "Wine Bag",
    "DM-BAG-06",
    "bag",
    "Tall wine carrier bag with a wide gusset and fold-over top for single bottles.",
    dims(["Bag width", 70, 250, 110], ["Gusset depth", 40, 180, 80], ["Bag height", 150, 500, 330]),
    CORR,
    (d, b) => gussetBag(d, b),
  ),
];
