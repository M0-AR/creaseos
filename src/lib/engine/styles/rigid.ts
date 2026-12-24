// Rigid set-up production files and small specialty packs (batch "rigid", codes DM-RGD-NN).
// Research notes: creaseos-packaging-research 01 (ECMA/FEFCO), 03 (construction geometry), 05 (luxury rigid).
import { clamp, defineStructure, r05, rect } from "../dieline";
import type { Blank } from "../dieline";
import type { BuildInput, CategoryId, DimSpec, Panel, StructureDef, StructureMeta, Vec2 } from "../types";

/** Turn-in of the wrap paper over the top edge of a rigid core, per side (onocustomboxes.com rigid-box-dieline-dimensions). */
export const TURN_IN = 15;
/** Lid inside = base outside + this, both ways (onocustomboxes.com, note 05). */
export const LID_CLEARANCE = 1.5;
/** Telescope lid depth as a share of the base depth: 60–100 % (note 05); the shallow end is used. */
export const LID_DEPTH = 0.6;
/** Sleeve inside = drawer outside + 0.8–1.6 mm (rule of thumb, note 03). */
export const SLEEVE_CLEARANCE = 1;
/** Magnet 15 × 10 mm (note 05: magnets 10–15 mm wide), pocket 0.5 mm larger (rule of thumb). */
export const MAGNET_POCKET: Vec2 = [15.5, 10.5];
/** Board left round a magnet pocket (rule of thumb). */
export const POCKET_MARGIN = 3;
/** Euro hang slot 32 × 10 mm with at least 12 mm board above it (boxdielines, note 05). */
export const EURO_SLOT: Vec2 = [32, 10];
export const EURO_SLOT_TOP = 12;
/** Windows and cut-outs stay 15 mm from folds and cuts (Pack.ly, note 03). */
export const WINDOW_MARGIN = 15;
/** CD/DVD disc diameter, 120 mm (ECMA-130). */
export const DISC = 120;

const GAP = 12; // mm between separate pieces on the sheet
const RIGID = ["rigid-2000", "rigid-1500", "rigid-1200"];
const ceil05 = (v: number) => Math.ceil(v * 2 - 1e-9) / 2;
const d = (label: string, min: number, max: number, def: number): DimSpec => ({ label, min, max, default: def });

function S(
  meta: Omit<StructureMeta, "dims" | "category"> & { category: CategoryId; dims: [DimSpec, DimSpec, DimSpec] },
  build: (input: BuildInput, b: Blank) => void,
): StructureDef {
  const [L, W, H] = meta.dims;
  return defineStructure({ ...meta, dims: { L, W, H } }, build);
}

/** x offsets for pieces laid side by side, left to right. */
function row(widths: number[], gap = GAP): number[] {
  const xs: number[] = [];
  let x = 0;
  for (const w of widths) {
    xs.push(x);
    x += w + gap;
  }
  return xs;
}

type Side = "front" | "back" | "left" | "right";

/**
 * Greyboard core: a corner-cut cross (bottom or top + four walls) with V-groove (partial-cut) wall folds.
 * Bounding box starts at (x, y); returns the id of the centre panel. Dimensions are the outside of the core.
 */
function core(
  b: Blank,
  id: string,
  label: string,
  top: boolean,
  x: number,
  y: number,
  [Lo, Wo, D]: [number, number, number],
  holes: Partial<Record<Side, Vec2[][]>> = {},
): string {
  const bx = x + D;
  const by = y + D;
  const centre = `${id}-${top ? "top" : "bottom"}`;
  b.add({ id: centre, name: `${label} ${top ? "top" : "bottom"}`, parent: null, hinge: null, polygon: rect(bx, by, Lo, Wo), foldDeg: 0, role: top ? "lid" : "bottom" });
  const walls: [Side, [Vec2, Vec2], Vec2[]][] = [
    ["front", [[bx, by], [bx + Lo, by]], rect(bx, y, Lo, D)],
    ["back", [[bx, by + Wo], [bx + Lo, by + Wo]], rect(bx, by + Wo, Lo, D)],
    ["left", [[bx, by], [bx, by + Wo]], rect(x, by, D, Wo)],
    ["right", [[bx + Lo, by], [bx + Lo, by + Wo]], rect(bx + Lo, by, D, Wo)],
  ];
  for (const [side, hinge, polygon] of walls) {
    const h = holes[side];
    b.add({
      id: `${id}-${side}`,
      name: `${label} ${side} wall`,
      parent: centre,
      hinge,
      hingeKind: "partial-cut",
      polygon,
      foldDeg: 90,
      role: "wall",
      ...(h ? { holes: h } : {}),
    });
  }
  return centre;
}

/**
 * Flat wrap paper for a core of outside Lo × Wo × D: wrap = Lo + 2D + 2·turn-in by Wo + 2D + 2·turn-in (note 05),
 * front/back strips carry corner tabs that wrap round onto the side walls, and the turn-in ends are chamfered 45°
 * by 2 × board so they clear the mitred corner (tab and chamfer sizes: rule of thumb). One panel, no creases.
 */
function wrap(b: Blank, id: string, name: string, x: number, y: number, [Lo, Wo, D]: [number, number, number], t: number): void {
  const T = TURN_IN;
  const a = Math.min(T, 0.8 * D); // corner tab width
  const c = Math.min(2, D / 4); // tab taper
  const ch = Math.min(2 * t, T / 3); // turn-in end chamfer
  const ox = x + D + T;
  const oy = y + D + T;
  const P: Vec2[] = [
    [ch, -D - T], [Lo - ch, -D - T], [Lo, -D - T + ch], [Lo, -D],
    [Lo + a, -D + c], [Lo + a, -c], [Lo, 0],
    [Lo + D, 0], [Lo + D + T, ch], [Lo + D + T, Wo - ch], [Lo + D, Wo],
    [Lo, Wo], [Lo + a, Wo + c], [Lo + a, Wo + D - c], [Lo, Wo + D],
    [Lo, Wo + D + T - ch], [Lo - ch, Wo + D + T], [ch, Wo + D + T], [0, Wo + D + T - ch], [0, Wo + D],
    [-a, Wo + D - c], [-a, Wo + c], [0, Wo],
    [-D, Wo], [-D - T, Wo - ch], [-D - T, ch], [-D, 0],
    [0, 0], [-a, -c], [-a, -D + c], [0, -D], [0, -D - T + ch],
  ];
  b.add({ id, name, parent: null, hinge: null, polygon: P.map(([px, py]) => [ox + px, oy + py] as Vec2), foldDeg: 0, role: "flap" });
  b.root(id);
}

const wrapSize = ([Lo, Wo, D]: [number, number, number]) => [Lo + 2 * D + 2 * TURN_IN, Wo + 2 * D + 2 * TURN_IN];

// 1. Rigid lid-and-base set-up box, production files. Core outside L/W = inside + 2·board, outside D = inside + board;
// lid inside = base outside + 1.5 mm; wraps with 15 mm turn-in (onocustomboxes.com rigid-box-dieline-dimensions, note 05).
// V-groove wall folds (ISO 19593-1 PartialCutting, note 07). Lid depth 60 % of the base (note 05 range 60–100 %).
const rigidSetupBox = S(
  {
    id: "rigid-setup-box",
    name: "Rigid set-up box (core + wrap files)",
    code: "DM-RGD-01",
    category: "rigid",
    blurb:
      "Production files for a rigid lid-and-base gift box: V-grooved greyboard cores for base and lid plus the two wrap papers with 15 mm turn-ins.",
    dims: [d("Length", 40, 500, 200), d("Width", 40, 400, 150), d("Depth", 20, 200, 60)],
    materials: RIGID,
  },
  ({ L, W, H, board }, b) => {
    const t = board.caliper;
    const base: [number, number, number] = [L + 2 * t, W + 2 * t, H + t];
    const lid: [number, number, number] = [base[0] + LID_CLEARANCE + 2 * t, base[1] + LID_CLEARANCE + 2 * t, r05(LID_DEPTH * base[2]) + t];
    const xs = row([base[0] + 2 * base[2], lid[0] + 2 * lid[2], wrapSize(base)[0], wrapSize(lid)[0]]);
    b.root(core(b, "base", "Base core", false, xs[0], 0, base));
    const lidTop = core(b, "lid", "Lid core", true, xs[1], 0, lid);
    // the lid flips over and its top rests one board above the base rim
    b.root(lidTop, { target: [xs[0] + base[2] + base[0] / 2, base[2] + base[1] / 2, base[2] + t], flip: true });
    wrap(b, "base-wrap", "Base wrap", xs[2], 0, base, t);
    wrap(b, "lid-wrap", "Lid wrap", xs[3], 0, lid, t);
  },
);

// 2. Book-style rigid box with magnets: tray core + case boards (back, spine, front) + case wrap. Core rules and
// turn-in from note 05 (onocustomboxes.com); magnets 10–15 mm wide in pockets on the core (xwprint, note 05).
// Rule of thumb (note 05 lists book hinge gap as unverified): board squares 2 mm, hinge gap 2·board + 1 mm,
// spine = tray depth + 2·board, case corners cut at 45° leaving 1.5·board beyond the board corner.
// Unlike magnetic-book-box (one folded carton blank) this is the greyboard + wrap production set.
export const BOOK_SQUARE = 2;
export const bookHingeGap = (t: number) => r05(2 * t + 1);
const rigidBookWrap = S(
  {
    id: "rigid-book-wrap",
    name: "Rigid magnetic book box (boards + wrap)",
    code: "DM-RGD-02",
    category: "rigid",
    blurb:
      "Production set for a book-style rigid box: V-grooved tray core, back, spine and front cover boards with hinge gaps, the case wrap and magnet pockets.",
    dims: [d("Length", 60, 400, 200), d("Width", 60, 450, 260), d("Depth", 20, 150, 50)],
    materials: RIGID,
  },
  ({ L, W, H, board }, b) => {
    const t = board.caliper;
    const tray: [number, number, number] = [L + 2 * t, W + 2 * t, H + t];
    const [Lo, Wo, Do] = tray;
    const g = bookHingeGap(t);
    const cw = Lo + BOOK_SQUARE;
    const chh = Wo + 2 * BOOK_SQUARE;
    const sw = Do + 2 * t;
    const span = 2 * cw + sw + 2 * g;
    const caseW = span + 2 * TURN_IN;
    const caseH = chh + 2 * TURN_IN;
    const [pw, ph] = MAGNET_POCKET;
    const xs = row([Lo + 2 * Do, wrapSize(tray)[0], caseW, span]);

    // the front cover closes over the tray's left wall (the spine sits at the tray's right): matching pockets there
    const wallPocket = rect(xs[0] + POCKET_MARGIN, Do + Wo / 2 - pw / 2, ph, pw);
    b.root(core(b, "tray", "Tray core", false, xs[0], 0, tray, { left: [wallPocket] }));
    wrap(b, "tray-wrap", "Tray wrap", xs[1], 0, tray, t);

    const s = 2 * TURN_IN - 1.5 * t * Math.SQRT2;
    const x = xs[2];
    b.add({
      id: "case-wrap",
      name: "Case wrap",
      parent: null,
      hinge: null,
      polygon: [
        [x + s, 0], [x + caseW - s, 0], [x + caseW, s], [x + caseW, caseH - s],
        [x + caseW - s, caseH], [x + s, caseH], [x, caseH - s], [x, s],
      ],
      foldDeg: 0,
      role: "flap",
    });
    b.root("case-wrap");

    // boards laid out exactly as they sit on the wrap: back | gap | spine | gap | front
    const bx = xs[3];
    const fx = bx + cw + g + sw + g;
    const boards: [string, string, number, number, Panel["role"], Vec2[][]?][] = [
      ["back-board", "Back cover board", bx, cw, "bottom"],
      ["spine-board", "Spine board", bx + cw + g, sw, "wall"],
      ["front-board", "Front cover board", fx, cw, "lid", [rect(fx + cw - POCKET_MARGIN - ph, chh / 2 - pw / 2, ph, pw)]],
    ];
    for (const [id, name, x0, w, role, holes] of boards) {
      b.add({ id, name, parent: null, hinge: null, polygon: rect(x0, 0, w, chh), foldDeg: 0, role, ...(holes ? { holes } : {}) });
      b.root(id);
    }
  },
);

// 3. Matchbox drawer with ribbon pull: sleeve + drawer, FEFCO 05 slide family (0501–0503, note 01; the exact
// number could not be matched from the catalogue text, so a DM code is used). Sleeve inside = drawer outside + 1 mm
// (note 03 rule of thumb 0.8–1.6), panels inside + board (note 03). Glue flap 13–19 mm, min 5 (Packmage, note 03).
// Ribbon 10 mm, slot = ribbon + 2 mm by 3 mm, centred in the pull end (rule of thumb).
export const RIBBON = 10;
const matchboxRibbon = S(
  {
    id: "matchbox-ribbon",
    name: "Matchbox drawer with ribbon pull",
    code: "DM-RGD-03",
    category: "tray",
    blurb:
      "Two-piece matchbox: a glued sleeve and a slide-out drawer with corner flaps and a ribbon slot in its pull end, used for jewellery and gift sets.",
    dims: [d("Length", 30, 300, 110), d("Width", 20, 200, 60), d("Height", 10, 100, 20)],
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350", "c1s-350"],
  },
  ({ L, W, H, board }, b) => {
    const t = board.caliper;
    // drawer panels on the board's mid-plane
    const Ld = r05(L + t);
    const Wd = r05(W + t);
    const Hd = r05(H + t / 2);
    // sleeve: inside = drawer outside + clearance, panel = inside + board
    const Ls = L + 2 * t;
    const Ws = ceil05(W + 2 * t + SLEEVE_CLEARANCE + t);
    const Hs = ceil05(H + t + SLEEVE_CLEARANCE + t);
    const gl = clamp(r05(Ws * 0.3), 6, 15);
    const sleeve: [string, string, number, Panel["role"]][] = [
      ["sleeve-bottom", "Sleeve bottom", Ws, "bottom"],
      ["sleeve-left", "Sleeve wall (left)", Hs, "wall"],
      ["sleeve-top", "Sleeve top", Ws, "top"],
      ["sleeve-right", "Sleeve wall (right)", Hs, "wall"],
      ["sleeve-glue", "Sleeve glue flap", gl, "glue"],
    ];
    let y = 0;
    sleeve.forEach(([id, name, h, role], i) => {
      b.add({
        id, name, role,
        parent: i === 0 ? null : sleeve[i - 1][0],
        hinge: i === 0 ? null : [[0, y], [Ls, y]],
        polygon: rect(0, y, Ls, h),
        foldDeg: i === 0 ? 0 : 90,
        lift: role === "glue" ? 0.25 : 0,
      });
      y += h;
    });
    b.root("sleeve-bottom");

    const X0 = Ls + GAP + Hd;
    const Y0 = Hd;
    const f = Math.min(Hd - 0.5, Ld / 2 - 1); // corner flap reach along the side wall
    const ch = Math.min(2, f / 4);
    const slot: Vec2 = [3, RIBBON + 2];
    b.add({ id: "drawer-bottom", name: "Drawer bottom", parent: null, hinge: null, polygon: rect(X0, Y0, Ld, Wd), foldDeg: 0, role: "bottom" });
    b.add({ id: "drawer-front", name: "Drawer front wall", parent: "drawer-bottom", hinge: [[X0, Y0], [X0 + Ld, Y0]], polygon: rect(X0, Y0 - Hd, Ld, Hd), foldDeg: 90, role: "wall" });
    b.add({ id: "drawer-back", name: "Drawer back wall", parent: "drawer-bottom", hinge: [[X0, Y0 + Wd], [X0 + Ld, Y0 + Wd]], polygon: rect(X0, Y0 + Wd, Ld, Hd), foldDeg: 90, role: "wall" });
    b.add({ id: "drawer-end", name: "Drawer back end", parent: "drawer-bottom", hinge: [[X0, Y0], [X0, Y0 + Wd]], polygon: rect(X0 - Hd, Y0, Hd, Wd), foldDeg: 90, role: "wall" });
    b.add({
      id: "drawer-pull",
      name: "Drawer pull end",
      parent: "drawer-bottom",
      hinge: [[X0 + Ld, Y0], [X0 + Ld, Y0 + Wd]],
      polygon: rect(X0 + Ld, Y0, Hd, Wd),
      foldDeg: 90,
      role: "wall",
      holes: [rect(X0 + Ld + Hd / 2 - slot[0] / 2, Y0 + Wd / 2 - slot[1] / 2, slot[0], slot[1])],
    });
    // corner flaps on both end walls fold in against the side walls
    for (const [end, xa, xb] of [["drawer-end", X0 - Hd, X0], ["drawer-pull", X0 + Ld + Hd, X0 + Ld]] as const) {
      for (const [side, yh, s] of [["front", Y0, -1], ["back", Y0 + Wd, 1]] as const) {
        b.add({
          id: `${end}-${side}-flap`,
          name: `${end === "drawer-end" ? "Back end" : "Pull end"} ${side} corner flap`,
          parent: end,
          hinge: [[xa, yh], [xb, yh]],
          polygon: [[xa, yh], [xb, yh], [xb, yh + s * (f - ch)], [xb - Math.sign(xb - xa) * ch, yh + s * f], [xa, yh + s * f]],
          foldDeg: 90,
          role: "flap",
          lift: 0.1,
        });
      }
    }
    // drawer shown a third pulled out of the sleeve
    b.root("drawer-bottom", { target: [Ls / 2 + Ld / 3, Ws / 2, t] });
  },
);

// 4. CD wallet (digipak-style board wallet): front cover | spine | back cover | disc pocket. Panel 125 × 125 mm by
// default (digipak ~139.5 × 125.5, spine 3–11 mm: duplication.com, note 05). The pocket folds onto the back cover,
// is glued along 1.5 mm top and bottom edges (disc + 1 mm fits a 124 mm panel) and opens towards the spine
// with a 30 mm thumb notch (glue width and notch: rule of thumb; 120 mm disc: ECMA-130).
export const POCKET_GLUE = 1.5;
export const THUMB_NOTCH_R = 15;
const cdWallet = S(
  {
    id: "cd-wallet",
    name: "CD wallet",
    code: "DM-RGD-04",
    category: "folder",
    blurb:
      "Two-panel board wallet for a CD or DVD with a spine and a glued disc pocket with a die-cut thumb notch, used for music releases and data discs.",
    dims: [d("Panel width", 124, 200, 125), d("Panel height", 124, 200, 125), d("Spine width", 3, 11, 5)],
    materials: ["fbb-400", "sbs-350", "sbs-400", "kraft-350", "c1s-350"],
  },
  ({ L, W, H }, b) => {
    const pw = L - 1; // pocket clears the spine crease
    const xb = L + H; // back cover start
    const xe = xb + L + pw; // pocket free edge
    const r = THUMB_NOTCH_R;
    const notch: Vec2[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 12;
      notch.push([xe - r * Math.cos(a), W / 2 + r * Math.sin(a)]);
    }
    b.add({ id: "back-cover", name: "Back cover", parent: null, hinge: null, polygon: rect(xb, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "spine", name: "Spine", parent: "back-cover", hinge: [[xb, 0], [xb, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "front-cover", name: "Front cover", parent: "spine", hinge: [[L, 0], [L, W]], polygon: rect(0, 0, L, W), foldDeg: 90, role: "lid", lift: 0.2 });
    b.add({
      id: "disc-pocket",
      name: "Disc pocket",
      parent: "back-cover",
      hinge: [[xb + L, 0], [xb + L, W]],
      polygon: [[xb + L, 0], [xe, 0], ...notch, [xe, W], [xb + L, W]],
      foldDeg: 180,
      role: "flap",
      lift: -0.1,
    });
    b.root("back-cover");
  },
);

// 5. Blister card, ECMA F80 family (note 01): flat card, rounded corners r 4 (rule of thumb), euro slot 32 × 10 mm
// "sombrero" with 12 mm board above (boxdielines, note 05), bubble cut-out kept 15 mm from the card edges and the
// slot (Pack.ly window rule, note 03). Opening height is clamped so 15 mm stays below it.
export const blisterOpening = (L: number, W: number, H: number) => {
  const top = W - EURO_SLOT_TOP - EURO_SLOT[1] - WINDOW_MARGIN;
  const h = clamp(H, 5, top - WINDOW_MARGIN);
  return { x: WINDOW_MARGIN, y: top - h, w: L - 2 * WINDOW_MARGIN, h };
};

function roundedRect(w: number, h: number, r: number, seg = 4): Vec2[] {
  const pts: Vec2[] = [];
  const corners: [number, number, number][] = [[w - r, r, -90], [w - r, h - r, 0], [r, h - r, 90], [r, r, 180]];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = ((a0 + (90 * i) / seg) * Math.PI) / 180;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return pts;
}

/** Euro slot "sombrero": a 32 × 4 mm brim with rounded ends and a 12 mm crown rising to 10 mm. Top centre at (cx, top). */
function euroSlot(cx: number, top: number): Vec2[] {
  const [sw, sh] = EURO_SLOT;
  const brim = 4;
  const rc = sh - brim; // crown radius
  const y0 = top - sh;
  const arc = (x: number, y: number, r: number, a0: number, a1: number, n: number): Vec2[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
      return [cx + x + r * Math.cos(a), y0 + y + r * Math.sin(a)] as Vec2;
    });
  const e = sw / 2 - brim / 2;
  return [...arc(e, brim / 2, brim / 2, -90, 90, 4), ...arc(0, brim, rc, 0, 180, 8), ...arc(-e, brim / 2, brim / 2, 90, 270, 4)];
}

const blisterCard = S(
  {
    id: "blister-card",
    name: "Blister card",
    code: "ECMA F80",
    category: "card",
    blurb:
      "Flat heat-seal blister card with a die-cut opening for the plastic bubble and a euro hang slot, used for pegged retail items such as batteries and tools.",
    dims: [d("Card width", 50, 250, 100), d("Card height", 80, 350, 160), d("Opening height", 10, 250, 70)],
    materials: ["sbs-350", "c1s-350", "fbb-400", "sbs-400"],
  },
  ({ L, W, H }, b) => {
    const o = blisterOpening(L, W, H);
    b.add({
      id: "card",
      name: "Blister card",
      parent: null,
      hinge: null,
      polygon: roundedRect(L, W, 4),
      foldDeg: 0,
      role: "flap",
      holes: [euroSlot(L / 2, W - EURO_SLOT_TOP), rect(o.x, o.y, o.w, o.h)],
    });
    b.root("card");
  },
);

export const RIGID_STRUCTURES: StructureDef[] = [rigidSetupBox, rigidBookWrap, matchboxRibbon, cdWallet, blisterCard];
