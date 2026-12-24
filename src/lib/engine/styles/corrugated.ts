// Corrugated transport, retail-ready and interior-fitment structures (batch "corrugated", codes FEFCO xxxx or DM-COR-NN).
// Research notes: creaseos-packaging-research 01 (ECMA/FEFCO catalogues), 03 (construction geometry), 04 (industrial corrugated).
// Code source: FEFCO Code 12th edition (2022), fefco.org/node/541; text copy https://makbet.com.pl/katalogfefco.pdf.
//
// Allowances follow shipping-box (FEFCO 0201) and half-slotted-container: panels are inside L × W × H crease to crease,
// the manufacturer's joint is clamp(0.16 W, 15, 35) mm, and the folded shell measures L × W × H (the outside is about
// 2 × caliper more). One deliberate difference: neighbouring flaps are separated by a real slot. With butting flaps the
// blank union merges them and the slot knife line disappears from the outline.
import { clamp, defineStructure, r05, rect } from "../dieline";
import { centroid } from "../fold";
import type { Blank } from "../dieline";
import type { BuildInput, DimSpec, Mark, Panel, PanelRole, StructureDef, Vec2 } from "../types";

const dim = (label: string, min: number, max: number, def: number): DimSpec => ({ label, min, max, default: def });
const DEG = Math.PI / 180;
/** tan 22.5°: an octagon corner is 135°, so its bisector leaves each wall at 67.5° (GEOM). */
const TAN225 = Math.SQRT2 - 1;

const SHIPPER = ["b-flute", "c-flute", "bc-flute", "e-flute-kraft", "eb-flute"];
const LIGHT = ["e-flute-kraft", "b-flute", "e-flute-white", "f-flute-kraft", "c-flute"];

/** Slot between neighbouring flaps: two board thicknesses, 3–20 mm (rule of thumb; FEFCO gives no figure, note 03). */
export const slotWidth = (caliper: number) => clamp(r05(2 * caliper), 3, 20);
/** Manufacturer's joint: the same rule as shipping-box (FEFCO 0201) in structures.ts. */
export const jointWidth = (W: number) => clamp(r05(W * 0.16), 15, 35);
/** Glue joint ends tapered at 15° (ArtiosCAD StyleMaker, rule of thumb, note 03). */
const jointTaper = (g: number, h: number) => Math.min(r05(g * Math.tan(15 * DEG)), h / 4);

function ellipse(cx: number, cy: number, rx: number, ry: number, n = 20): Vec2[] {
  return Array.from({ length: n }, (_, i) => [cx + rx * Math.cos((i * 2 * Math.PI) / n), cy + ry * Math.sin((i * 2 * Math.PI) / n)] as Vec2);
}

/** Rounded slot (hand hole, vent) of size w × h centred on (cx, cy); `vertical` turns it 90°. */
function stadium(cx: number, cy: number, w: number, h: number, vertical = false): Vec2[] {
  const r = Math.min(w, h) / 2;
  const half = Math.max(w, h) / 2 - r;
  const pts: Vec2[] = [];
  for (let i = 0; i <= 8; i++) pts.push([half + r * Math.cos(-Math.PI / 2 + (i * Math.PI) / 8), r * Math.sin(-Math.PI / 2 + (i * Math.PI) / 8)]);
  for (let i = 0; i <= 8; i++) pts.push([-half + r * Math.cos(Math.PI / 2 + (i * Math.PI) / 8), r * Math.sin(Math.PI / 2 + (i * Math.PI) / 8)]);
  return pts.map(([u, v]) => (vertical ? [cx + v, cy + u] : [cx + u, cy + v]) as Vec2);
}

const tear = (...points: Vec2[]): { marks: Mark[] } => ({ marks: [{ kind: "tear", points }] });

// ---------------------------------------------------------------------------------------------------------------
// Slotted body shared by 0204, 0711, 0713 and the shelf-ready tray: glue | front (L) | side A (W) | back (L) | side B (W).
// Walls stand on y = 0..H; the front folds up from its bottom flap (the root), so the box interior is y < 0.

type WallId = "front" | "side-a" | "back" | "side-b";
interface Wall {
  id: WallId;
  label: string;
  x: number;
  w: number;
}
interface Body {
  walls: Wall[];
  s: number;
  g: number;
  L: number;
  W: number;
  H: number;
}
type Extra = Partial<Record<WallId | "glue", Pick<Panel, "marks" | "holes">>>;

const WALL_NAMES: Record<WallId, string> = { front: "Front wall", "side-a": "Side wall A", back: "Back wall", "side-b": "Side wall B" };

function slottedBody(b: Blank, { L, W, H, board }: BuildInput, frontParent: string, extra: Extra = {}): Body {
  const s = slotWidth(board.caliper);
  const g = jointWidth(W);
  const walls: Wall[] = [
    { id: "front", label: "Front", x: g, w: L },
    { id: "side-a", label: "Side A", x: g + L, w: W },
    { id: "back", label: "Back", x: g + L + W, w: L },
    { id: "side-b", label: "Side B", x: g + 2 * L + W, w: W },
  ];
  walls.forEach((wl, i) => {
    b.add({
      id: wl.id,
      name: WALL_NAMES[wl.id],
      parent: i === 0 ? frontParent : walls[i - 1].id,
      hinge: i === 0 ? [[wl.x + s / 2, 0], [wl.x + wl.w - s / 2, 0]] : [[wl.x, 0], [wl.x, H]],
      polygon: rect(wl.x, 0, wl.w, H),
      foldDeg: 90,
      role: "wall",
      ...extra[wl.id],
    });
  });
  const c = jointTaper(g, H);
  b.add({
    id: "glue",
    name: "Glue flap",
    parent: "front",
    hinge: [[g, 0], [g, H]],
    polygon: [[0, c], [g, 0], [g, H], [0, H - c]],
    foldDeg: 90,
    role: "glue",
    lift: 0.2,
    ...extra.glue,
  });
  return { walls, s, g, L, W, H };
}

interface FlapOpts {
  root?: boolean;
  polygon?: Vec2[];
  name?: string;
  role?: PanelRole;
  lift?: number;
}

/** A flap on the top or bottom edge of a wall, inset half a slot at each side. */
function flap(b: Blank, body: Body, wall: Wall, end: "top" | "bottom", depth: number, o: FlapOpts = {}): string {
  const xa = wall.x + body.s / 2;
  const xb = wall.x + wall.w - body.s / 2;
  const y0 = end === "top" ? body.H : 0;
  const id = `${wall.id}-${end}`;
  b.add({
    id,
    name: o.name ?? `${wall.label} ${end} flap`,
    parent: o.root ? null : wall.id,
    hinge: o.root ? null : [[xa, y0], [xb, y0]],
    polygon: o.polygon ?? rect(xa, end === "top" ? y0 : -depth, xb - xa, depth),
    foldDeg: o.root ? 0 : 90,
    role: o.role ?? (end === "top" ? "top" : "bottom"),
    lift: o.lift ?? 0,
  });
  if (o.root) b.root(id);
  return id;
}

/** Four slotted flaps on one end: `major` deep on the L walls, `minor` deep on the W walls (minor flaps fold first). */
function slottedEnd(b: Blank, body: Body, end: "top" | "bottom", major: number, minor: number, rootFront = false): void {
  const [front, sideA, back, sideB] = body.walls;
  flap(b, body, front, end, major, { root: rootFront && end === "bottom" });
  flap(b, body, back, end, major);
  flap(b, body, sideA, end, minor, { lift: 0.3 });
  flap(b, body, sideB, end, minor, { lift: 0.35 });
}

/**
 * Crash-lock bottom (FEFCO 0711–0713; ECMA A60): the flaps on the L walls carry a triangular glue corner behind a 45°
 * crease that bisects the corner (US2569335, boxdielines; note 03). The corner folds back 180° and is glued to the
 * neighbouring W-wall flap, which gives the two glue points of the style. Bottom panels ≈ W/2 deep (note 03).
 */
export function crashLockGeometry(L: number, W: number, s: number) {
  return { major: Math.min(r05(W / 2), L - s - 10), minor: r05(W / 2) };
}

function crashLockBottom(b: Blank, body: Body): void {
  const [front, sideA, back, sideB] = body.walls;
  const { major, minor } = crashLockGeometry(body.L, body.W, body.s);
  for (const wall of [front, back]) {
    const xa = wall.x + body.s / 2;
    const xb = wall.x + wall.w - body.s / 2;
    const id = flap(b, body, wall, "bottom", major, {
      root: wall === front,
      name: `${wall.label} crash-lock flap`,
      polygon: [[xa, 0], [xb, 0], [xb - major, -major], [xa, -major]],
    });
    b.add({
      id: `${wall.id}-glue-corner`,
      name: `${wall.label} glue corner`,
      parent: id,
      hinge: [[xb, 0], [xb - major, -major]],
      polygon: [[xb, 0], [xb, -major], [xb - major, -major]],
      foldDeg: 180,
      role: "glue",
      lift: -0.15,
    });
  }
  flap(b, body, sideA, "bottom", minor, { name: "Side A crash-lock flap", lift: 0.3 });
  flap(b, body, sideB, "bottom", minor, { name: "Side B crash-lock flap", lift: 0.3 });
}

/** Tuck lid on the back wall with dust flaps on the side walls (FEFCO 0713 top; ECMA closure 20, note 01). */
function tuckTop(b: Blank, body: Body): void {
  const { s, L, W, H } = body;
  const back = body.walls[2];
  const xa = back.x + s / 2;
  const xb = back.x + L - s / 2;
  // Tuck depth ≈ 0.25 W clamped, lead-in bevel 2–3 mm (rule of thumb, note 03); wider clamp for corrugated sizes.
  const tuckD = Math.min(clamp(r05(W * 0.25), 15, 50), H - 5);
  b.add({ id: "lid", name: "Top lid", parent: "back", hinge: [[xa, H], [xb, H]], polygon: rect(xa, H, xb - xa, W), foldDeg: 90, role: "lid" });
  b.add({
    id: "lid-tuck",
    name: "Top tuck",
    parent: "lid",
    hinge: [[xa + 2, H + W], [xb - 2, H + W]],
    polygon: [[xa + 2, H + W], [xb - 2, H + W], [xb - 5, H + W + tuckD], [xa + 5, H + W + tuckD]],
    foldDeg: 90,
    role: "tuck",
  });
  // Dust flap ≈ W/2 + 1.5 and < 0.8 W (rule of thumb, note 03), kept short of L/2 so the pair never collide.
  const dustD = r05(Math.min(W / 2 + 1.5, 0.8 * W, L * 0.45));
  for (const wall of [body.walls[1], body.walls[3]]) {
    const wa = wall.x + s / 2;
    const wb = wall.x + W - s / 2;
    const ch = Math.min(dustD * 0.5, (wb - wa) * 0.2);
    b.add({
      id: `${wall.id}-dust`,
      name: "Top dust flap",
      parent: wall.id,
      hinge: [[wa, H], [wb, H]],
      polygon: [[wa, H], [wb, H], [wb - ch, H + dustD], [wa + ch, H + dustD]],
      foldDeg: 90,
      role: "dust",
      lift: 0.3,
    });
  }
}

/** Shelf-ready tray: tear line heights on the front and the back, and the thumb hole that starts the tear. */
export function tearTrayGeometry(H: number) {
  // Front stays about a third of the height, back about 60 % (rule of thumb, note 04: tear perforation front).
  const front = clamp(r05(H * 0.35), 40, H - 60);
  const back = Math.max(front, r05(H * 0.6));
  // Thumb hole 30 × 18 mm whose lower edge sits 6 mm above the tear line (rule of thumb).
  return { front, back, thumb: { w: 30, h: 18, gap: 6 } };
}

// ---------------------------------------------------------------------------------------------------------------
// Girth strip for the 04 wraps and folders: panels side by side along x, all length `len` along y, end flaps on
// both ends (y < 0 and y > len). Panels left of the root chain leftwards, panels right of it rightwards.

interface GirthPanel {
  id: string;
  name: string;
  w: number;
  role: PanelRole;
  lift?: number;
  /** Inset along the crease at each end, and an extra bevel at the free edge (tucks and joints). */
  trim?: number;
  bevel?: number;
  ends?: { depth: number; name: string; role: PanelRole; lift: number; chamfer?: number };
}

function girth(b: Blank, panels: GirthPanel[], rootIndex: number, len: number, s: number): number[] {
  const xs: number[] = [];
  panels.reduce((x, p) => (xs.push(x), x + p.w), 0);
  panels.forEach((p, i) => {
    const x0 = xs[i];
    const x1 = x0 + p.w;
    const tr = p.trim ?? 0;
    const bv = tr + (p.bevel ?? 0);
    const left = i < rootIndex;
    const hingeX = left ? x1 : x0;
    const freeX = left ? x0 : x1;
    const polygon: Vec2[] =
      i === rootIndex ? rect(x0, 0, p.w, len) : [[hingeX, tr], [freeX, bv], [freeX, len - bv], [hingeX, len - tr]];
    b.add({
      id: p.id,
      name: p.name,
      parent: i === rootIndex ? null : panels[left ? i + 1 : i - 1].id,
      hinge: i === rootIndex ? null : [[hingeX, tr], [hingeX, len - tr]],
      polygon,
      foldDeg: i === rootIndex ? 0 : 90,
      role: p.role,
      lift: p.lift ?? 0,
    });
    if (!p.ends) return;
    const { depth, name, role, lift, chamfer = 0 } = p.ends;
    const xa = x0 + s / 2;
    const xb = x1 - s / 2;
    (["A", "B"] as const).forEach((side) => {
      const y0 = side === "A" ? 0 : len;
      const y1 = side === "A" ? -depth : len + depth;
      b.add({
        id: `${p.id}-end-${side.toLowerCase()}`,
        name: `${name} ${side}`,
        parent: p.id,
        hinge: [[xa, y0], [xb, y0]],
        polygon: [[xa, y0], [xb, y0], [xb - chamfer, y1], [xa + chamfer, y1]],
        foldDeg: 90,
        role,
        lift,
      });
    });
  });
  b.root(panels[rootIndex].id);
  return xs;
}

// ---------------------------------------------------------------------------------------------------------------
// Slotted partition strips (FEFCO 0929–0935 family, note 04).

/** Cells of the partition set: fixed 4 along the length × 3 along the width (12 cells), not derived from the dims. */
export const PARTITION_CELLS = { alongL: 4, alongW: 3 };

/** Slot centres along a strip of length `len` crossed by `n - 1` strips of thickness t, so all n cells are equal. */
export function partitionSlots(len: number, n: number, t: number): number[] {
  const cell = (len - (n - 1) * t) / n;
  return Array.from({ length: n - 1 }, (_, i) => (i + 1) * (cell + t) - t / 2);
}

/** Outline (u along the strip, v up its height) with slots of width t and depth h/2 cut from the top or the bottom. */
function slottedStrip(len: number, h: number, slots: number[], t: number, fromTop: boolean): [number, number][] {
  const mid = h / 2;
  if (fromTop) {
    const pts: [number, number][] = [[0, 0], [len, 0], [len, h]];
    for (const u of [...slots].reverse()) pts.push([u + t / 2, h], [u + t / 2, mid], [u - t / 2, mid], [u - t / 2, h]);
    pts.push([0, h]);
    return pts;
  }
  const pts: [number, number][] = [[0, 0]];
  for (const u of slots) pts.push([u - t / 2, 0], [u - t / 2, mid], [u + t / 2, mid], [u + t / 2, 0]);
  pts.push([len, 0], [len, h], [0, h]);
  return pts;
}

// ---------------------------------------------------------------------------------------------------------------
// Octabin body (note 04: 8 sides, base + sleeve + lid, triple wall, 1200 × 1000 / 1200 × 800 footprints).

/**
 * Octagon from a rectangle with 45° corner cuts of leg c = min(L, W)/(2 + √2), so the four corner walls equal the short
 * walls and the octagon is regular when L = W (across flats s(1 + √2), note 03). Walls run front, corner, side, corner, …
 */
export function octabinWalls(L: number, W: number) {
  const c = Math.min(L, W) / (2 + Math.SQRT2);
  const d = c * Math.SQRT2;
  return { c, widths: [L - 2 * c, d, W - 2 * c, d, L - 2 * c, d, W - 2 * c, d] };
}

/**
 * Slotted bottom: each wall has a flap whose sides leave the crease at 67.5° (the corner bisector), cut off at depth
 * min(L, W)/2. These are the faces of the octagon's straight skeleton, so the eight flaps tile the base without
 * overlapping (GEOM; a real bin adds a base pad or glues the flaps).
 */
export function octabinFlap(xa: number, xb: number, depth: number): Vec2[] {
  const d = Math.min(depth, (xb - xa) / (2 * TAN225));
  const ia = xa + d * TAN225;
  const ib = xb - d * TAN225;
  if (ib - ia < 0.5) return [[xa, 0], [xb, 0], [(xa + xb) / 2, -d]];
  return [[xa, 0], [xb, 0], [ib, -d], [ia, -d]];
}

// ---------------------------------------------------------------------------------------------------------------
// Produce tray and end cap geometry.

/** Triangular corner post: leg a along the end wall, face a√2 back to the side wall (right triangle, 90° + 135° folds). */
export const postLeg = (L: number, W: number) => clamp(r05(Math.min(L, W) * 0.12), 25, 50);
/** Window and cut-out margin from creases and cuts: 15 mm (Pack.ly, note 03). */
export const HOLE_MARGIN = 15;
/** Hand hole 90 × 30 mm and round vents Ø 20 mm on a 100 mm pitch (rule of thumb; vents per US4418863, note 04). */
export const HAND_HOLE: Vec2 = [90, 30];
export const VENT_DIAMETER = 20;
const VENT_PITCH = 100;

/** Positions of `n` evenly spaced centres between lo and hi (one centred when only one fits). */
function spread(lo: number, hi: number, pitch: number): number[] {
  if (hi < lo) return [];
  const n = Math.floor((hi - lo) / pitch) + 1;
  if (n <= 1) return [(lo + hi) / 2];
  return Array.from({ length: n }, (_, i) => lo + (i * (hi - lo)) / (n - 1));
}

/** End cap inside = product + caliper + 1 mm crease to crease (inside + t, note 03; +1 mm clearance rule of thumb). */
export const capInside = (v: number, caliper: number) => r05(v + caliper + 1);

function endCap(b: Blank, p: string, label: string, ox: number, A: number, B: number, H: number, t: number, s: number): void {
  const id = (k: string) => `${p}-${k}`;
  const tw = Math.min(clamp(r05(B * 0.15), 10, 60), 2 * (B / 4 - t - 2));
  const tabD = r05(t + 2);
  const tabsY = [B / 4, (3 * B) / 4];
  // Lock slots sit right next to the end crease by design, so the 15 mm window margin does not apply to them.
  const slot = (x: number, y: number): Vec2[] => rect(x, y - tw / 2 - 1, t + 1, tw + 2);
  b.add({
    id: id("base"),
    name: `${label} base`,
    parent: null,
    hinge: null,
    polygon: rect(ox, 0, A, B),
    foldDeg: 0,
    role: "bottom",
    holes: tabsY.flatMap((y) => [slot(ox + t, y), slot(ox + A - 2 * t - 1, y)]),
  });
  // The lock tabs reach tabD below the base, so the cap stands on their tips: lift the base by tabD to rest on z = 0.
  b.root(id("base"), { target: [ox + A / 2, B / 2, tabD] });
  for (const [k, name, y0, y1] of [["front", "front wall", -H, 0], ["back", "back wall", B, B + H]] as const) {
    const yh = k === "front" ? 0 : B;
    b.add({ id: id(k), name: `${label} ${name}`, parent: id("base"), hinge: [[ox, yh], [ox + A, yh]], polygon: rect(ox, y0, A, y1 - y0), foldDeg: 90, role: "wall" });
    // Corner flaps fold in behind the end walls; s clear of the end wall and chamfered (rule of thumb).
    const d = r05(Math.min(B * 0.4, 80));
    const near = k === "front" ? -s : B + s;
    const far = k === "front" ? -H : B + H;
    const ch = Math.min(d * 0.3, Math.abs(far - near) * 0.3);
    const sgn = k === "front" ? -1 : 1;
    for (const [side, xh, dir] of [["left", ox, -1], ["right", ox + A, 1]] as const) {
      b.add({
        id: id(`${k}-${side}-corner`),
        name: `${label} corner flap`,
        parent: id(k),
        hinge: [[xh, near], [xh, far]],
        polygon: [[xh, near], [xh, far], [xh + dir * d, far - sgn * ch], [xh + dir * d, near + sgn * ch]],
        foldDeg: 90,
        role: "flap",
        lift: 0.3,
      });
    }
  }
  for (const [side, dir] of [["left", -1], ["right", 1]] as const) {
    const xh = side === "left" ? ox : ox + A;
    const xe = xh + dir * H;
    const xl = xe + dir * H;
    b.add({
      id: id(`${side}-end`),
      name: `${label} ${side} end wall`,
      parent: id("base"),
      hinge: [[xh, 0], [xh, B]],
      polygon: side === "left" ? rect(xe, 0, H, B) : rect(xh, 0, H, B),
      foldDeg: 90,
      role: "wall",
    });
    // Liner folds 180° over the top edge, traps the corner flaps and locks with two tabs into the base slots.
    const pts: Vec2[] = [[xe, t], [xl, t]];
    for (const y of tabsY) pts.push([xl, y - tw / 2], [xl + dir * tabD, y - tw / 2], [xl + dir * tabD, y + tw / 2], [xl, y + tw / 2]);
    pts.push([xl, B - t], [xe, B - t]);
    b.add({
      id: id(`${side}-liner`),
      name: `${label} ${side} liner`,
      parent: id(`${side}-end`),
      hinge: [[xe, t], [xe, B - t]],
      polygon: pts,
      foldDeg: 180,
      role: "flap",
      lift: -0.3,
    });
  }
}

/** Extent of one end cap blank along x, from its base origin (liners and lock tabs on both sides). */
const capSpan = (A: number, H: number, t: number) => A + 4 * H + 2 * r05(t + 2);

// ---------------------------------------------------------------------------------------------------------------

export const CORRUGATED_STRUCTURES: StructureDef[] = [
  // FEFCO 0204 centre special slotted container: all flaps meet in the centre (note 01; fefco.org/node/541).
  defineStructure(
    {
      id: "center-special-container",
      name: "Centre special slotted container",
      code: "FEFCO 0204",
      category: "shipping",
      blurb: "Slotted shipping case whose long and short flaps all meet in the centre, giving a double-thickness top and bottom.",
      dims: { L: dim("Length", 100, 1200, 300), W: dim("Width", 80, 900, 200), H: dim("Height", 40, 900, 150) },
      materials: SHIPPER,
    },
    (input, b) => {
      const body = slottedBody(b, input, "front-bottom");
      for (const end of ["bottom", "top"] as const) slottedEnd(b, body, end, r05(input.W / 2), r05(input.L / 2), true);
    },
  ),
  // FEFCO 0711: ready-glued crash-lock bottom with a 0201 (RSC) flap top (note 01: "0711 crash-lock + RSC top").
  defineStructure(
    {
      id: "fefco-0711",
      name: "Crash-lock bottom box with flap top",
      code: "FEFCO 0711",
      category: "shipping",
      blurb: "Ready-glued corrugated box whose crash-lock bottom snaps square on opening, closed on top with four slotted flaps.",
      dims: { L: dim("Length", 120, 800, 300), W: dim("Width", 80, 500, 200), H: dim("Height", 60, 800, 200) },
      materials: SHIPPER,
    },
    (input, b) => {
      const body = slottedBody(b, input, "front-bottom");
      crashLockBottom(b, body);
      slottedEnd(b, body, "top", r05(input.W / 2), r05(input.W / 2));
    },
  ),
  // FEFCO 0713: crash-lock bottom with a tuck-in lid (note 01: "0713 crash-lock + tuck lid"; note 03 crash-lock rules).
  defineStructure(
    {
      id: "fefco-0713",
      name: "Crash-lock bottom box with tuck lid",
      code: "FEFCO 0713",
      category: "shipping",
      blurb: "Ready-glued corrugated box with a crash-lock bottom and a hinged tuck-in lid, used for e-commerce and retail shippers.",
      dims: { L: dim("Length", 120, 800, 300), W: dim("Width", 80, 500, 200), H: dim("Height", 60, 800, 150) },
      materials: ["e-flute-kraft", "b-flute", "e-flute-white", "c-flute", "eb-flute"],
    },
    (input, b) => {
      const body = slottedBody(b, input, "front-bottom");
      crashLockBottom(b, body);
      tuckTop(b, body);
    },
  ),
  // FEFCO 0406 wrap-around blank (note 04, makbet.com.pl/katalogfefco.pdf): bottom | side | top | side | joint wraps the
  // product; the ends close with flaps from all four panels (side flaps W/2, bottom/top flaps H/2: rule of thumb).
  defineStructure(
    {
      id: "wrap-around-blank",
      name: "Wrap-around case",
      code: "FEFCO 0406",
      category: "shipping",
      blurb: "One-piece wrap-around blank folded tightly round bottles, cans or books on the packing line and glued at the joint.",
      dims: { L: dim("Length", 100, 800, 300), W: dim("Width", 60, 500, 200), H: dim("Height", 60, 600, 250) },
      materials: ["b-flute", "e-flute-kraft", "c-flute", "bc-flute"],
    },
    ({ L, W, H, board }, b) => {
      const s = slotWidth(board.caliper);
      const g = jointWidth(W);
      const endFlap = (name: string, depth: number, lift: number) => ({ depth: r05(depth), name, role: "flap" as PanelRole, lift });
      girth(
        b,
        [
          { id: "bottom", name: "Bottom panel", w: W, role: "bottom", ends: endFlap("Bottom end flap", H / 2, 0.1) },
          { id: "front", name: "Front wall", w: H, role: "wall", ends: endFlap("Front end flap", W / 2, 0.4) },
          { id: "top", name: "Top panel", w: W, role: "top", ends: endFlap("Top end flap", H / 2, 0.1) },
          { id: "back", name: "Back wall", w: H, role: "wall", ends: endFlap("Back end flap", W / 2, 0.45) },
          { id: "joint", name: "Glue flap", w: g, role: "glue", lift: 0.2, bevel: jointTaper(g, L) },
        ],
        0,
        L,
        s,
      );
    },
  ),
  // FEFCO 0409: five-panel wrap folder with a tuck lid (note 04 "0409 = five-panel wrap"; note 01 "0409/0410/0421 folders
  // with tuck lid"). The catalogue drawing itself was not checked; end walls from the bottom and inner end flaps are assumed.
  defineStructure(
    {
      id: "fefco-0409",
      name: "Five-panel wrap folder",
      code: "FEFCO 0409",
      category: "shipping",
      blurb: "Five-panel corrugated folder that wraps a book or flat product, with end walls from the base and a tuck-in lid.",
      dims: { L: dim("Length", 100, 600, 300), W: dim("Width", 80, 450, 220), H: dim("Height", 20, 200, 60) },
      materials: LIGHT,
    },
    ({ L, W, H, board }, b) => {
      const s = slotWidth(board.caliper);
      const tuckD = Math.min(clamp(r05(W * 0.25), 15, 60), r05(H * 0.8));
      girth(
        b,
        [
          { id: "tuck", name: "Lid tuck", w: tuckD, role: "tuck", trim: 2, bevel: 3 },
          { id: "top", name: "Top lid", w: W, role: "lid", ends: { depth: r05(clamp(H * 0.6, 10, 60)), name: "Lid end flap", role: "dust", lift: 0.5, chamfer: 3 } },
          { id: "back", name: "Back wall", w: H, role: "wall", ends: { depth: r05(Math.min(W * 0.4, 80)), name: "Back end flap", role: "dust", lift: 0.3 } },
          { id: "bottom", name: "Bottom panel", w: W, role: "bottom", ends: { depth: H, name: "End wall", role: "wall", lift: 0 } },
          { id: "front", name: "Front wall", w: H, role: "wall", ends: { depth: r05(Math.min(W * 0.4, 80)), name: "Front end flap", role: "dust", lift: 0.35 } },
        ],
        3,
        L,
        s,
      );
    },
  ),
  // Slotted partition set, FEFCO 0929–0935 family (note 04; the exact 09xx number was not verified, so a DM code).
  // Slot width = board thickness (US4187975, note 04); slot depth H/2 from opposite edges (common practice, no source).
  defineStructure(
    {
      id: "partition-set",
      name: "Slotted partition set (12 cells)",
      code: "DM-COR-01",
      category: "shipping",
      blurb: "Interlocking corrugated partition strips that slot together into twelve cells to separate bottles, jars or parts in a case.",
      dims: { L: dim("Inside length", 120, 800, 400), W: dim("Inside width", 90, 600, 300), H: dim("Partition height", 50, 400, 150) },
      materials: ["b-flute", "e-flute-kraft", "c-flute", "bc-flute"],
    },
    ({ L, W, H, board }, b) => {
      const t = board.caliper;
      const { alongL, alongW } = PARTITION_CELLS;
      const gap = 20;
      const slotsL = partitionSlots(L, alongL, t);
      const slotsW = partitionSlots(W, alongW, t);
      // Long strips lie along x and are slotted from the top; short strips lie along y and are slotted from the bottom.
      // Folded, each strip stands on the box floor in its final plane: long strip k at y = slotsW[k] (rotated 90° about x,
      // so its top edge points up), short strip i at x = slotsL[i] (rotated −90° about y, so its bottom edge x0 sits at
      // z = 0). The root target places the polygon centroid, hence the offsets from the strip's own origin.
      for (let k = 0; k < alongW - 1; k++) {
        const y0 = k * (H + gap);
        const id = `long-${k + 1}`;
        const polygon: Vec2[] = slottedStrip(L, H, slotsL, t, true).map(([u, v]) => [u, y0 + v]);
        const [cx, cy] = centroid(polygon);
        b.add({ id, name: `Long partition ${k + 1}`, parent: null, hinge: null, polygon, foldDeg: 0, role: "wall" });
        b.root(id, { target: [cx, slotsW[k], cy - y0], rotate: [90, 0, 0] });
      }
      for (let i = 0; i < alongL - 1; i++) {
        const x0 = L + gap + i * (H + gap);
        const id = `short-${i + 1}`;
        const polygon: Vec2[] = slottedStrip(W, H, slotsW, t, false).map(([u, v]) => [x0 + v, u]);
        const [cx, cy] = centroid(polygon);
        b.add({ id, name: `Short partition ${i + 1}`, parent: null, hinge: null, polygon, foldDeg: 0, role: "wall" });
        b.root(id, { target: [slotsL[i], cy, cx - x0], rotate: [0, -90, 0] });
      }
    },
  ),
  // Flat pad, FEFCO 0900 (first code of the 0900–0914 pads and liners group, note 01; the drawing was not checked).
  defineStructure(
    {
      id: "corrugated-pad",
      name: "Corrugated pad",
      code: "FEFCO 0900",
      category: "shipping",
      blurb: "Flat corrugated pad with clipped corners, used as a layer pad, divider sheet or top and bottom protection in a case.",
      dims: { L: dim("Length", 50, 1600, 400), W: dim("Width", 50, 1200, 300), H: dim("Corner cut", 1, 50, 5) },
      materials: ["c-flute", "b-flute", "bc-flute", "triple-wall"],
    },
    ({ L, W, H }, b) => {
      const c = Math.min(H, Math.min(L, W) * 0.45);
      b.add({ id: "pad", name: "Pad", parent: null, hinge: null, polygon: [[c, 0], [L - c, 0], [L, c], [L, W - c], [L - c, W], [c, W], [0, W - c], [0, c]], foldDeg: 0, role: "bottom" });
      b.root("pad");
    },
  ),
  // Scored pad (U liner) from the same 09 pads and liners group; style number not verified, so a DM code.
  defineStructure(
    {
      id: "scored-pad",
      name: "Scored pad liner",
      code: "DM-COR-02",
      category: "shipping",
      blurb: "Corrugated pad scored along both long edges so its flanges stand up as a U-shaped liner or wall reinforcement.",
      dims: { L: dim("Length", 100, 1200, 400), W: dim("Width", 50, 800, 300), H: dim("Flange height", 10, 300, 60) },
      materials: ["b-flute", "c-flute", "e-flute-kraft", "bc-flute"],
    },
    ({ L, W, H }, b) => {
      b.add({ id: "pad", name: "Pad base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
      b.add({ id: "flange-a", name: "Scored flange A", parent: "pad", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
      b.add({ id: "flange-b", name: "Scored flange B", parent: "pad", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
      b.root("pad");
    },
  ),
  // Shelf-ready tray on a FEFCO 0201 body (note 04: "tear perforation front, often 0201"). No FEFCO 08 number in the
  // notes matches a tear-off shipper (0801–0804 are trays), so a DM code. Tear lines are FEFCO symbol TP.
  defineStructure(
    {
      id: "shelf-ready-tear-tray",
      name: "Shelf-ready tear-off tray",
      code: "DM-COR-03",
      category: "display",
      blurb: "Closed slotted shipper whose upper front, sides and lid tear off along a perforation, leaving a shelf-ready display tray.",
      dims: { L: dim("Length", 200, 800, 400), W: dim("Width", 150, 600, 300), H: dim("Height", 120, 600, 250) },
      materials: ["b-flute", "e-flute-white", "c-flute", "eb-flute"],
    },
    (input, b) => {
      const { L, W, H } = input;
      const g = jointWidth(W);
      const tl = tearTrayGeometry(H);
      const { w, h, gap } = tl.thumb;
      const body = slottedBody(b, input, "front-bottom", {
        front: { ...tear([g, tl.front], [g + L, tl.front]), holes: [ellipse(g + L / 2, tl.front + gap + h / 2, w / 2, h / 2)] },
        "side-a": tear([g + L, tl.front], [g + L + W, tl.back]),
        back: tear([g + L + W, tl.back], [g + 2 * L + W, tl.back]),
        "side-b": tear([g + 2 * L + W, tl.back], [g + 2 * L + 2 * W, tl.front]),
        glue: tear([0, tl.front], [g, tl.front]),
      });
      slottedEnd(b, body, "bottom", r05(W / 2), r05(W / 2), true);
      slottedEnd(b, body, "top", r05(W / 2), r05(W / 2));
    },
  ),
  // Produce tray (note 04: corner posts, stack tabs, vents; US4418863, US5516034). Open tray with a triangular post in each
  // corner formed by two panels off the side walls, hand holes in the end walls and vents in the base and side walls.
  defineStructure(
    {
      id: "produce-tray",
      name: "Produce tray with corner posts",
      code: "DM-COR-04",
      category: "tray",
      blurb: "Open corrugated fruit and vegetable tray with triangular corner posts for stacking, hand holes and ventilation holes.",
      dims: { L: dim("Length", 300, 600, 400), W: dim("Width", 200, 400, 300), H: dim("Height", 80, 250, 150) },
      materials: ["c-flute", "b-flute", "bc-flute", "eb-flute"],
    },
    ({ L, W, H, board }, b) => {
      const s = slotWidth(board.caliper);
      const a = postLeg(L, W);
      const m = HOLE_MARGIN;
      const r = VENT_DIAMETER / 2;
      const vents = spread(a + m + r, L - a - m - r, VENT_PITCH).flatMap((x) => spread(m + r, W - m - r, VENT_PITCH).map((y) => ellipse(x, y, r, r, 16)));
      b.add({ id: "base", name: "Tray base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom", holes: vents });
      b.root("base");
      // Side vents 50 × 15 mm at mid-height, clear of the posts (rule of thumb).
      const sideVents = (yMid: number) => spread(a + m + 25, L - a - m - 25, 120).map((x) => stadium(x, yMid, 50, 15));
      for (const [id, name, y0, yh] of [["front", "Front wall", -H, 0], ["back", "Back wall", W, W]] as const) {
        b.add({ id, name, parent: "base", hinge: [[0, yh], [L, yh]], polygon: rect(0, y0, L, H), foldDeg: 90, role: "wall", holes: sideVents(y0 + H / 2) });
        for (const [side, xh, dir] of [["left", 0, -1], ["right", L, 1]] as const) {
          const legX = dir < 0 ? xh - a : xh;
          const faceX = dir < 0 ? xh - a - a * Math.SQRT2 : xh + a;
          b.add({ id: `${id}-${side}-leg`, name: "Corner post leg", parent: id, hinge: [[xh, y0], [xh, y0 + H]], polygon: rect(legX, y0, a, H), foldDeg: 90, role: "flap", lift: 0.3 });
          b.add({ id: `${id}-${side}-face`, name: "Corner post face", parent: `${id}-${side}-leg`, hinge: [[xh + dir * a, y0], [xh + dir * a, y0 + H]], polygon: rect(faceX, y0, a * Math.SQRT2, H), foldDeg: 135, role: "flap" });
        }
      }
      // End walls are s narrower at each side so they clear the post panels; hand hole ≥ 15 mm from every crease and cut.
      const hw = Math.min(HAND_HOLE[0], W - 2 * s - 2 * (a + m));
      const [, hh] = HAND_HOLE;
      for (const [id, name, xh, dir] of [["left-end", "Left end wall", 0, -1], ["right-end", "Right end wall", L, 1]] as const) {
        const holes = hw >= 50 && H >= hh + 2 * m + 5 ? [stadium(xh + dir * (H - m - 5 - hh / 2), W / 2, hw, hh, true)] : [];
        b.add({ id, name, parent: "base", hinge: [[xh, s], [xh, W - s]], polygon: rect(dir < 0 ? -H : L, s, H, W - 2 * s), foldDeg: 90, role: "wall", holes });
      }
    },
  ),
  // Octabin bulk bin body (note 04): eight-wall sleeve with a glue joint and a slotted bottom; default near 1100 × 1100.
  defineStructure(
    {
      id: "octabin",
      name: "Octabin bulk bin",
      code: "DM-COR-05",
      category: "shipping",
      blurb: "Eight-sided heavy-duty corrugated bulk bin body with a glued joint and folding bottom, sized for a pallet of granules or parts.",
      dims: { L: dim("Length", 600, 1400, 1100), W: dim("Width", 600, 1400, 1100), H: dim("Height", 400, 1200, 900) },
      materials: ["triple-wall", "bc-flute", "ab-flute"],
    },
    ({ L, W, H, board }, b) => {
      const s = slotWidth(board.caliper);
      const g = jointWidth(W);
      const { widths } = octabinWalls(L, W);
      const depth = Math.min(L, W) / 2;
      let x = g;
      widths.forEach((w, i) => {
        const xa = x + s / 2;
        const xb = x + w - s / 2;
        b.add({ id: `wall-${i + 1}`, name: `Wall ${i + 1}`, parent: i === 0 ? "flap-1" : `wall-${i}`, hinge: i === 0 ? [[xa, 0], [xb, 0]] : [[x, 0], [x, H]], polygon: rect(x, 0, w, H), foldDeg: i === 0 ? 90 : 45, role: "wall" });
        b.add({ id: `flap-${i + 1}`, name: `Bottom flap ${i + 1}`, parent: i === 0 ? null : `wall-${i + 1}`, hinge: i === 0 ? null : [[xa, 0], [xb, 0]], polygon: octabinFlap(xa, xb, depth), foldDeg: i === 0 ? 0 : 90, role: "bottom" });
        x += w;
      });
      const c = jointTaper(g, H);
      b.add({ id: "glue", name: "Glue flap", parent: "wall-1", hinge: [[g, 0], [g, H]], polygon: [[0, c], [g, 0], [g, H], [0, H - c]], foldDeg: 45, role: "glue", lift: 0.3 });
      b.root("flap-1");
    },
  ),
  // End caps (note 04: "End caps: slot together, no glue"). A pair of tray-like caps for the two ends of an appliance or
  // furniture part: base, two long walls with corner flaps, end walls with 180° liners that lock with tabs into base slots.
  defineStructure(
    {
      id: "end-cap",
      name: "End caps (pair)",
      code: "DM-COR-06",
      category: "shipping",
      blurb: "Pair of glue-free die-cut corrugated end caps that fold into trays and slip over both ends of an appliance or furniture panel.",
      dims: { L: dim("Product width", 100, 1500, 600), W: dim("Product depth", 40, 600, 150), H: dim("Cap depth", 30, 250, 80) },
      materials: ["b-flute", "c-flute", "bc-flute", "eb-flute"],
    },
    ({ L, W, H, board }, b) => {
      const t = board.caliper;
      const s = slotWidth(t);
      const A = capInside(L, t);
      const B = capInside(W, t);
      endCap(b, "a", "Cap A", 0, A, B, H, t, s);
      endCap(b, "b", "Cap B", capSpan(A, H, t) + 30, A, B, H, t, s);
    },
  ),
];
