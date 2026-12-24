// Retail, pharma and cosmetics folding cartons (batch "cartons", codes DM-CTN-NN or the real ECMA code).
// Research notes: creaseos-packaging-research 01 (ECMA/FEFCO), 03 (construction geometry), 05 (specialty), 06 (pharma rules).
//
// Shared sleeve: glue | back | side A | front | side B (panels 1–4 counted from the glue seam, as ECMA numbers them).
// Every panel is inside + board caliper crease to crease, so the folded outside is about inside + 2 × caliper
// (cardboardshaper ECMA A20.20.03.01, note 03; FEFCO crease-centre convention, tis-gdv.de/?p=124).
import { centroid } from "../fold";
import { clamp, defineStructure, r05, rect } from "../dieline";
import type { Blank } from "../dieline";
import type { BuildInput, DimSpec, Mark, Panel, StructureDef, Vec2 } from "../types";

const CARTON = ["sbs-350", "fbb-400", "sbs-300", "c1s-350", "kraft-350"];
const PHARMA = ["sbs-300", "sbs-350", "fbb-350", "sbs-250"];
const dim = (label: string, min: number, max: number, def: number): DimSpec => ({ label, min, max, default: def });
const DEG = Math.PI / 180;

/** Polygon with repeated consecutive points dropped (clamped sizes can collapse an edge to nothing). */
function poly(...pts: Vec2[]): Vec2[] {
  const out: Vec2[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) out.push(p);
  }
  const [f, l] = [out[0], out[out.length - 1]];
  if (out.length > 1 && Math.hypot(f[0] - l[0], f[1] - l[1]) <= 1e-6) out.pop();
  return out;
}

/** Points on a circular arc from angle a0 to a1 (radians), both ends included. */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, seg: number): Vec2[] {
  return Array.from({ length: seg + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / seg;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Vec2;
  });
}

/** Euro hang slot: a w × h oblong with round ends, as a polygon (8 segments per end). */
export function euroSlot(cx: number, cy: number, w = 32, h = 10): Vec2[] {
  const r = h / 2;
  const s = w / 2 - r;
  return [...arc(cx + s, cy, r, -Math.PI / 2, Math.PI / 2, 8), ...arc(cx - s, cy, r, Math.PI / 2, (3 * Math.PI) / 2, 8)];
}

function roundedRect(x: number, y: number, w: number, h: number, r: number): Vec2[] {
  const q = Math.PI / 2;
  return [
    ...arc(x + w - r, y + r, r, -q, 0, 4),
    ...arc(x + w - r, y + h - r, r, 0, q, 4),
    ...arc(x + r, y + h - r, r, q, 2 * q, 4),
    ...arc(x + r, y + r, r, 2 * q, 3 * q, 4),
  ];
}

type Wall = "back" | "side-a" | "front" | "side-b";
type Part = Wall | "glue";
type Extra = Partial<Record<Part, Partial<Panel>>>;

interface Geo {
  t: number;
  Lp: number;
  Wp: number;
  Hp: number;
  g: number;
  x: Record<Part, number>;
  tuckT: number;
  inset: number;
  dustD: number;
  dustCh: number;
}

function geo({ L, W, H, board }: BuildInput): Geo {
  const t = board.caliper;
  const [Lp, Wp, Hp] = [L + t, W + t, H + t];
  // Glue flap 13–19 mm, never under 5 (Packmage, note 03); narrow cartons get a narrower one.
  const g = clamp(r05(Wp * 0.3), 8, 18);
  return {
    t,
    Lp,
    Wp,
    Hp,
    g,
    x: { glue: 0, back: g, "side-a": g + Lp, front: g + Lp + Wp, "side-b": g + 2 * Lp + Wp },
    // Tuck depth 15–22 mm ≈ 0.25·W clamped (rule of thumb, note 03), never more than 40 % of the wall.
    tuckT: Math.min(clamp(r05(Wp * 0.25), 15, 22), r05(Hp * 0.4)),
    inset: Math.min(3, Lp * 0.06),
    // Dust flap ≈ W/2 + 1.5, under 0.8·W (rule of thumb, note 03); kept short of half the lid so the pair never meets.
    dustD: Math.min(r05(Wp / 2 + 1.5), r05(Wp * 0.8), r05(Lp * 0.45)),
    dustCh: Math.min(Wp * 0.18, r05(Wp / 2 + 1.5) * 0.55),
  };
}

/** The four walls and the glue flap. `anchor` hangs from `parent` along y = 0; the rest chain round the sleeve. */
function walls(b: Blank, s: Geo, anchor: "back" | "front", parent: string, extra: Extra = {}): void {
  const names: Record<Wall, string> = { back: "Back wall", "side-a": "Side wall A", front: "Front wall", "side-b": "Side wall B" };
  const width = (w: Wall) => (w === "back" || w === "front" ? s.Lp : s.Wp);
  const v = (x: number): [Vec2, Vec2] => [[x, 0], [x, s.Hp]];
  const add = (id: Wall, par: string, hinge: [Vec2, Vec2]) =>
    b.add({ id, name: names[id], parent: par, hinge, polygon: rect(s.x[id], 0, width(id), s.Hp), foldDeg: 90, role: "wall", ...extra[id] });

  add(anchor, parent, [[s.x[anchor], 0], [s.x[anchor] + s.Lp, 0]]);
  if (anchor === "back") {
    add("side-a", "back", v(s.x["side-a"]));
    add("front", "side-a", v(s.x.front));
  } else {
    add("side-a", "front", v(s.x.front));
    add("back", "side-a", v(s.x["side-a"]));
  }
  add("side-b", "front", v(s.x["side-b"]));
  // 15° taper on the glue flap ends (ArtiosCAD StyleMaker, rule of thumb, note 03).
  const tp = Math.min(s.g * Math.tan(15 * DEG), s.Hp * 0.2);
  b.add({
    id: "glue",
    name: "Glue flap",
    parent: "back",
    hinge: v(s.g),
    polygon: [[0, tp], [s.g, 0], [s.g, s.Hp], [0, s.Hp - tp]],
    foldDeg: 90,
    role: "glue",
    lift: 0.2,
    ...extra.glue,
  });
}

/** Tuck flap with a 2.5 mm lead-in bevel on the free corners (note 03: lead-in 2–3 mm). dir 1 = up, -1 = down. */
function tuckShape(xa: number, xb: number, y: number, d: number, dir: 1 | -1): Vec2[] {
  const bv = Math.min(2.5, d / 3, (xb - xa) / 4);
  const Y = (k: number) => y + dir * k;
  return [[xa, y], [xb, y], [xb, Y(d - bv)], [xb - bv, Y(d)], [xa + bv, Y(d)], [xa, Y(d - bv)]];
}

interface LidOpts {
  root?: boolean;
  /** Glue-sealed tuck on a perforated hinge, with a perforated tear tab in the lid (tamper evidence). */
  sealed?: boolean;
}

/** Tuck lid on `wall` at the top or bottom end; the bottom lid may be the root of the piece. */
function lid(b: Blank, s: Geo, end: "top" | "bottom", wall: "back" | "front", o: LidOpts = {}): void {
  const x = s.x[wall];
  const dir = end === "top" ? 1 : -1;
  const y0 = end === "top" ? s.Hp : 0;
  const yEdge = y0 + dir * s.Wp;
  const Top = end === "top" ? "Top" : "Bottom";
  const marks: Mark[] = [];
  if (o.sealed) {
    // Tear tab: a U of tear perforation into the lid from its free edge, closed by the perforated tuck hinge (rule of thumb).
    const cx = x + s.Lp / 2;
    const tw = clamp(r05(s.Lp * 0.25), 10, 20) / 2;
    const th = Math.min(8, s.Wp * 0.4);
    marks.push({ kind: "tear", points: [[cx - tw, yEdge], [cx - tw, yEdge - dir * th], [cx + tw, yEdge - dir * th], [cx + tw, yEdge]] });
  }
  b.add({
    id: end,
    name: `${Top} lid`,
    parent: o.root ? null : wall,
    hinge: o.root ? null : [[x, y0], [x + s.Lp, y0]],
    polygon: rect(x, Math.min(y0, yEdge), s.Lp, s.Wp),
    foldDeg: o.root ? 0 : 90,
    role: end === "top" ? "lid" : "bottom",
    lift: o.root ? 0 : 0.1,
    ...(marks.length ? { marks } : {}),
  });
  b.add({
    id: `${end}-tuck`,
    name: o.sealed ? `Sealed ${end} tuck` : `${Top} tuck`,
    parent: end,
    hinge: [[x + s.inset, yEdge], [x + s.Lp - s.inset, yEdge]],
    ...(o.sealed ? { hingeKind: "perforation" as const } : {}),
    polygon: tuckShape(x + s.inset, x + s.Lp - s.inset, yEdge, s.tuckT, dir),
    foldDeg: 90,
    role: "tuck",
    lift: 0.2,
  });
}

function dust(b: Blank, s: Geo, end: "top" | "bottom"): void {
  const dir = end === "top" ? 1 : -1;
  const y = end === "top" ? s.Hp : 0;
  for (const side of ["side-a", "side-b"] as const) {
    const [xa, xb] = [s.x[side], s.x[side] + s.Wp];
    b.add({
      id: `${side}-dust-${end}`,
      name: end === "top" ? "Top dust flap" : "Bottom dust flap",
      parent: side,
      hinge: [[xa, y], [xb, y]],
      polygon: [[xa, y], [xb, y], [xb - s.dustCh, y + dir * s.dustD], [xa + s.dustCh, y + dir * s.dustD]],
      foldDeg: 90,
      role: "dust",
    });
  }
}

/** Crash-lock geometry (exported for tests): bottom panel depths and the glue-triangle leg. */
export function crashLockGeometry(Lp: number, Wp: number) {
  // Bottom panels ≈ W/2 deep (US2569335; boxdielines, note 03); 1 mm gap where the two meet (hook clearance 0.8–1.2, RoT).
  const dL = Wp / 2 - 0.5;
  // Side bottom panels: steep 63° sides so the glue triangle always lands on board (geometry, see test).
  const dW = r05(Math.min(Wp, Lp) * 0.45);
  const leg = Math.min(dL, dW);
  return { dL, dW, chW: dW * 0.5, leg, c: Math.min(r05(dL * 0.4), Lp * 0.25) };
}

/**
 * Pre-glued crash-lock bottom (ECMA A60, FEFCO 0711–0713): four bottom panels. The two long ones (panels 1 and 3) carry a
 * glue triangle cut off by a 45° crease that bisects the corner; at the gluer each triangle is glued to the next short
 * panel, so squaring the flat sleeve pulls the bottom open and it locks with no hand folding.
 */
function crashBottom(b: Blank, s: Geo): void {
  const { Lp, Wp } = s;
  const { dL, dW, chW, leg, c } = crashLockGeometry(Lp, Wp);
  for (const wall of ["back", "front"] as const) {
    const x0 = s.x[wall];
    const id = `${wall}-bottom`;
    const root = wall === "back";
    b.add({
      id,
      name: root ? "Back bottom panel" : "Front bottom panel",
      parent: root ? null : wall,
      hinge: root ? null : [[x0, 0], [x0 + Lp, 0]],
      polygon: poly([x0, 0], [x0 + Lp, 0], [x0 + Lp - c, -dL], [x0 + leg, -dL], [x0 + leg, -leg]),
      foldDeg: root ? 0 : 90,
      role: "bottom",
      lift: root ? 0 : 0.3,
    });
    b.add({
      id: `${wall}-glue-triangle`,
      name: "Glue triangle",
      parent: id,
      hinge: [[x0, 0], [x0 + leg, -leg]],
      polygon: [[x0, 0], [x0 + leg, -leg], [x0, -leg]],
      foldDeg: 0, // lies flat on its panel once erected; it only folds while the carton is flat
      role: "glue",
      lift: root ? 0.05 : 0.35,
    });
  }
  for (const side of ["side-a", "side-b"] as const) {
    const x = s.x[side];
    b.add({
      id: `${side}-bottom`,
      name: "Side bottom panel",
      parent: side,
      hinge: [[x, 0], [x + Wp, 0]],
      polygon: [[x, 0], [x + Wp, 0], [x + Wp - chW, -dW], [x + chW, -dW]],
      foldDeg: 90,
      role: "bottom",
      lift: 0.15,
    });
  }
}

/** 1-2-3 snap-lock geometry (exported for tests). */
export function snapLockGeometry(Lp: number, Wp: number) {
  const k = 1 / Math.tan(60 * DEG); // slot sides at 60° to the edge, 120° inside (US4583678 ~50°/120°, note 03)
  const clr = 0.5; // tongue-to-slot clearance (rule of thumb)
  const dB = Wp / 2;
  const c = Math.min(r05(dB * 0.4), Lp * 0.2);
  const sw = clamp(r05(Lp * 0.3), 8, 40); // slot mouth (rule of thumb)
  const n = Math.min(clamp(r05(Wp * 0.2), 3, 15), dB - 3, ((Lp - sw) / 2 - c - 2) / k); // slot depth
  return { k, clr, dB, c, sw, n, dF: Wp / 2 - clr, dS: r05(Math.min(Lp * 0.35, Wp)) };
}

/**
 * 1-2-3 snap-lock bottom (ECMA A55, US4477017): fold in the side flaps (1), then the back panel (2) whose free edge has a
 * dovetail slot, then press the front panel (3) so its dovetail tongue snaps into the slot past the locking points.
 */
function snapBottom(b: Blank, s: Geo): void {
  const { Lp, Wp } = s;
  const { k, clr, dB, c, sw, n, dF, dS } = snapLockGeometry(Lp, Wp);
  const xb = s.x.back;
  const mb = xb + Lp / 2;
  b.add({
    id: "back-bottom",
    name: "Back lock panel (2)",
    parent: null,
    hinge: null,
    polygon: [
      [xb, 0], [xb + Lp, 0], [xb + Lp - c, -dB],
      [mb + sw / 2, -dB], [mb + sw / 2 + n * k, -dB + n], [mb - sw / 2 - n * k, -dB + n], [mb - sw / 2, -dB],
      [xb + c, -dB],
    ],
    foldDeg: 0,
    role: "bottom",
  });
  const xf = s.x.front;
  const mf = xf + Lp / 2;
  const hw0 = sw / 2 - clr - clr * k; // tongue half-width at its neck, clr behind the slot mouth
  const hw1 = sw / 2 - clr + (n - clr) * k; // half-width at the tip, clr short of the slot bottom
  const yTip = -(Wp / 2 + n - clr);
  b.add({
    id: "front-bottom",
    name: "Front tongue panel (3)",
    parent: "front",
    hinge: [[xf, 0], [xf + Lp, 0]],
    polygon: [
      [xf, 0], [xf + Lp, 0], [xf + Lp - c, -dF],
      [mf + hw0, -dF], [mf + hw1, yTip], [mf - hw1, yTip], [mf - hw0, -dF],
      [xf + c, -dF],
    ],
    foldDeg: 90,
    role: "bottom",
    lift: 0.3,
  });
  const ch = Math.min(dS * 0.5, Wp * 0.3);
  for (const side of ["side-a", "side-b"] as const) {
    const x = s.x[side];
    b.add({
      id: `${side}-bottom`,
      name: "Side bottom flap (1)",
      parent: side,
      hinge: [[x, 0], [x + Wp, 0]],
      polygon: [[x, 0], [x + Wp, 0], [x + Wp - ch, -dS], [x + ch, -dS]],
      foldDeg: 90,
      role: "bottom",
      lift: -0.15,
    });
  }
}

/** Distance kept between a window and the creases round it (exported for tests). */
export function windowMargin(Lp: number, Hp: number): number {
  // ≥ 15 mm from folds and cuts (Pack.ly; others 12–15 mm, note 03); small panels shrink it, never below 5 mm.
  return clamp(Math.min(Lp, Hp) * 0.25, 5, 15);
}

/** Euro-slot header geometry (exported for tests). */
export function hangTabGeometry(Hp: number) {
  // Header 35–48 mm; slot 32 × 10 mm with ≥ 12 mm board above it (boxdielines; DIN EN 13010 to verify, note 05).
  return { header: clamp(r05(Hp * 0.3), 35, 48), slot: [32, 10] as Vec2, above: 12 };
}

/** Thumb notch radius on a playing-card box front (rule of thumb: about a 20 mm wide half-moon on a poker box). */
export const thumbNotchRadius = (Lp: number) => clamp(r05(Lp * 0.16), 6, 12);

/** Card clearance per side inside a playing-card box: 63 × 88 cards → ≈ 66 × 91 mm outside (thegamecrafter, cartamundi, note 05). */
export const CARD_CLEARANCE = 1;

/** Hinge-lid pack geometry (exported for tests). */
export function flipTopGeometry({ W, H, board }: BuildInput) {
  const t = board.caliper;
  const Hp = H + t;
  const lidH = clamp(r05(Hp * 0.25), 12, 60); // lid about a quarter of the pack (rule of thumb)
  const Hb = Hp - lidH;
  const p = lidH - 2; // collar stands this far above the body cut, 2 mm under the closed lid (rule of thumb)
  const q = clamp(r05(Hb * 0.35), 8, 30); // collar glued inside the body this deep (rule of thumb)
  return { t, Hp, lidH, Hb, p, q, hc: p + q, Wc: Math.max(W * 0.6, W - 2) };
}

const crashLock = defineStructure(
  {
    // ECMA A60.20.00.03 (crash-lock + tuck, cagstans.ch ECMA-Code-Katalog.pdf, note 01; sources disagree on .00/.01);
    // 45° crease bisecting the corner and W/2 bottom panels: US2569335 (patents.google.com/patent/US2569335), boxdielines.com.
    id: "crash-lock-bottom",
    name: "Crash-lock bottom carton",
    code: "ECMA A60.20.00.03",
    category: "tuck",
    blurb:
      "Pre-glued crash-lock (auto) bottom with a tuck top: 45° glue triangles pull the base open when the flat sleeve is squared, for fast hand or machine packing in pharma, cosmetics and retail.",
    dims: { L: dim("Length", 30, 300, 80), W: dim("Width", 20, 200, 50), H: dim("Height", 40, 400, 120) },
    materials: [...CARTON, "e-flute-white"],
  },
  (input, b) => {
    const s = geo(input);
    crashBottom(b, s);
    walls(b, s, "back", "back-bottom");
    lid(b, s, "top", "front");
    dust(b, s, "top");
    b.root("back-bottom");
  },
);

const snapLock = defineStructure(
  {
    // ECMA A55.20.01.03 (snap-lock 1-2-3 + tuck, note 01); dovetail slot and locking points: US4477017, US4583678;
    // Pack.ly adds an extra flap when the base is more than twice as long as deep (not modelled).
    id: "snap-lock-bottom",
    name: "Snap-lock 1-2-3 bottom carton",
    code: "ECMA A55.20.01.03",
    category: "tuck",
    blurb:
      "Tuck-top carton with a 1-2-3 snap-lock bottom: side flaps, then a slotted back panel, then a front tongue that snaps in, giving a strong base without glue for heavier retail goods.",
    dims: { L: dim("Length", 30, 300, 80), W: dim("Width", 20, 200, 50), H: dim("Height", 40, 400, 120) },
    materials: [...CARTON, "e-flute-white"],
  },
  (input, b) => {
    const s = geo(input);
    snapBottom(b, s);
    walls(b, s, "back", "back-bottom");
    lid(b, s, "top", "front");
    dust(b, s, "top");
    b.root("back-bottom");
  },
);

const hangTab = defineStructure(
  {
    // Note 01 lists ECMA closure 21 (tuck + extended back for hanging) but no full style code, so DM-CTN-01.
    // Header, euro slot and board above it: boxdielines.com (note 05). Double-thickness lining: rule of thumb.
    id: "hang-tab-carton",
    name: "Hang-tab tuck carton",
    code: "DM-CTN-01",
    category: "tuck",
    blurb:
      "Tuck-end carton whose back wall runs up into a double-thickness hang tab with a 32 × 10 mm euro slot, for peg-hook display of toys, cosmetics and hardware.",
    dims: { L: dim("Length", 45, 250, 90), W: dim("Width", 15, 120, 30), H: dim("Height", 60, 350, 150) },
    materials: CARTON,
  },
  (input, b) => {
    const s = geo(input);
    const { header, slot, above } = hangTabGeometry(s.Hp);
    const xb = s.x.back;
    const cx = xb + s.Lp / 2;
    const yTop = s.Hp + header;
    walls(b, s, "back", "bottom", {
      back: {
        name: "Back wall with hang tab",
        polygon: rect(xb, 0, s.Lp, yTop),
        holes: [euroSlot(cx, yTop - above - slot[1] / 2, slot[0], slot[1])],
      },
    });
    // The lining folds 180° down behind the tab; its slot is the mirror image so both line up.
    b.add({
      id: "hang-tab-lining",
      name: "Hang tab lining",
      parent: "back",
      hinge: [[xb, yTop], [xb + s.Lp, yTop]],
      polygon: rect(xb, yTop, s.Lp, header - 2),
      holes: [euroSlot(cx, yTop + above + slot[1] / 2, slot[0], slot[1])],
      foldDeg: 180,
      role: "flap",
      lift: 0.3,
    });
    lid(b, s, "bottom", "back", { root: true });
    dust(b, s, "bottom");
    lid(b, s, "top", "front");
    dust(b, s, "top");
    b.root("bottom");
  },
);

const windowCarton = defineStructure(
  {
    // Reverse tuck end (ECMA A20.20.03.01 base style) with a front window; margins: Pack.ly (note 03); PET film 35–50 µm (note 05).
    id: "window-carton",
    name: "Window carton",
    code: "DM-CTN-02",
    category: "tuck",
    blurb:
      "Reverse tuck end carton with a die-cut window in the front wall, kept 15 mm clear of the creases, for showing cosmetics, toys and food through a PET film patch.",
    dims: { L: dim("Length", 20, 400, 90), W: dim("Width", 12, 300, 50), H: dim("Height", 20, 500, 150) },
    materials: CARTON,
  },
  (input, b) => {
    const s = geo(input);
    const m = windowMargin(s.Lp, s.Hp);
    const [ww, wh] = [s.Lp - 2 * m, s.Hp - 2 * m];
    const r = Math.min(3, ww / 4, wh / 4);
    lid(b, s, "bottom", "front", { root: true });
    walls(b, s, "front", "bottom", { front: { holes: [roundedRect(s.x.front + m, m, ww, wh, r)] } });
    dust(b, s, "bottom");
    lid(b, s, "top", "back");
    dust(b, s, "top");
    b.root("bottom");
  },
);

const playingCard = defineStructure(
  {
    // Box for 63 × 88 mm cards ≈ 66 × 91 × 17–20 mm with a thumb notch (thegamecrafter.com, cartamundi.com, note 05).
    // Reverse tuck so the front's top edge is a free cut where the half-moon notch sits; notch size is a rule of thumb.
    id: "playing-card-box",
    name: "Playing-card tuck box",
    code: "DM-CTN-03",
    category: "tuck",
    blurb:
      "Reverse tuck box sized from the card and deck thickness, with a half-moon thumb notch on the front at the tuck end, for poker, bridge and tarot decks and game cards.",
    dims: { L: dim("Card width", 40, 130, 63), W: dim("Deck thickness", 8, 70, 22), H: dim("Card height", 50, 180, 88) },
    materials: ["sbs-300", "sbs-350", "c1s-350", "sbs-250", "metallized-350"],
  },
  (input, b) => {
    const s = geo({ ...input, L: input.L + 2 * CARD_CLEARANCE, H: input.H + 2 * CARD_CLEARANCE });
    const xf = s.x.front;
    const cx = xf + s.Lp / 2;
    const r = thumbNotchRadius(s.Lp);
    lid(b, s, "bottom", "front", { root: true });
    walls(b, s, "front", "bottom", {
      front: {
        polygon: [[xf, 0], [xf + s.Lp, 0], [xf + s.Lp, s.Hp], ...arc(cx, s.Hp, r, 0, -Math.PI, 12), [xf, s.Hp]],
      },
    });
    dust(b, s, "bottom");
    lid(b, s, "top", "back");
    dust(b, s, "top");
    b.root("bottom");
  },
);

const flipTop = defineStructure(
  {
    // Hinge-lid pack: main blank + separate inner frame (US5161733, note 05); collar glued inside front and sides
    // (US4753383, note 03); lid hinges on the back panel only (EU TPD art. 14, note 03); ~88.9 × 57.2 × 22.4 mm pack.
    id: "flip-top-carton",
    name: "Hinge-lid flip-top carton",
    code: "DM-CTN-04",
    category: "tuck",
    blurb:
      "Hinge-lid pack whose lid swings open on a crease across the back over a separate glued-in inner collar, as used for mints, cards and cigarette-style packs.",
    dims: { L: dim("Width", 30, 150, 56), W: dim("Depth", 12, 60, 22), H: dim("Height", 40, 200, 88) },
    materials: ["sbs-300", "sbs-350", "fbb-350", "c1s-350", "metallized-350"],
  },
  (input, b) => {
    const { t, Hp, lidH, Hb, p, q, hc, Wc } = flipTopGeometry(input);
    const Lp = input.L + t;
    const Wp = input.W + t;
    // Shell. The front body is the root; folded, the pack is stood upright (front at y = Wp, bottom on z = 0).
    b.add({ id: "front-body", name: "Front body", parent: null, hinge: null, polygon: rect(0, 0, Lp, Hb), foldDeg: 0, role: "wall" });
    b.add({ id: "bottom", name: "Bottom", parent: "front-body", hinge: [[0, 0], [Lp, 0]], polygon: rect(0, -Wp, Lp, Wp), foldDeg: 90, role: "bottom" });
    const yB = -Wp; // back starts here and runs down the sheet
    b.add({ id: "back-body", name: "Back body", parent: "bottom", hinge: [[0, yB], [Lp, yB]], polygon: rect(0, yB - Hb, Lp, Hb), foldDeg: 90, role: "wall" });
    const yH = yB - Hb; // the lid hinge
    b.add({ id: "lid-back", name: "Lid back", parent: "back-body", hinge: [[0, yH], [Lp, yH]], polygon: rect(0, yB - Hp, Lp, lidH), foldDeg: 0, role: "lid", lift: 0.05 });
    const yT = yB - Hp;
    b.add({ id: "lid-top", name: "Lid top", parent: "lid-back", hinge: [[0, yT], [Lp, yT]], polygon: rect(0, yT - Wp, Lp, Wp), foldDeg: 90, role: "top" });
    const yF = yT - Wp;
    b.add({ id: "lid-front", name: "Lid front", parent: "lid-top", hinge: [[0, yF], [Lp, yF]], polygon: rect(0, yF - lidH, Lp, lidH), foldDeg: 90, role: "lid" });
    // Side walls are two layers: inner flaps on the front panels, outer flaps on the back panels, glued together.
    // Lid and body side flaps touch along the lid line; the engine cuts that shared edge (d.cuts).
    const sides: [string, string, number, number, number][] = [
      ["front-body", "Body side flap (inner)", 0, Hb, 0.3],
      ["back-body", "Body side flap (outer)", yB - Hb, Hb, 0],
      ["lid-back", "Lid side flap (outer)", yT, lidH, 0],
      ["lid-front", "Lid side flap (inner)", yF - lidH, lidH, 0.3],
    ];
    for (const [parent, name, y, h, lift] of sides) {
      for (const [side, x0, xh] of [["left", -Wp, 0], ["right", Lp, Lp]] as const) {
        b.add({ id: `${parent}-${side}`, name, parent, hinge: [[xh, y], [xh, y + h]], polygon: rect(x0, y, Wp, h), foldDeg: 90, role: "flap", lift });
      }
    }
    // Turn 90° about x: blank y (up the front) becomes height z, the inside (+z) faces -y.
    const UPRIGHT: [number, number, number] = [90, 0, 0];
    b.root("front-body", { target: [Lp / 2, Wp, Hb / 2], rotate: UPRIGHT });

    // Inner collar: a second blank beside the shell, glued q deep inside the front body and standing p above the cut.
    const Lc = Lp - 2 * t;
    const xo = Lp + 2 * Wp + 15 + Wc;
    const xm = xo + Lc / 2;
    const nw = Math.min(Lc * 0.3, 16) / 2;
    const nd = Math.min(p * 0.4, 5);
    const front: Vec2[] = [[xo, 0], [xo + Lc, 0], [xo + Lc, hc], [xm + nw, hc], [xm, hc - nd], [xm - nw, hc], [xo, hc]];
    b.add({ id: "collar-front", name: "Collar front", parent: null, hinge: null, polygon: front, foldDeg: 0, role: "wall" });
    const cw = Math.min(p * 0.5, Wc * 0.4); // wing top corners chamfered towards the back so the lid closes
    b.add({ id: "collar-left", name: "Collar wing", parent: "collar-front", hinge: [[xo, 0], [xo, hc]], polygon: [[xo, 0], [xo, hc], [xo - Wc + cw, hc], [xo - Wc, hc - cw], [xo - Wc, 0]], foldDeg: 90, role: "flap" });
    b.add({ id: "collar-right", name: "Collar wing", parent: "collar-front", hinge: [[xo + Lc, 0], [xo + Lc, hc]], polygon: [[xo + Lc, 0], [xo + Lc + Wc, 0], [xo + Lc + Wc, hc - cw], [xo + Lc + Wc - cw, hc], [xo + Lc, hc]], foldDeg: 90, role: "flap" });
    // Turned like the shell. In the shell's flat frame the collar sits at (t, Hb − q, t): one caliper in from the side
    // creases, its glued end q below the lid line, one caliper above the front. Its target keeps that offset after turning.
    const [cx, cy] = centroid(front);
    b.root("collar-front", { target: [t + cx - xo, Wp - t, cy + Hb - q], rotate: UPRIGHT });
  },
);

const tamperEvident = defineStructure(
  {
    // Straight tuck end (ECMA A20.20.03.03 base style). EU FMD 2016/161: GS1 DataMatrix + anti-tamper (EN ISO 21976);
    // Braille name, Dir 2001/83/EC art. 56a (note 06). Sealed tuck on a perforated hinge + tear tab: rule of thumb.
    id: "tamper-evident-carton",
    name: "Tamper-evident pharma carton",
    code: "DM-CTN-05",
    category: "tuck",
    blurb:
      "Straight tuck pharma carton whose ends are glue-sealed tucks on perforated hinges with a tear tab, so opening leaves visible evidence; carries the Braille name and the DataMatrix code under the EU FMD.",
    dims: { L: dim("Length", 25, 250, 60), W: dim("Width", 12, 150, 22), H: dim("Height", 40, 300, 110) },
    materials: PHARMA,
  },
  (input, b) => {
    const s = geo(input);
    lid(b, s, "bottom", "front", { root: true, sealed: true });
    walls(b, s, "front", "bottom");
    dust(b, s, "bottom");
    lid(b, s, "top", "front", { sealed: true });
    dust(b, s, "top");
    b.root("bottom");
  },
);

export const CARTONS_STRUCTURES: StructureDef[] = [crashLock, snapLock, hangTab, windowCarton, playingCard, flipTop, tamperEvident];
