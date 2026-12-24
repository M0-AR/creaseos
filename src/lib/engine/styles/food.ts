// Food-service and liquid packaging (batch "food", codes DM-FDS-NN or the real ECMA code).
// Research notes: creaseos-packaging-research 01 (ECMA codes), 02 (market sectors), 03 (construction geometry).
//
// Creases that close a loop: a hinge joins a panel only to its parent, and any other edge two panels share is cut
// by default. Where a real blank has a crease between two panels that are not parent and child (every gable-top
// shoulder corner, gusset centreline and seam cross crease, each pail corner gusset against its long wall), the
// panel declares it with `joins: { otherId: "crease" }`; each one is named below.
import { clamp, defineStructure, r05, rect } from "../dieline";
import type { Blank } from "../dieline";
import type { BuildInput, DimSpec, StructureDef, StructureMeta, Vec2 } from "../types";
import type { ContainerSpec, LabelWrap } from "../container";

const DEG = Math.PI / 180;
const dim = (label: string, min: number, max: number, def: number): DimSpec => ({ label, min, max, default: def });
const food = (meta: Omit<StructureMeta, "category">, build: (input: BuildInput, b: Blank) => void): StructureDef =>
  defineStructure({ ...meta, category: "food" }, build);

/** Points on a circular arc from angle a0 to a1 (radians), both ends included. */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, seg: number): Vec2[] {
  return Array.from({ length: seg + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / seg;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Vec2;
  });
}

/** Rectangle with rounded corners (window cut-outs), as a polyline. */
function roundRect(x: number, y: number, w: number, h: number, rad: number): Vec2[] {
  const r = Math.min(rad, w / 2 - 0.5, h / 2 - 0.5);
  return [
    ...arc(x + w - r, y + r, r, -Math.PI / 2, 0, 4),
    ...arc(x + w - r, y + h - r, r, 0, Math.PI / 2, 4),
    ...arc(x + r, y + h - r, r, Math.PI / 2, Math.PI, 4),
    ...arc(x + r, y + r, r, Math.PI, 1.5 * Math.PI, 4),
  ];
}

/** Flap on the edge p→q, `depth` deep on the side away from point `away`, ends cut in by `ch`. */
function flap(p: Vec2, q: Vec2, depth: number, ch: number, away: Vec2): Vec2[] {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const u: Vec2 = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
  let n: Vec2 = [u[1], -u[0]];
  if ((away[0] - p[0]) * n[0] + (away[1] - p[1]) * n[1] > 0) n = [-n[0], -n[1]];
  const off = (o: Vec2, along: number): Vec2 => [o[0] + n[0] * depth + u[0] * along, o[1] + n[1] * depth + u[1] * along];
  return [p, q, off(q, -ch), off(p, ch)];
}

const mid = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** `joins` entry declaring the edges shared with these (non-parent) panels as creases. */
const creaseTo = (...ids: (string | undefined)[]): Record<string, "crease"> =>
  Object.fromEntries(ids.filter((id): id is string => !!id).map((id) => [id, "crease"]));

/** A panel's own frame in the blank: origin and direction of its local x axis. Local +y is the panel's "up". */
interface Frame {
  o: Vec2;
  a: number;
}
// snapped to a 1e-6 mm grid: polygon-clipping can fail on float slivers where several panels meet at a corner
const snap = (v: number) => Math.round(v * 1e6) / 1e6;
const at = (f: Frame, [x, y]: Vec2): Vec2 => [
  snap(f.o[0] + x * Math.cos(f.a) - y * Math.sin(f.a)),
  snap(f.o[1] + x * Math.sin(f.a) + y * Math.cos(f.a)),
];
const inFrame = (f: Frame, pts: Vec2[]): Vec2[] => pts.map((p) => at(f, p));

/**
 * Wall of a tapered (frustum) pack that leans out by `lean` degrees over vertical height H: in its own plane it is
 * a trapezoid, bottom edge b, top edge b + 2d, height s (GEOM: d = H·tan θ, s = H / cos θ). Two such walls meet at
 * a corner with fold angle acos(sin²θ) (angle between the outward normals of neighbouring faces).
 */
function taper(H: number, leanDeg: number) {
  const th = leanDeg * DEG;
  const d = H * Math.tan(th);
  const s = H / Math.cos(th);
  return {
    d,
    s,
    turn: 2 * Math.atan(d / s), // how much each next wall rotates in the flat blank
    corner: Math.acos(Math.sin(th) ** 2) / DEG,
    wall: (b: number): Vec2[] => [[0, 0], [b, 0], [b + d, s], [-d, s]],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 1. Gable-top carton (Pure-Pak / Tetra Rex style).
// Sources: Pure-Pak Classic 70 × 70 mm, 250–1137 ml (https://www.elopak.com/pure-pak-classic); blank rows side
// panels + seam / bottom / roof / fin (US5975414); gusset diagonals ≈ 45° and 4-layer fin (US4903891); bottom of
// four panels, two gusseted, one overlapping, heat-sealed (US5474232). GEOM (note 03): diagonals from the shoulder
// corners meet on the gusset centreline at W/2; roof height g = W/√2 gives a 45° roof with ridge rise W/2.
// Fin 8–12 mm and seam 6–10 mm are unverified in note 03 (rule of thumb).
// Code: note 01 names A01.75 and A10.75 as the drawn gable styles (ECMA 75 = gable closure). The bottom here is
// four sealed panels where the longer one fully overlaps the other (US5474232), which is ECMA closure 10 (full
// overlap), not 01 (open): so A10.75. ECMA describes folding cartons; the heat sealing replaces the tuck.
// Default height for 1 litre on a 70 × 70 base: 1 000 000 mm³ / (70 × 70) = 204.1 mm fill, + 6 mm headspace in the
// body (rule of thumb; the gable adds about W²/4 · L ≈ 86 ml of air above it) → 210 mm wall height.
// Loop creases declared with `joins` (16): the shoulder-corner continuations between roof and gusset panels, the
// gusset centrelines, the vertical creases of the fin row and bottom row, and the seam column's cross creases.
// ---------------------------------------------------------------------------------------------------------------

// Fold of the gable gussets. The rigid-panel preview cannot close a real gable exactly (the board bends there), so
// these angles were found by a search that keeps the wings inside the gable and as close behind the roof panels as
// a rigid fold allows (within about 1 mm at 70 × 70); the gusset fins then stay in the wing plane under the fin top.
const GUSSET_IN = 15;
const WING = 80;
const GUSSET_FIN = 0;

function gableTopCarton({ L, W, H, board }: BuildInput, b: Blank): void {
  const t = board.caliper;
  const Lp = L + t;
  const Wp = W + t;
  const seam = 8;
  const fin = clamp(r05(W * 0.14), 8, 12);
  const g = Wp / Math.SQRT2;
  const half = Wp / 2;
  const ov = clamp(r05(W * 0.12), 6, 12);
  const cols = [
    { id: "back", name: "Back wall", x: seam, w: Lp },
    { id: "side-a", name: "Side wall A", x: seam + Lp, w: Wp },
    { id: "front", name: "Front wall", x: seam + Lp + Wp, w: Lp },
    { id: "side-b", name: "Side wall B", x: seam + 2 * Lp + Wp, w: Wp },
  ];

  b.add({ id: "back-bottom", name: "Back bottom panel", parent: null, hinge: null, polygon: rect(seam, -half - ov, Lp, half + ov), foldDeg: 0, role: "bottom" });
  cols.forEach((c, i) => {
    const x0 = c.x;
    const x1 = c.x + c.w;
    b.add({
      id: c.id,
      name: c.name,
      parent: i === 0 ? "back-bottom" : cols[i - 1].id,
      hinge: i === 0 ? [[x0, 0], [x1, 0]] : [[x0, 0], [x0, H]],
      polygon: rect(x0, 0, c.w, H),
      foldDeg: 90,
      role: "wall",
    });
    if (i % 2 === 0) {
      const side = c.id === "back" ? "Back" : "Front";
      b.add({ id: `${c.id}-roof`, name: `${side} roof panel`, parent: c.id, hinge: [[x0, H], [x1, H]], polygon: rect(x0, H, Lp, g), foldDeg: 45, role: "top" });
      b.add({ id: `${c.id}-fin`, name: `${side} sealing fin`, parent: `${c.id}-roof`, hinge: [[x0, H + g], [x1, H + g]], polygon: rect(x0, H + g, Lp, fin), foldDeg: -45, role: "flap", lift: c.id === "back" ? 0 : 1.2 });
      if (c.id === "front") {
        b.add({ id: "front-bottom", name: "Front bottom panel", parent: c.id, hinge: [[x0, 0], [x1, 0]], polygon: rect(x0, -half, Lp, half), foldDeg: 90, role: "bottom", lift: 0.2 });
      }
      return;
    }
    // Gusset column: a triangle on the shoulder crease, cut off by two 45° diagonals that meet on the centreline
    // at Wp/2, and two wings above them; the bottom row repeats the gusset upside down (flat sealed bottom).
    const xm = x0 + half;
    const [left, right] = [cols[i - 1].id, cols[i + 1]?.id]; // side B's right edge is the edge of the blank
    const A: Vec2 = [x0, H];
    const E: Vec2 = [x1, H];
    const P: Vec2 = [xm, H + half];
    b.add({ id: `${c.id}-gusset`, name: "Gusset triangle", parent: c.id, hinge: [A, E], polygon: [A, E, P], foldDeg: GUSSET_IN, role: "top", lift: 0.3 });
    b.add({ id: `${c.id}-wing-l`, name: "Gusset wing", parent: `${c.id}-gusset`, hinge: [A, P], polygon: [A, P, [xm, H + g], [x0, H + g]], foldDeg: WING, role: "top", lift: 0.3, joins: creaseTo(`${left}-roof`, `${c.id}-wing-r`) });
    b.add({ id: `${c.id}-wing-r`, name: "Gusset wing", parent: `${c.id}-gusset`, hinge: [P, E], polygon: [P, E, [x1, H + g], [xm, H + g]], foldDeg: WING, role: "top", lift: 0.3, joins: creaseTo(right && `${right}-roof`) });
    b.add({ id: `${c.id}-fin-l`, name: "Gusset fin", parent: `${c.id}-wing-l`, hinge: [[x0, H + g], [xm, H + g]], polygon: rect(x0, H + g, half, fin), foldDeg: GUSSET_FIN, role: "flap", lift: 0.4, joins: creaseTo(`${left}-fin`, `${c.id}-fin-r`) });
    b.add({ id: `${c.id}-fin-r`, name: "Gusset fin", parent: `${c.id}-wing-r`, hinge: [[xm, H + g], [x1, H + g]], polygon: rect(xm, H + g, half, fin), foldDeg: GUSSET_FIN, role: "flap", lift: 0.4, joins: creaseTo(right && `${right}-fin`) });
    const a: Vec2 = [x0, 0];
    const e: Vec2 = [x1, 0];
    const p: Vec2 = [xm, -half];
    b.add({ id: `${c.id}-bottom`, name: "Bottom gusset", parent: c.id, hinge: [a, e], polygon: [a, p, e], foldDeg: 90, role: "bottom", lift: 0.8 });
    // the corner wings fold flat under the gusset (lift is negative because a 180° fold turns their face over)
    b.add({ id: `${c.id}-bottom-l`, name: "Bottom gusset wing", parent: `${c.id}-bottom`, hinge: [a, p], polygon: [a, [x0, -half], p], foldDeg: -180, role: "bottom", lift: -0.5, joins: creaseTo(`${left}-bottom`) });
    b.add({ id: `${c.id}-bottom-r`, name: "Bottom gusset wing", parent: `${c.id}-bottom`, hinge: [p, e], polygon: [p, [x1, -half], e], foldDeg: -180, role: "bottom", lift: -0.5, joins: creaseTo(right && `${right}-bottom`) });
  });

  // Side seam: a narrow strip down the whole blank, glued inside side wall B.
  b.add({ id: "seam", name: "Side seam flap", parent: "back", hinge: [[seam, 0], [seam, H]], polygon: rect(0, 0, seam, H), foldDeg: 90, role: "glue", lift: 0.2, joins: creaseTo("seam-top", "seam-bottom") });
  b.add({ id: "seam-top", name: "Side seam flap", parent: "back-roof", hinge: [[seam, H], [seam, H + g]], polygon: rect(0, H, seam, g), foldDeg: 90, role: "glue", lift: 0.2, joins: creaseTo("seam-fin") });
  b.add({ id: "seam-fin", name: "Side seam flap", parent: "back-fin", hinge: [[seam, H + g], [seam, H + g + fin]], polygon: rect(0, H + g, seam, fin), foldDeg: 90, role: "glue", lift: 0.2 });
  b.add({ id: "seam-bottom", name: "Side seam flap", parent: "back-bottom", hinge: [[seam, 0], [seam, -half]], polygon: rect(0, -half, seam, half), foldDeg: 90, role: "glue", lift: 0.2 });
  b.root("back-bottom");
}

// ---------------------------------------------------------------------------------------------------------------
// 2. French-fries scoop. Sector source: fry scoop in note 02 (graphicpkg.com foodservice, huhtamaki.com); no free
// source gives its geometry, so every proportion is a rule of thumb: front 60 % of the back height with a shallow
// scooped edge, side gussets glued inside the back wall, and centre reverse creases in the bottom and both sides so
// the glued scoop folds flat for shipping and pops open in use.
// ---------------------------------------------------------------------------------------------------------------
function friesScoop({ L, W, H, board }: BuildInput, b: Blank): void {
  const t = board.caliper;
  const Lp = L + t;
  const Wp = W + t;
  const hf = r05(H * 0.6);
  const dip = clamp(r05(hf * 0.1), 3, 10);
  const glue = clamp(r05(W * 0.4), 10, 16);
  const tg = glue * Math.tan(15 * DEG);
  // top edge of the front, right to left, dipping `dip` in the middle
  const scoop = Array.from({ length: 13 }, (_, i) => [Lp - (Lp * i) / 12, -hf + dip * Math.sin((Math.PI * i) / 12)] as Vec2);

  b.add({
    id: "bottom",
    name: "Bottom",
    parent: null,
    hinge: null,
    polygon: rect(0, 0, Lp, Wp),
    foldDeg: 0,
    role: "bottom",
    marks: [{ kind: "reverse-crease", points: [[0, Wp / 2], [Lp, Wp / 2]] }],
  });
  b.add({ id: "back", name: "Back wall", parent: "bottom", hinge: [[0, Wp], [Lp, Wp]], polygon: rect(0, Wp, Lp, H), foldDeg: 90, role: "wall" });
  b.add({ id: "front", name: "Front wall", parent: "bottom", hinge: [[0, 0], [Lp, 0]], polygon: [[0, 0], [Lp, 0], ...scoop], foldDeg: 90, role: "wall" });
  for (const sgn of [-1, 1]) {
    const x0 = sgn < 0 ? 0 : Lp;
    const xs = x0 + sgn * Wp;
    const id = sgn < 0 ? "side-l" : "side-r";
    b.add({
      id,
      name: "Side gusset",
      parent: "front",
      hinge: [[x0, 0], [x0, -hf]],
      polygon: [[x0, 0], [xs, 0], [xs, -H], [x0, -hf]],
      foldDeg: 90,
      role: "wall",
      marks: [{ kind: "reverse-crease", points: [[x0 + (sgn * Wp) / 2, 0], [x0 + (sgn * Wp) / 2, -(H + hf) / 2]] }],
    });
    b.add({
      id: `${id}-glue`,
      name: "Glue flap",
      parent: id,
      hinge: [[xs, 0], [xs, -H]],
      polygon: [[xs, 0], [xs, -H], [xs + sgn * glue, -H + tg], [xs + sgn * glue, -tg]],
      foldDeg: 90,
      role: "glue",
      lift: 0.2,
    });
  }
  b.root("bottom");
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Chinese take-out pail (oyster pail). Sources: one-piece paperboard pail with folded corners and a wire handle
// (https://en.wikipedia.org/wiki/Oyster_pail); bottom, four tapered walls, triangular corner gussets and lid flaps
// with a tongue lock (US886074, note 03). Wall flare 10° and the flap and tongue sizes are rules of thumb.
// Corner gussets fold in half along their bisector and lie flat on the outside of the short walls, where the
// handle normally goes through. Loop crease declared with `joins`: each gusset's edge on the long wall.
// ---------------------------------------------------------------------------------------------------------------
const PAIL_FLARE = 10;

function takeoutPail({ L, W, H, board }: BuildInput, b: Blank): void {
  const t = board.caliper;
  const Lp = L + t;
  const Wp = W + t;
  const tp = taper(H, PAIL_FLARE);
  const { d, s } = tp;
  const Lt = Lp + 2 * d;
  const Wt = Wp + 2 * d;
  const base: Vec2[] = [[0, 0], [Lp, 0], [Lp, Wp], [0, Wp]];
  const ids = ["front", "right", "back", "left"];
  const names = ["Front wall", "Right wall", "Back wall", "Left wall"];
  // frame of wall i: origin at its edge's end corner, local x back along the edge, local +y outward
  const frames: Frame[] = base.map((p, i) => {
    const q = base[(i + 1) % 4];
    return { o: q, a: Math.atan2(p[1] - q[1], p[0] - q[0]) };
  });
  const len = (i: number) => (i % 2 === 0 ? Lp : Wp);

  b.add({ id: "base", name: "Bottom", parent: null, hinge: null, polygon: base, foldDeg: 0, role: "bottom" });
  const df = Wt / 2;
  const ch = clamp(r05(df * 0.2), 3, 10);
  const ds = r05(Math.min(0.35 * Lt, 0.4 * Wt));
  const tw = r05(clamp(0.3 * Lt, 20, 50));
  const so = clamp(r05(df * 0.25), 6, 12);
  const dt = so + 8;
  ids.forEach((id, i) => {
    const f = frames[i];
    const bl = len(i);
    b.add({ id, name: names[i], parent: "base", hinge: [base[i], base[(i + 1) % 4]], polygon: inFrame(f, tp.wall(bl)), foldDeg: 90 - PAIL_FLARE, role: "wall" });
    const top = (pts: Vec2[]) => inFrame(f, pts.map(([x, y]) => [x, s + y] as Vec2));
    const hinge: [Vec2, Vec2] = [at(f, [-d, s]), at(f, [bl + d, s])];
    if (id === "front") {
      const c = bl / 2;
      b.add({
        id: "lid-front",
        name: "Front lid flap",
        parent: id,
        hinge,
        polygon: top([[-d, 0], [bl + d, 0], [bl + d - ch, df], [c + tw / 2, df], [c + tw / 2 - 2, df + dt], [c - tw / 2 + 2, df + dt], [c - tw / 2, df], [-d + ch, df]]),
        foldDeg: 90 + PAIL_FLARE,
        role: "lid",
        lift: 0.1,
      });
    } else if (id === "back") {
      const c = bl / 2;
      b.add({
        id: "lid-back",
        name: "Back lid flap",
        parent: id,
        hinge,
        polygon: top([[-d, 0], [bl + d, 0], [bl + d - ch, df], [-d + ch, df]]),
        foldDeg: 90 + PAIL_FLARE,
        role: "lid",
        lift: 0.4,
        holes: [top(rect(c - tw / 2 - 1, df - so - 1.5, tw + 2, 3))],
      });
    } else {
      b.add({ id: `lid-${id}`, name: "Side lid flap", parent: id, hinge, polygon: top([[-d, 0], [bl + d, 0], [bl + d - ds, ds], [-d + ds, ds]]), foldDeg: 90 + PAIL_FLARE, role: "lid", lift: 0.7 });
    }
  });
  // corner gussets between wall i and wall i+1, at base corner i+1
  ids.forEach((_, i) => {
    const j = (i + 1) % 4;
    const O = base[j];
    const U = at(frames[i], [-d, s]);
    const V = at(frames[j], [len(j) + d, s]);
    const M = mid(U, V);
    const [short, long] = i % 2 === 1 ? [i, j] : [j, i]; // the short wall carries the gusset
    const [own, other] = short === i ? [U, V] : [V, U];
    const g = `gusset-${j + 1}`;
    b.add({ id: g, name: "Corner gusset", parent: ids[short], hinge: [O, own], polygon: [O, own, M], foldDeg: -180, role: "flap", lift: 0.3 });
    b.add({ id: `${g}-fold`, name: "Corner gusset fold", parent: g, hinge: [O, M], polygon: [O, M, other], foldDeg: 180, role: "flap", lift: -0.6, joins: creaseTo(ids[long]) });
  });
  b.root("base");
}

// ---------------------------------------------------------------------------------------------------------------
// 4. Popcorn box: tall open box whose four walls lean out (5°, rule of thumb) over a reverse-tuck style bottom.
// Sector source: popcorn box in note 02; tuck, dust-flap and glue-flap rules from note 03 (rule-of-thumb values).
// In the flat blank the tapered walls fan out around a common point, each turned by 2·atan(sin θ).
// ---------------------------------------------------------------------------------------------------------------
const POPCORN_FLARE = 5;

function popcornBox({ L, W, H, board }: BuildInput, b: Blank): void {
  const t = board.caliper;
  const Lp = L + t;
  const Wp = W + t;
  const tp = taper(H, POPCORN_FLARE);
  const { d, s, turn, corner } = tp;
  const glue = clamp(r05(W * 0.25), 10, 18);
  const tuck = clamp(r05(W * 0.35), 8, 30);
  const dust = clamp(r05(W * 0.45), 6, 40);
  const inset = Math.min(3, L * 0.06);
  const stand = 90 - POPCORN_FLARE;
  const right = (f: Frame, bPrev: number): Frame => ({ o: at(f, [bPrev, 0]), a: f.a - turn });
  const left = (f: Frame, bNew: number): Frame => {
    const a = f.a + turn;
    return { o: [f.o[0] - bNew * Math.cos(a), f.o[1] - bNew * Math.sin(a)], a };
  };
  const fFront: Frame = { o: [0, 0], a: 0 };
  const fRight = right(fFront, Lp);
  const fBack = right(fRight, Wp);
  const fLeft = left(fFront, Wp);
  const edgeR = (f: Frame, bw: number): [Vec2, Vec2] => [at(f, [bw, 0]), at(f, [bw + d, s])];
  // wall polygon in its frame, with the two corners it shares with its parent copied exactly from the hinge
  const wallOn = (f: Frame, bw: number, hinge: [Vec2, Vec2], side: "left" | "right"): Vec2[] => {
    const w = inFrame(f, tp.wall(bw));
    if (side === "left") [w[0], w[3]] = hinge; // shares its left edge with the wall before it
    else [w[1], w[2]] = hinge;
    return w;
  };
  const front = inFrame(fFront, tp.wall(Lp));
  const hRight = edgeR(fFront, Lp);
  const hBack = edgeR(fRight, Wp);
  const hLeft: [Vec2, Vec2] = [front[0], front[3]];

  b.add({ id: "bottom", name: "Bottom panel", parent: null, hinge: null, polygon: rect(0, -Wp, Lp, Wp), foldDeg: 0, role: "bottom" });
  b.add({ id: "bottom-tuck", name: "Bottom tuck", parent: "bottom", hinge: [[inset, -Wp], [Lp - inset, -Wp]], polygon: flap([inset, -Wp], [Lp - inset, -Wp], tuck, 2.5, [Lp / 2, 0]), foldDeg: stand, role: "tuck", lift: 0.2 });
  b.add({ id: "front", name: "Front wall", parent: "bottom", hinge: [[0, 0], [Lp, 0]], polygon: front, foldDeg: stand, role: "wall" });
  b.add({ id: "side-r", name: "Right wall", parent: "front", hinge: hRight, polygon: wallOn(fRight, Wp, hRight, "left"), foldDeg: corner, role: "wall" });
  b.add({ id: "back", name: "Back wall", parent: "side-r", hinge: hBack, polygon: wallOn(fBack, Lp, hBack, "left"), foldDeg: corner, role: "wall" });
  const [g0, g1] = edgeR(fBack, Lp);
  b.add({ id: "glue", name: "Glue flap", parent: "back", hinge: [g0, g1], polygon: flap(g0, g1, glue, glue * Math.tan(15 * DEG), at(fBack, [Lp / 2, s / 2])), foldDeg: corner, role: "glue", lift: 0.2 });
  b.add({ id: "side-l", name: "Left wall", parent: "front", hinge: hLeft, polygon: wallOn(fLeft, Wp, hLeft, "right"), foldDeg: corner, role: "wall" });
  for (const [id, f] of [["side-r", fRight], ["side-l", fLeft]] as const) {
    const [p, q] = [at(f, [0, 0]), at(f, [Wp, 0])];
    b.add({ id: `${id}-dust`, name: "Bottom dust flap", parent: id, hinge: [p, q], polygon: flap(p, q, dust, Math.min(dust * 0.55, W * 0.18), at(f, [Wp / 2, s / 2])), foldDeg: stand, role: "dust", lift: 0.2 });
  }
  b.root("bottom");
}

// ---------------------------------------------------------------------------------------------------------------
// 5. Sandwich wedge pack: right-triangle cross-section (base W, back H, window slope), closed by two triangular end
// panels whose edge flaps glue under the slope. Sector source: sandwich packs in note 02; window ≥ 15 mm from folds
// and cuts (Pack.ly, note 03), here also clear of the glued flaps; glue flap 13–19 mm (note 03). The window is a
// knife cut-out; the film behind it is a separate plastic part (note 02). Other proportions are rules of thumb.
// ---------------------------------------------------------------------------------------------------------------
const WINDOW_MARGIN = 15;

function sandwichWedge({ L, W, H, board }: BuildInput, b: Blank): void {
  const t = board.caliper;
  const Lp = L + t;
  const Wp = W + t;
  const Hp = H + t;
  const hyp = Math.hypot(Wp, Hp);
  const slope = Math.atan2(Hp, Wp) / DEG; // base-to-slope angle
  const glue = 15;
  const end = clamp(r05(Math.min(Wp, Hp) * 0.1), 8, 12);
  const side = Math.max(WINDOW_MARGIN, end + 3);
  const topM = Math.max(WINDOW_MARGIN, glue + 3);
  b.add({ id: "base", name: "Base", parent: null, hinge: null, polygon: rect(0, 0, Lp, Wp), foldDeg: 0, role: "bottom" });
  b.add({ id: "back", name: "Back wall", parent: "base", hinge: [[0, Wp], [Lp, Wp]], polygon: rect(0, Wp, Lp, Hp), foldDeg: 90, role: "wall" });
  b.add({ id: "back-glue", name: "Glue flap", parent: "back", hinge: [[0, Wp + Hp], [Lp, Wp + Hp]], polygon: flap([0, Wp + Hp], [Lp, Wp + Hp], glue, glue * Math.tan(15 * DEG), [Lp / 2, Wp]), foldDeg: 90 + slope, role: "glue", lift: 0.3 });
  b.add({
    id: "slope",
    name: "Window slope",
    parent: "base",
    hinge: [[0, 0], [Lp, 0]],
    polygon: rect(0, -hyp, Lp, hyp),
    foldDeg: 180 - slope,
    role: "top",
    holes: [roundRect(side, -hyp + topM, Lp - 2 * side, hyp - topM - WINDOW_MARGIN, 5)],
  });
  for (const sgn of [-1, 1]) {
    const x0 = sgn < 0 ? 0 : Lp;
    const id = sgn < 0 ? "end-l" : "end-r";
    const apex: Vec2 = [x0 + sgn * Hp, Wp];
    b.add({ id, name: "Triangle end panel", parent: "base", hinge: [[x0, 0], [x0, Wp]], polygon: [[x0, 0], [x0, Wp], apex], foldDeg: 90, role: "wall" });
    b.add({ id: `${id}-flap`, name: "End glue flap", parent: id, hinge: [[x0, 0], apex], polygon: flap([x0, 0], apex, end, end, [x0, Wp]), foldDeg: 90, role: "glue", lift: 0.3 });
  }
  b.root("base");
}

// ---------------------------------------------------------------------------------------------------------------
// 6–7. Cone developments (paper cup side wall, cone sleeve). Formulas from note 03 (raw.org): slant
// m = √(h² + (R − r)²), outer radius M = m·R/(R − r), inner radius M − m, sector angle α = 360°·(R − r)/m, seam
// overlap Δα = overlap / M. Check: the outer arc M·α (rad) = 2π·m·R/(R − r)·(R − r)/m = 2πR, the rim circumference.
// A cone cannot be folded from straight hinges, so the wall is one flat piece with no fold in 3D; the arcs are
// polylines of ≤ 1.5° steps. The seam overlap is part of the same piece (cup seams are sealed, not creased).
// ---------------------------------------------------------------------------------------------------------------
function coneWall(b: Blank, id: string, name: string, R: number, r: number, h: number, seam: number, tear = false): Vec2[] {
  const rr = Math.min(r, R - 1); // the narrow end must be narrower than the wide end
  const m = Math.hypot(h, R - rr);
  const M = (m * R) / (R - rr);
  const span = (2 * Math.PI * (R - rr)) / m + seam / M;
  const seg = Math.max(16, Math.ceil(span / (1.5 * DEG)));
  // The sector opens upwards (rim at the top of the sheet), so artwork drawn upright on the flat blank reads upright
  // on the cup.
  const [a0, a1] = [Math.PI / 2 - span / 2, Math.PI / 2 + span / 2];
  const polygon = [...arc(0, 0, M, a0, a1, seg), ...arc(0, 0, M - m, a1, a0, seg)];
  // tear line a quarter of the slant below the wide rim (rule of thumb), so the top of a cone sleeve tears off
  const marks = tear ? [{ kind: "tear" as const, points: arc(0, 0, M - clamp(r05(m * 0.25), 15, 40), a0, a1, seg) }] : undefined;
  b.add({ id, name, parent: null, hinge: null, polygon, foldDeg: 0, role: "wall", marks });
  b.root(id);
  return polygon;
}

/**
 * The 3D body a cone development rolls onto (containers): the frustum with radii R (top) and r (bottom), its apex below
 * the bottom at slant distance M − m, the same numbers as coneWall. The body stands 15 mm behind the flat blank.
 */
function coneBody(b: Blank, wall: string, R: number, r: number, h: number, kind: "cup" | "cone", extra: LabelWrap[] = []): ContainerSpec {
  const rr = Math.min(r, R - 1);
  const m = Math.hypot(h, R - rr);
  const M = (m * R) / (R - rr);
  const alpha = Math.asin((R - rr) / m);
  const top = Math.max(...b.panels.flatMap((p) => p.polygon.map((v) => v[1])));
  const cup = kind === "cup";
  return {
    kind,
    profile: cup ? [[0, 0], [rr, 0], [R, h], [R + 1.2, h]] : [[0, 0], [rr, 0], [R, h], [0, h]],
    label: { bottom: 0, top: h },
    material: "paper",
    tint: cup ? "#f7f5ef" : "#d6a15f",
    // an ice-cream scoop on the cone
    ...(cup ? {} : { closure: { radius: R * 0.97, bottom: h - 1, top: h + R * 0.85, material: "plastic" as const, tint: "#f4c9d6", shape: "dome" as const } }),
    at: [0, top + 15 + R],
    wraps: [{ mode: "cone", panels: [wall], apex: [0, 0], midDeg: 90, zApex: -(M - m) * Math.cos(alpha), halfAngleDeg: (alpha * 180) / Math.PI, opensUp: true }, ...extra],
  };
}

const CUP_SEAM = 6; // side-seam overlap at the rim, rule of thumb (5–8 mm on cup blanks)

function paperCup({ L, W, H }: BuildInput, b: Blank): void {
  const wall = coneWall(b, "wall", "Cup side wall", L / 2, W / 2, H, CUP_SEAM);
  // Bottom disc: a 24-sided polygon whose edges touch the bottom circle, with a rim of tabs that turn up 90°.
  // A real cup bottom is drawn into a cup shape in the cup machine; the tabs stand in for that formed rim.
  const n = 24;
  const rim = clamp(r05(W * 0.12), 5, 10);
  const rc = W / 2 / Math.cos(Math.PI / n);
  const xs = wall.map((p) => p[0]);
  const c: Vec2 = [Math.max(...xs) + rim + rc + 15, Math.max(...wall.map((p) => p[1])) - rim - rc];
  const verts = Array.from({ length: n }, (_, i) => [c[0] + rc * Math.cos((2 * Math.PI * i) / n), c[1] + rc * Math.sin((2 * Math.PI * i) / n)] as Vec2);
  b.add({ id: "disc", name: "Bottom disc", parent: null, hinge: null, polygon: verts, foldDeg: 0, role: "bottom" });
  verts.forEach((p, i) => {
    const q = verts[(i + 1) % n];
    b.add({ id: `rim-${i + 1}`, name: "Bottom rim tab", parent: "disc", hinge: [p, q], polygon: flap(p, q, rim, 0, c), foldDeg: 90, role: "flap" });
  });
  b.root("disc");
  const disc: LabelWrap = { mode: "disc", panels: ["disc", ...verts.map((_, i) => `rim-${i + 1}`)], center: c, z: 0.6 };
  b.container = coneBody(b, "wall", L / 2, W / 2, H, "cup", [disc]);
}

function coneSleeve({ L, W, H }: BuildInput, b: Blank): void {
  coneWall(b, "sleeve", "Cone sleeve", L / 2, W / 2, H, 8, true); // 8 mm glued seam, rule of thumb
  b.container = coneBody(b, "sleeve", L / 2, W / 2, H, "cone");
}

export const FOOD_STRUCTURES: StructureDef[] = [
  food(
    {
      id: "gable-top-carton",
      name: "Gable-top carton",
      code: "ECMA A10.75",
      blurb: "Pure-Pak style milk and juice carton with a sealed gable roof, inward-folding gussets, a top sealing fin and a flat sealed bottom.",
      dims: { L: dim("Length", 40, 120, 70), W: dim("Width", 40, 120, 70), H: dim("Wall height", 40, 320, 210) },
      materials: ["lpb-315", "cupstock-280", "sbs-300", "sbs-350"],
    },
    gableTopCarton,
  ),
  food(
    {
      id: "fries-scoop",
      name: "French-fries scoop",
      code: "DM-FDS-01",
      blurb: "Flat-folded fries scoop with a high back, a low scooped front and glued side gussets that pop open for serving.",
      dims: { L: dim("Width", 50, 180, 95), W: dim("Bottom depth", 15, 70, 35), H: dim("Back height", 60, 220, 120) },
      materials: ["sbs-300", "cupstock-280", "kraft-350", "sbs-350"],
    },
    friesScoop,
  ),
  food(
    {
      id: "takeout-pail",
      name: "Take-out pail",
      code: "DM-FDS-02",
      blurb: "Chinese take-out oyster pail: tapered square pail with folded corner gussets and four interlocking lid flaps (wire handle not included).",
      dims: { L: dim("Bottom length", 40, 160, 75), W: dim("Bottom width", 40, 140, 60), H: dim("Height", 50, 160, 90) },
      materials: ["cupstock-280", "sbs-300", "sbs-350", "kraft-350"],
    },
    takeoutPail,
  ),
  food(
    {
      id: "popcorn-box",
      name: "Popcorn box",
      code: "DM-FDS-03",
      blurb: "Tall open popcorn box whose walls flare out towards the top, with a tuck bottom, for cinemas and events.",
      dims: { L: dim("Bottom length", 40, 200, 75), W: dim("Bottom width", 30, 150, 50), H: dim("Height", 80, 350, 180) },
      materials: ["sbs-350", "sbs-300", "kraft-350", "fbb-400"],
    },
    popcornBox,
  ),
  food(
    {
      id: "sandwich-wedge",
      name: "Sandwich wedge pack",
      code: "DM-FDS-04",
      blurb: "Triangular sandwich wedge carton with a window on the slope to show the cut face, for grab-and-go sandwiches.",
      dims: { L: dim("Pack length", 45, 140, 70), W: dim("Base depth", 60, 200, 125), H: dim("Back height", 60, 200, 125) },
      materials: ["sbs-300", "kraft-350", "fbb-350", "cub-400"],
    },
    sandwichWedge,
  ),
  food(
    {
      id: "paper-cup",
      name: "Paper cup",
      code: "DM-FDS-05",
      blurb: "Flat side-wall sector of a paper cup, worked out from its top and bottom diameters and height, with a separate bottom disc.",
      dims: { L: dim("Top diameter", 40, 120, 80), W: dim("Bottom diameter", 30, 100, 56), H: dim("Height", 30, 200, 93) },
      materials: ["cupstock-280", "lpb-315", "sbs-300"],
    },
    paperCup,
  ),
  food(
    {
      id: "cone-sleeve",
      name: "Cone sleeve",
      code: "DM-FDS-06",
      blurb: "Cone-shaped sleeve for ice-cream and snack cones, cut as a flat sector with a glued seam and a tear line near the top.",
      dims: { L: dim("Top diameter", 40, 120, 70), W: dim("Tip diameter", 4, 40, 12), H: dim("Sleeve height", 50, 220, 110) },
      materials: ["sbs-250", "cupstock-280", "metallized-350", "sbs-300"],
    },
    coneSleeve,
  ),
];
