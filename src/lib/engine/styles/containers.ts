// Labels and wraps for cans, bottles, jars, tubes, pouches, pillow packs, perfume and dropper bottles, square and hex
// jars, food tins, vials, squeeze bottles and jugs (category "container", codes DM-CON-NN).
// None of these folds up from the blank: each sets `b.container` (src/lib/engine/container.ts) with the body the label
// goes on and how every piece wraps onto it, and the 3D views build the body and roll the label around it.
//
// Shared rules:
// - A wrap-around label is the girth plus a glue overlap: π × diameter + overlap. Overlaps are rule of thumb: paper and
//   film wrap labels 6–10 mm, shrink-sleeve solvent seams 5–8 mm, laminate tube side seams about 2 mm.
// - The blank is laid out as printed and seen from the print side, the right way up: on bottles, cans, jars and
//   lip balms the bottom of the label is the bottom of the blank; tubes stand on their caps, so the crimp is at the top.
// - The body stands behind the flat blank (15 mm past its top edge) while the label is flat, so both show in 3D.
import { clamp, defineStructure, r05, rect } from "../dieline";
import type { Blank } from "../dieline";
import { facetGirth, sectionAt, sectionPoint, type ContainerSpec, type Facets, type LabelWrap } from "../container";
import type { SizePreset } from "../presets";
import type { BuildInput, DimSpec, StructureDef, StructureMeta, Vec2 } from "../types";

const dim = (label: string, min: number, max: number, def: number): DimSpec => ({ label, min, max, default: def });
const con = (meta: Omit<StructureMeta, "category">, build: (input: BuildInput, b: Blank) => void): StructureDef =>
  defineStructure({ ...meta, category: "container" }, build);
const LABEL_STOCK = ["sbs-250", "c2s-300", "metallized-350", "c1s-350"];
const FILM_STOCK = ["metallized-350", "sbs-250", "c2s-300"];
const GAP = 15; // between the flat blank and the body standing behind it, and between separate pieces

/** Points on a circular arc from angle a0 to a1 (radians), both ends included. */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, seg: number): Vec2[] {
  return Array.from({ length: seg + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / seg;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Vec2;
  });
}

/** Rectangle with rounded corners, as a polygon. */
function roundRect(x: number, y: number, w: number, h: number, rad: number): Vec2[] {
  const r = Math.min(rad, w / 2 - 0.5, h / 2 - 0.5);
  return [
    ...arc(x + w - r, y + r, r, -Math.PI / 2, 0, 4),
    ...arc(x + w - r, y + h - r, r, 0, Math.PI / 2, 4),
    ...arc(x + r, y + h - r, r, Math.PI / 2, Math.PI, 4),
    ...arc(x + r, y + r, r, Math.PI, 1.5 * Math.PI, 4),
  ];
}

const maxY = (b: Blank) => Math.max(...b.panels.flatMap((p) => p.polygon.map((v) => v[1])));

/**
 * A wrap-around label at the origin: the print area, one girth wide, and the glue overlap on its right. The print
 * area's centre lands on the front of the body.
 */
type Band = Extract<LabelWrap, { mode: "band" }>;

function wrapLabel(b: Blank, girth: number, height: number, overlap: number, z0: number, name = "Wrap label"): Band {
  b.add({ id: "label", name, parent: null, hinge: null, polygon: rect(0, 0, girth, height), foldDeg: 0, role: "wall" });
  b.add({
    id: "overlap",
    name: "Glue overlap",
    parent: "label",
    hinge: [
      [girth, 0],
      [girth, height],
    ],
    polygon: rect(girth, 0, overlap, height),
    foldDeg: 0,
    role: "glue",
  });
  b.root("label");
  return { mode: "band", panels: ["label", "overlap"], frontX: girth / 2, baseY: 0, z0, girth };
}

/** Body standing behind the blank: centred on x, `half` = its largest radius or half depth. */
const behind = (b: Blank, x: number, half: number): Vec2 => [x, maxY(b) + GAP + half];

/** Shoulder from (r0, z0) curving in to (r1, z1), as an S-curve of n steps (end points included). */
function shoulder(r0: number, z0: number, r1: number, z1: number, n = 8): Vec2[] {
  return Array.from({ length: n + 1 }, (_, k) => {
    const f = k / n;
    return [r1 + ((r0 - r1) * (1 + Math.cos(Math.PI * f))) / 2, z0 + (z1 - z0) * f] as Vec2;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-01 Drink can sleeve. Can sizes: https://en.wikipedia.org/wiki/Drink_can (standard 330 ml 66 mm × 115 mm,
// 12 US fl oz 66 × 122 mm, 500 ml 66 × 168 mm, sleek 330 ml 58 × 146 mm, slim 250 ml 53 × 134 mm). The 202 end that
// closes standard cans is 52.6 mm across (2 2/16 in), so the neck tapers in to a 26.3 mm radius. A full-height shrink
// sleeve is printed flat at π × body diameter plus the solvent seam (6 mm, rule of thumb) and shrinks into the neck.
// ---------------------------------------------------------------------------------------------------------------
const CAN_END_R = 26.3;
const SLEEVE_SEAM = 6;

function canSleeve({ L, W, H }: BuildInput, b: Blank): void {
  const R = L / 2;
  const rn = clamp(CAN_END_R, 0.6 * R, R - 2.5);
  const neck = Math.min((R - rn) * 2.2, 0.2 * H);
  const chime = clamp(0.12 * L, 4, 9); // the rounded foot the can stands on
  const zNeck = H - 2 - neck;
  const bottom = r05(chime);
  const height = clamp(W, 10, H - bottom - 1);
  const wrap = wrapLabel(b, Math.PI * L, height, SLEEVE_SEAM, bottom, "Shrink sleeve");
  const profile: Vec2[] = [
    [0, 0],
    [0.76 * R, 0],
    [R - 0.6, chime * 0.6],
    [R, chime],
    ...shoulder(R, zNeck, rn, H - 2, 6),
    [rn + 0.9, H - 0.6],
    [rn + 0.9, H],
    [0, H],
  ];
  b.container = {
    kind: "can",
    profile,
    label: { bottom, top: bottom + height },
    material: "aluminium",
    tint: "#cdd1d8",
    at: behind(b, wrap.frontX, R),
    wraps: [wrap],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-02 Bottle wrap-around label (glass beer and soda). Bottle sizes: https://en.wikipedia.org/wiki/Beer_bottle
// (long neck 355 ml about 63 × 241 mm, Euro NRW 0.5 L about 71 × 252 mm). The crown finish is 26 mm across
// (CETIE crown 26 mm), so the neck is a 13 mm radius. The label stays on the straight part of the body.
// Overlap 8 mm (roll-fed wrap labels, rule of thumb).
// ---------------------------------------------------------------------------------------------------------------
const BOTTLE_OVERLAP = 8;

function bottleLabel({ L, W, H }: BuildInput, b: Blank): void {
  const R = L / 2;
  const rn = clamp(13, 0.3 * R, 0.6 * R);
  const zBody = 0.5 * H;
  const zNeck = 0.72 * H;
  const zBead = H - 9;
  const straight = zBody - 4;
  const height = Math.max(10, Math.min(W, straight - 6));
  const bottom = r05(4 + Math.max(3, (straight - height) * 0.45));
  const wrap = wrapLabel(b, Math.PI * L, height, BOTTLE_OVERLAP, bottom);
  b.container = {
    kind: "bottle",
    profile: [
      [0, 0],
      [R - 4, 0],
      [R, 4],
      ...shoulder(R, zBody, rn, zNeck),
      [rn, zBead],
      [rn + 1.6, zBead + 1.2],
      [rn + 1.6, H - 6.5],
      [0, H - 6.5],
    ],
    label: { bottom, top: bottom + height },
    material: "glass",
    tint: "#8a5518",
    contents: { inset: 3, top: zNeck + (zBead - zNeck) * 0.3, tint: "#c7861c" },
    closure: { radius: rn + 1.9, bottom: H - 7, top: H, material: "foil", tint: "#c9a23a" },
    at: behind(b, Math.PI * L / 2, R),
    wraps: [wrap],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-03 Wine bottle front label and neck label. 750 ml bottles: https://en.wikipedia.org/wiki/Wine_bottle
// (Bordeaux about 76 × 300 mm, Burgundy about 80 × 296 mm); the cork finish neck is about 29.5 mm across. The body
// here has a straight conical shoulder (Burgundy style) so the crescent neck label is an exact cone development:
// half-angle α from the shoulder slope, slant radii ρ = (z_apex − z) / cos α, sector angle = wrap angle × sin α.
// Front label about 38 % of the girth wide with 3 mm corners (rule of thumb); neck label wraps 70 % of the way round.
// ---------------------------------------------------------------------------------------------------------------
const WINE_NECK_R = 14.8;
const NECK_WRAP = 0.7;

function wineLabels({ L, W, H }: BuildInput, b: Blank): void {
  const R = L / 2;
  const zb = 0.52 * H;
  const [r1, z1] = [R - 2.5, zb + 6];
  const [r2, z2] = [WINE_NECK_R + 1.5, 0.78 * H];
  const tanA = (r1 - r2) / (z2 - z1);
  const alpha = Math.atan(tanA);
  const zApex = z1 + r1 / tanA;

  // front label
  const fw = r05(0.38 * Math.PI * L);
  const fh = Math.max(20, Math.min(W, zb - 25));
  const bottom = r05(Math.max(20, (zb - fh) * 0.45));
  b.add({ id: "front", name: "Front label", parent: null, hinge: null, polygon: roundRect(0, 0, fw, fh, 3), foldDeg: 0, role: "wall" });
  b.root("front");

  // neck label: a crescent on the upper part of the shoulder cone, the sector hanging below its apex
  const slant = Math.hypot(r1 - r2, z2 - z1);
  const zHi = z2 - 3;
  const zLo = Math.max(z1 + 2, zHi - clamp(slant * 0.35, 12, 40) * Math.cos(alpha));
  const rhoHi = (zApex - zHi) / Math.cos(alpha);
  const rhoLo = (zApex - zLo) / Math.cos(alpha);
  const span = NECK_WRAP * 2 * Math.PI * Math.sin(alpha);
  const mid = -Math.PI / 2;
  const apex: Vec2 = [fw + GAP + rhoLo * Math.sin(span / 2), rhoLo];
  const seg = Math.max(16, Math.ceil(span / (2 * Math.PI / 180)));
  const neck = [
    ...arc(apex[0], apex[1], rhoLo, mid - span / 2, mid + span / 2, seg),
    ...arc(apex[0], apex[1], rhoHi, mid + span / 2, mid - span / 2, seg),
  ];
  b.add({ id: "neck", name: "Neck label", parent: null, hinge: null, polygon: neck, foldDeg: 0, role: "wall" });
  b.root("neck");

  b.container = {
    kind: "bottle",
    profile: [
      [0, 0],
      [R - 4, 0],
      [R, 4],
      [R, zb],
      [R - 0.8, zb + 3],
      [r1, z1],
      [r2, z2],
      [WINE_NECK_R, z2 + 8],
      [WINE_NECK_R, H - 3],
      [WINE_NECK_R + 1.3, H - 2.5],
      [WINE_NECK_R + 1.3, H],
      [0, H],
    ],
    label: { bottom, top: bottom + fh },
    material: "glass",
    tint: "#203b27",
    contents: { inset: 3, top: zb + 20, tint: "#4a0c1d" },
    closure: { radius: WINE_NECK_R + 1.8, bottom: H - Math.min(45, 0.15 * H), top: H + 0.5, material: "foil", tint: "#6e1631" },
    at: behind(b, fw / 2, R),
    wraps: [
      { mode: "band", panels: ["front"], frontX: fw / 2, baseY: 0, z0: bottom, girth: Math.PI * L },
      { mode: "cone", panels: ["neck"], apex, midDeg: -90, zApex, halfAngleDeg: (alpha * 180) / Math.PI, opensUp: false },
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-04 Jar wrap label with a lid label. Twist-off (lug) lids come in set sizes, 38–100 mm (CETIE TO finishes;
// e.g. a 370 ml jam jar about 72 × 95 mm takes a 63 mm lid): the jar takes the largest lid at least 7 mm narrower
// than its body. The lid label is the lid less a 3 mm rim on each side (rule of thumb). Overlap 8 mm.
// ---------------------------------------------------------------------------------------------------------------
const TO_LIDS = [38, 43, 48, 53, 58, 63, 66, 70, 77, 82, 89, 100];

function jarLabels({ L, W, H }: BuildInput, b: Blank): void {
  const R = L / 2;
  const lid = [...TO_LIDS].reverse().find((d) => d <= L - 7) ?? r05(0.82 * L);
  const lidH = clamp(0.16 * lid, 6, Math.min(14, 0.2 * H));
  const rn = lid / 2 - 1;
  const zf = H - lidH - 1.5;
  const zs = zf - Math.min((R - rn) * 1.1 + 2, 0.25 * H);
  const height = Math.max(6, Math.min(W, zs - 8));
  const bottom = r05(4 + Math.max(2, (zs - 4 - height) * 0.5));
  const girth = Math.PI * L;
  const wrap = wrapLabel(b, girth, height, BOTTLE_OVERLAP, bottom);
  const rl = lid / 2 - 3;
  const c: Vec2 = [girth + BOTTLE_OVERLAP + GAP + rl, rl];
  const disc = Array.from({ length: 64 }, (_, i) => [c[0] + rl * Math.cos((i * Math.PI) / 32), c[1] + rl * Math.sin((i * Math.PI) / 32)] as Vec2);
  b.add({ id: "lid", name: "Lid label", parent: null, hinge: null, polygon: disc, foldDeg: 0, role: "lid" });
  b.root("lid");
  b.container = {
    kind: "jar",
    profile: [[0, 0], [R - 4, 0], [R, 4], ...shoulder(R, zs, rn, zf, 6), [rn, H - lidH + 1], [0, H - lidH + 1]],
    label: { bottom, top: bottom + height },
    material: "glass",
    tint: "#e1ece8",
    contents: { inset: 3, top: zs, tint: "#8d1b35" },
    closure: { radius: lid / 2 + 0.6, bottom: H - lidH, top: H, material: "aluminium", tint: "#d6b66c" },
    at: behind(b, girth / 2, R),
    wraps: [wrap, { mode: "disc", panels: ["lid"], center: c, z: H + 0.15 }],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-05 Squeeze tube (laminate tube print web). The web is π × diameter wide plus a 2 mm side seam (rule of
// thumb for overlap-welded laminate tubes) and runs from the shoulder to the end of the crimp seal; the tube stands
// on its cap, so the crimp is at the top of the blank. Cosmetic tubes: 100 ml about 35 mm × 150 mm, 50 ml about
// 30 × 120 mm (tube maker size charts, rule of thumb). The body is round at the shoulder and squeezes flat to the crimp.
// ---------------------------------------------------------------------------------------------------------------
const TUBE_SEAM = 2;

function squeezeTube({ L, W, H }: BuildInput, b: Blank): void {
  const R = L / 2;
  const girth = Math.PI * L;
  const crimp = clamp(W, 3, 0.25 * H);
  const body = H - crimp;
  b.add({ id: "body", name: "Tube body", parent: null, hinge: null, polygon: rect(0, 0, girth, body), foldDeg: 0, role: "wall" });
  b.add({
    id: "seam",
    name: "Side seam",
    parent: "body",
    hinge: [
      [girth, 0],
      [girth, body],
    ],
    polygon: rect(girth, 0, TUBE_SEAM, body),
    foldDeg: 0,
    role: "glue",
  });
  b.add({
    id: "crimp",
    name: "Crimp seal",
    parent: "body",
    hinge: [
      [0, body],
      [girth, body],
    ],
    polygon: rect(0, body, girth + TUBE_SEAM, crimp),
    foldDeg: 0,
    role: "glue",
    joins: { seam: "none" },
  });
  b.root("body");
  const capH = clamp(0.5 * L, 10, 28);
  const shH = clamp(0.25 * L, 4, 12);
  const rNeck = 0.32 * R;
  const zt = capH + shH;
  const shoulderPts = Array.from({ length: 7 }, (_, k) => {
    const a = (k / 6) * (Math.PI / 2);
    return [rNeck + (R - rNeck) * Math.sin(a), zt - shH * Math.cos(a)] as Vec2;
  });
  b.container = {
    kind: "tube",
    profile: [...shoulderPts, [R, zt + H], [0, zt + H]],
    depth: [
      [R, zt],
      [0.96 * R, zt + 0.2 * body],
      [0.78 * R, zt + 0.55 * body],
      [0.36 * R, zt + 0.88 * body],
      [0.5, zt + body],
      [0.5, zt + H],
    ],
    label: { bottom: zt, top: zt + H },
    material: "plastic",
    tint: "#f5f4f0",
    closure: { radius: clamp(0.47 * L, 7, 30), bottom: 0, top: capH, material: "plastic", tint: "#f2f1ec" },
    at: behind(b, girth / 2, R),
    wraps: [{ mode: "band", panels: ["body", "seam", "crimp"], frontX: girth / 2, baseY: 0, z0: zt, girth }],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-06 Stand-up pouch (Doypack): front and back webs with 8 mm side seals and a 10 mm top seal, and a bottom
// gusset that folds in along its centre (W = the whole gusset, unfolded). Sizes are written width × height + gusset,
// e.g. 160 × 230 + 90 mm for about 250 g of coffee (pouch maker size charts, rule of thumb); seal widths rule of
// thumb (5–10 mm). A V tear notch is cut into each side seal 12 mm below the top seal.
// ---------------------------------------------------------------------------------------------------------------
const SIDE_SEAL = 8;
const TOP_SEAL = 10;
const NOTCH = 3;

function pouchWeb(b: Blank, side: "front" | "back", x0: number, L: number, H: number): void {
  const s = SIDE_SEAL;
  const face = `${side}`;
  const name = side === "front" ? "Front panel" : "Back panel";
  b.add({ id: face, name, parent: null, hinge: null, polygon: rect(x0 + s, 0, L - 2 * s, H - TOP_SEAL), foldDeg: 0, role: "wall" });
  const yN = H - TOP_SEAL - 12;
  const left: Vec2[] = [[x0, 0], [x0 + s, 0], [x0 + s, H], [x0, H], [x0, yN + NOTCH], [x0 + NOTCH, yN], [x0, yN - NOTCH]];
  const right: Vec2[] = [[x0 + L - s, 0], [x0 + L, 0], [x0 + L, yN - NOTCH], [x0 + L - NOTCH, yN], [x0 + L, yN + NOTCH], [x0 + L, H], [x0 + L - s, H]];
  b.add({ id: `${side}-left`, name: "Side seal", parent: face, hinge: [[x0 + s, 0], [x0 + s, H - TOP_SEAL]], polygon: left, foldDeg: 0, role: "glue" });
  b.add({ id: `${side}-right`, name: "Side seal", parent: face, hinge: [[x0 + L - s, 0], [x0 + L - s, H - TOP_SEAL]], polygon: right, foldDeg: 0, role: "glue" });
  b.add({
    id: `${side}-top`,
    name: "Top seal",
    parent: face,
    hinge: [[x0 + s, H - TOP_SEAL], [x0 + L - s, H - TOP_SEAL]],
    polygon: rect(x0 + s, H - TOP_SEAL, L - 2 * s, TOP_SEAL),
    foldDeg: 0,
    role: "glue",
    joins: { [`${side}-left`]: "none", [`${side}-right`]: "none" },
  });
  b.root(face);
}

function standUpPouch({ L, W, H }: BuildInput, b: Blank): void {
  const s = SIDE_SEAL;
  const pw = L - 2 * s; // one web's width inside the side seals
  const girth = 2 * pw;
  const g = W / 2; // gusset half
  const xb = L + GAP;
  pouchWeb(b, "front", 0, L, H);
  pouchWeb(b, "back", xb, L, H);
  const gy = -GAP - W;
  b.add({ id: "gusset-front", name: "Bottom gusset front half", parent: null, hinge: null, polygon: rect(s, gy + g, pw, g), foldDeg: 0, role: "bottom" });
  b.add({
    id: "gusset-back",
    name: "Bottom gusset back half",
    parent: "gusset-front",
    hinge: [[s, gy + g], [s + pw, gy + g]],
    polygon: rect(s, gy, pw, g),
    foldDeg: 0,
    role: "bottom",
  });
  b.root("gusset-front");
  const rg = girth / (2 * Math.PI);
  const d0 = 0.3 * W;
  const backFront = xb + L / 2 - girth / 2; // blank x of the body's front centre, for the back web
  b.container = {
    kind: "pouch",
    profile: [[0, 0.4], [rg, 0.4], [rg, H]],
    depth: [[d0, 0.4], [0.9 * d0, 0.15 * H], [0.7 * d0, 0.45 * H], [0.35 * d0, 0.72 * H], [0.5, H - TOP_SEAL - 6], [0.4, H]],
    label: { bottom: 0, top: H },
    material: "plastic",
    tint: "#f2f0eb",
    at: behind(b, L / 2, rg),
    wraps: [
      {
        mode: "band",
        panels: ["front", "front-top"],
        frontX: L / 2,
        baseY: 0,
        z0: 0,
        girth,
        fins: [
          { panel: "front-left", edgeX: s, at: -pw / 2 },
          { panel: "front-right", edgeX: L - s, at: pw / 2 },
        ],
      },
      {
        mode: "band",
        panels: ["back", "back-top"],
        frontX: backFront,
        baseY: 0,
        z0: 0,
        girth,
        rollFrom: pw,
        fins: [
          { panel: "back-left", edgeX: xb + s, at: pw / 2 },
          { panel: "back-right", edgeX: xb + L - s, at: (3 * pw) / 2 },
        ],
      },
      { mode: "floor", panels: ["gusset-front", "gusset-back"], center: [L / 2, gy + g], half: [pw / 2, g], z: 0 },
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-07 Pillow pack (flow wrap). The film wraps the product and is sealed down the back with a fin seal, then
// crimped across both ends. Film width = girth 2 × (width + thickness) + 2 × fin (7 mm each, rule of thumb); cut-off
// length = pack length, with 12 mm crimp seals at each end (crimp jaws 10–15 mm, rule of thumb). Layout: back half,
// front, back half, fins at the film edges, so the fin lands in the middle of the back.
// ---------------------------------------------------------------------------------------------------------------
const FIN = 7;
const END_SEAL = 12;

function pillowPack({ L, W, H }: BuildInput, b: Blank): void {
  const girth = 2 * (L + W);
  const q = girth / 4;
  const x1 = FIN + q;
  const x2 = FIN + 3 * q;
  const end = Math.min(END_SEAL, H / 4);
  const [y0, y1] = [end, H - end];
  b.add({ id: "front", name: "Front face", parent: null, hinge: null, polygon: rect(x1, y0, 2 * q, y1 - y0), foldDeg: 0, role: "wall" });
  b.add({ id: "back-left", name: "Back half", parent: "front", hinge: [[x1, y0], [x1, y1]], polygon: rect(FIN, y0, q, y1 - y0), foldDeg: 0, role: "wall" });
  b.add({ id: "back-right", name: "Back half", parent: "front", hinge: [[x2, y0], [x2, y1]], polygon: rect(x2, y0, q, y1 - y0), foldDeg: 0, role: "wall" });
  b.add({ id: "fin-left", name: "Fin seal", parent: "back-left", hinge: [[FIN, y0], [FIN, y1]], polygon: rect(0, 0, FIN, H), foldDeg: 0, role: "glue" });
  b.add({ id: "fin-right", name: "Fin seal", parent: "back-right", hinge: [[x2 + q, y0], [x2 + q, y1]], polygon: rect(x2 + q, 0, FIN, H), foldDeg: 0, role: "glue" });
  const seamless = { "back-left": "none", "back-right": "none", "fin-left": "none", "fin-right": "none" } as const;
  b.add({ id: "end-top", name: "End seal", parent: "front", hinge: [[x1, y1], [x2, y1]], polygon: rect(FIN, y1, girth, end), foldDeg: 0, role: "glue", joins: { ...seamless } });
  b.add({ id: "end-bottom", name: "End seal", parent: "front", hinge: [[x1, y0], [x2, y0]], polygon: rect(FIN, 0, girth, end), foldDeg: 0, role: "glue", joins: { ...seamless } });
  b.root("front");
  const rg = girth / (2 * Math.PI);
  const t = W / 2;
  const frontX = FIN + girth / 2;
  b.container = {
    kind: "pouch",
    profile: [[rg, 0], [rg, H]],
    depth: [[0.35, 0], [0.35, end], [0.8 * t, end + 0.12 * H], [t, H / 2], [0.8 * t, H - end - 0.12 * H], [0.35, H - end], [0.35, H]],
    label: { bottom: 0, top: H },
    material: "foil",
    tint: "#d9d3e3",
    at: behind(b, frontX, rg),
    wraps: [
      {
        mode: "band",
        panels: ["front", "back-left", "back-right", "end-top", "end-bottom"],
        frontX,
        baseY: 0,
        z0: 0,
        girth,
        fins: [
          { panel: "fin-left", edgeX: FIN, at: -girth / 2 },
          { panel: "fin-right", edgeX: FIN + girth, at: girth / 2 },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-08 Lip balm label. The standard 0.15 oz (4.25 g) lip balm tube is 5/8 in (15.9 mm) across and about
// 2.68 in (68 mm) tall with its cap; its usual label is 2.125 × 1.875 in (54 × 47.6 mm), i.e. π × 15.9 = 50 mm
// plus a 4 mm overlap (lip balm label size charts, rule of thumb). The cap covers the top quarter.
// ---------------------------------------------------------------------------------------------------------------
const BALM_OVERLAP = 4;

function lipBalm({ L, W, H }: BuildInput, b: Blank): void {
  const R = L / 2;
  const capH = clamp(0.25 * H, 10, 24);
  const barrel = H - capH;
  const height = Math.max(6, Math.min(W, barrel - 4));
  const bottom = r05(Math.max(1.5, (barrel - height) * 0.4));
  const wrap = wrapLabel(b, Math.PI * L, height, BALM_OVERLAP, bottom);
  b.container = {
    kind: "tube",
    profile: [[0, 0], [R - 1, 0], [R, 1], [R, barrel + 1], [0, barrel + 1]],
    label: { bottom, top: bottom + height },
    material: "plastic",
    tint: "#f4f2ee",
    closure: { radius: R + 0.4, bottom: barrel, top: H, material: "plastic", tint: "#efedf3" },
    at: behind(b, Math.PI * L / 2, R + 0.4),
    wraps: [wrap],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-09 Candle jar wrap. Tumbler candles: 200 g about 80 mm × 90 mm, 300 g about 85 × 100 mm (candle supplier
// vessel charts, rule of thumb). Open glass tumbler filled with wax to 82 % of its height; overlap 8 mm.
// ---------------------------------------------------------------------------------------------------------------
function candleWrap({ L, W, H }: BuildInput, b: Blank): void {
  const R = L / 2;
  const height = Math.max(6, Math.min(W, H - 12));
  const bottom = r05(Math.max(4, (H - height) * 0.45));
  const wrap = wrapLabel(b, Math.PI * L, height, BOTTLE_OVERLAP, bottom);
  b.container = {
    kind: "jar",
    profile: [[0, 0], [R - 3, 0], [R, 3], [R, H - 1], [R - 0.6, H], [R - 3, H]],
    label: { bottom, top: bottom + height },
    material: "glass",
    tint: "#eef3f1",
    contents: { inset: 3.5, top: 0.82 * H, tint: "#f1e5cf" },
    at: behind(b, Math.PI * L / 2, R),
    wraps: [wrap],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Shared helpers for DM-CON-10 onwards
// ---------------------------------------------------------------------------------------------------------------

/** A label patch (front or back label) at blank x0, centred on arc length `at` round the body (0 front, girth/2 back). */
function patchLabel(b: Blank, id: string, name: string, x0: number, w: number, h: number, rad: number, z0: number, girth: number, at = 0): Band {
  b.add({ id, name, parent: null, hinge: null, polygon: roundRect(x0, 0, w, h, rad), foldDeg: 0, role: "wall" });
  b.root(id);
  return { mode: "band", panels: [id], frontX: x0 + w / 2 - at, baseY: 0, z0, girth, ...(at ? { rollFrom: at } : {}) };
}

/** Girth radius (girth / 2π) of a faceted body whose left and right faces are `half` from the axis. */
const girthRadius = (f: Facets, half: number) => facetGirth(f, half) / (2 * Math.PI);

/** Quarter-round shoulder (Boston round bottles, vials) from (r0, z0) up and in to (r1, z1). */
function roundShoulder(r0: number, z0: number, r1: number, z1: number, n = 8): Vec2[] {
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = (k / n) * (Math.PI / 2);
    return [r1 + (r0 - r1) * Math.cos(a), z0 + (z1 - z0) * Math.sin(a)] as Vec2;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-10 Perfume atomizer front label. Heavy-base glass spray bottles with flat faces: 30 ml about 45 × 28 × 80 mm,
// 50 ml about 56 × 34 × 95 mm, 100 ml about 68 × 42 × 118 mm (width × depth × glass height; glassworks stock bottle
// charts, rule of thumb). The neck is the FEA 15 crimp finish (15 mm across) that takes the pump, under a gold collar
// and an overcap. Depth 62 % of the width and corners 22 % of the half depth (rule of thumb). The label sits on the
// flat front face, 4 mm clear of each corner, with 2 mm round corners.
// ---------------------------------------------------------------------------------------------------------------
const FEA15_R = 7.5;
const PERFUME_NECK = 9;

function perfumeLabel({ L, W, H }: BuildInput, b: Blank): void {
  const A = L / 2;
  const Hb = H - PERFUME_NECK;
  const base: Facets = { sides: 4, aspect: 0.62, corner: 0.22 };
  const rg = girthRadius(base, A);
  const girth = 2 * Math.PI * rg;
  const flat = 2 * (A - base.corner * base.aspect! * A);
  const fw = Math.max(12, Math.min(r05(0.72 * L), Math.floor(2 * (flat - 8)) / 2));
  const height = clamp(W, 8, Hb - 14);
  const bottom = r05(Math.max(7, (Hb - height) * 0.45));
  const front = patchLabel(b, "front", "Front label", 0, fw, height, 2, bottom, girth);
  const capR = clamp(0.26 * L, FEA15_R + 4, 26);
  const capH = clamp(0.3 * Hb, 16, 45);
  b.container = {
    kind: "bottle",
    profile: [[0, 0], [rg - 2, 0], [rg, 2], [rg, Hb - 3], [rg - 3, Hb], [FEA15_R, Hb], [FEA15_R, H], [0, H]],
    facets: { ...base, round: [[0, Hb], [1, Hb + 0.5]] },
    label: { bottom, top: bottom + height },
    material: "glass",
    tint: "#eef3f2",
    contents: { inset: clamp(0.07 * L, 3, 6), top: 0.78 * Hb, tint: "#f2cf8f" },
    fittings: [{ radius: FEA15_R + 3, bottom: Hb, top: Hb + 6, material: "aluminium", tint: "#d8b25e" }],
    closure: { radius: capR, bottom: Hb + 6, top: Hb + 6 + capH, material: "aluminium", tint: "#caa14c" },
    at: behind(b, fw / 2, rg),
    wraps: [front],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-11 Dropper bottle wrap label. Amber glass "Euro dropper" (Boston round) bottles with a DIN 18 (GL 18) neck,
// 18 mm across: 10 ml about 24 × 55 mm, 30 ml about 33 × 72 mm, 100 ml about 45 × 104 mm (glass height without the
// dropper; bottle supplier charts, rule of thumb). The pipette cap is a collar over the neck, a rubber bulb on top
// and a glass pipette reaching down inside. Overlap 6 mm on these small bottles (rule of thumb).
// ---------------------------------------------------------------------------------------------------------------
const DIN18_R = 9;
const SMALL_OVERLAP = 6;

function dropperLabel({ L, W, H }: BuildInput, b: Blank): void {
  const R = L / 2;
  const rn = Math.min(DIN18_R, 0.62 * R);
  const neckH = clamp(0.15 * H, 8, 13);
  const shH = clamp(0.6 * R, 5, 18);
  const zs = H - neckH - shH;
  const height = clamp(W, 8, zs - 7);
  const bottom = r05(Math.max(3, (zs - height) * 0.5));
  const wrap = wrapLabel(b, Math.PI * L, height, SMALL_OVERLAP, bottom);
  const collar = rn + 2.4;
  const bulbR = Math.max(3.5, 0.72 * rn);
  const bulbH = clamp(0.4 * H, 16, 30);
  const zb = H + 5;
  b.container = {
    kind: "bottle",
    profile: [[0, 0], [R - 3, 0], [R, 3], ...roundShoulder(R, zs, rn + 0.6, zs + shH), [rn, zs + shH + 0.6], [rn, H], [0, H]],
    label: { bottom, top: bottom + height },
    material: "glass",
    tint: "#7a4310",
    contents: { inset: 2, top: zs - 2, tint: "#e2a23c" },
    closure: { radius: collar, bottom: H - neckH + 1, top: zb, material: "aluminium", tint: "#d9c39a" },
    fittings: [
      { radius: bulbR, bottom: zb, top: zb + 0.65 * bulbH, material: "plastic", tint: "#f3efe8" },
      { radius: bulbR, bottom: zb + 0.65 * bulbH, top: zb + bulbH, material: "plastic", tint: "#f3efe8", shape: "dome" },
      { radius: Math.max(1.6, 0.3 * rn), bottom: 0.12 * H, top: H - 1, material: "glass", tint: "#f1f1ec" },
    ],
    at: behind(b, Math.PI * L / 2, R),
    wraps: [wrap],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-12 / 13 Square and hexagonal glass jars. The label wraps flat across the faces and round the corners, so it
// is the body's perimeter (not π × width) plus an 8 mm overlap: a rounded polygon with apothem a and corner radius c
// has perimeter n · 2(a − c)·tan(π/n) + 2πc. Square jars: 212 ml about 58 × 58 × 90 mm, 314 ml about 66 × 66 × 105 mm,
// 500 ml about 76 × 76 × 130 mm; hexagonal jars (across flats): 45 ml about 45 × 55 mm, 190 ml about 62 × 80 mm,
// 280 ml about 70 × 92 mm, 380 ml about 76 × 105 mm (jar supplier charts, rule of thumb). They take the largest
// twist-off lid at least 7 mm narrower than the flats (CETIE TO finishes, as DM-CON-04), and the shoulder blends the
// square or hexagon into the round neck. Corner radius 16 % (square) and 10 % (hexagon) of the apothem, rule of thumb.
// ---------------------------------------------------------------------------------------------------------------
function facetedJar(sides: number, corner: number, food: string) {
  return ({ L, W, H }: BuildInput, b: Blank): void => {
    const A = L / 2;
    const lid = [...TO_LIDS].reverse().find((d) => d <= L - 7) ?? r05(0.82 * L);
    const lidH = clamp(0.16 * lid, 6, Math.min(14, 0.2 * H));
    const rn = lid / 2 - 1;
    const zf = H - lidH - 1.5;
    const base: Facets = { sides, corner };
    const rg = girthRadius(base, A);
    const zs = zf - Math.min(rg - rn + 3, 0.3 * H);
    const height = Math.max(6, Math.min(W, zs - 9));
    const bottom = r05(4 + Math.max(2, (zs - 4 - height) * 0.5));
    const girth = 2 * Math.PI * rg;
    const wrap = wrapLabel(b, girth, height, BOTTLE_OVERLAP, bottom);
    b.container = {
      kind: "jar",
      profile: [[0, 0], [rg - 3, 0], [rg, 3], ...shoulder(rg, zs, rn, zf, 6), [rn, H - lidH + 1], [0, H - lidH + 1]],
      facets: { ...base, round: [[0, zs], [1, zf]] },
      label: { bottom, top: bottom + height },
      material: "glass",
      tint: "#e3eeea",
      contents: { inset: 3, top: zs, tint: food },
      closure: { radius: lid / 2 + 0.6, bottom: H - lidH, top: H, material: "aluminium", tint: "#d6b66c" },
      at: behind(b, girth / 2, rg),
      wraps: [wrap],
    };
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-14 Food tin label. US can sizes are written in inches and sixteenths, diameter × height over the seams:
// 211 × 400 (68 × 102 mm, No. 1 picnic), 300 × 407 (76 × 113 mm), 401 × 411 (103 × 119 mm, No. 2½), 603 × 700
// (157 × 178 mm, No. 10): https://en.wikipedia.org/wiki/Tin_can#Standard_sizes. The European 400 g can is about
// 73 × 110 mm (rule of thumb). The double seams stand about 1.1 mm proud of the body and are about 3.2 mm tall (rule of
// thumb), so the paper label wraps the body (diameter − 2.2 mm) between them with an 8 mm glued overlap.
// ---------------------------------------------------------------------------------------------------------------
const SEAM_H = 3.2;
const SEAM_PROUD = 1.1;

function foodTin({ L, W, H }: BuildInput, b: Blank): void {
  const Rs = L / 2;
  const R = Rs - SEAM_PROUD;
  const height = clamp(W, 10, H - 2 * (SEAM_H + 1.5));
  const bottom = (H - height) / 2;
  const wrap = wrapLabel(b, 2 * Math.PI * R, height, BOTTLE_OVERLAP, bottom);
  b.container = {
    kind: "can",
    profile: [
      [0, 0],
      [Rs - 1.2, 0],
      [Rs, 0.8],
      [Rs, SEAM_H],
      [R, SEAM_H + 1],
      [R, H - SEAM_H - 1],
      [Rs, H - SEAM_H],
      [Rs, H - 0.8],
      [Rs - 1.2, H],
      [0, H],
    ],
    label: { bottom, top: bottom + height },
    material: "aluminium",
    tint: "#c4c8ce",
    at: behind(b, Math.PI * R, Rs),
    wraps: [wrap],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-15 Vial label. Tubular glass injection vials, ISO 8362-1 (https://www.iso.org/standard/71035.html): 2R
// 16 × 35 mm, 6R 22 × 40 mm, 10R 24 × 45 mm, 20R 30 × 55 mm, 50R 40 × 73 mm (diameter × height). Small vials (2R–4R)
// take a 13 mm crimp seal, 6R and up a 20 mm one; the aluminium seal is crimped under the lip and a plastic flip-off
// button sits on top. The label wraps fully with a 4 mm overlap (small-diameter labels, rule of thumb, as DM-CON-08).
// ---------------------------------------------------------------------------------------------------------------
const VIAL_OVERLAP = 4;
const VIAL_LIP = 3.6;

function vialLabel({ L, W, H }: BuildInput, b: Blank): void {
  const R = L / 2;
  const rf = Math.min((L >= 22 ? 20 : 13) / 2, R - 1.5);
  const rneck = rf - 1.3;
  const neckLen = clamp(0.08 * H, 2.5, 5);
  const shH = clamp(0.4 * (R - rneck) + 2, 2.5, 8);
  const zs = H - VIAL_LIP - neckLen - shH;
  const height = clamp(W, 6, zs - 4);
  const bottom = r05(Math.max(1.5, (zs - height) * 0.45));
  const wrap = wrapLabel(b, Math.PI * L, height, VIAL_OVERLAP, bottom);
  b.container = {
    kind: "bottle",
    profile: [[0, 0], [R - 1.5, 0], [R, 1.5], ...shoulder(R, zs, rneck, zs + shH, 6), [rneck, H - VIAL_LIP], [rf, H - VIAL_LIP + 0.6], [rf, H], [0, H]],
    label: { bottom, top: bottom + height },
    material: "glass",
    tint: "#edf3f5",
    contents: { inset: 1.2, top: 0.45 * zs, tint: "#a9cbe0" },
    fittings: [{ radius: rf + 0.35, bottom: H - VIAL_LIP - 0.6, top: H + 0.8, material: "aluminium", tint: "#c9ccd2" }],
    closure: { radius: rf + 0.1, bottom: H + 0.8, top: H + 0.8 + clamp(0.4 * rf, 2.5, 4.5), material: "plastic", tint: "#2f6cc4" },
    at: behind(b, Math.PI * L / 2, R + 0.5),
    wraps: [wrap],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-16 Condiment squeeze bottle front and back labels. Oval HDPE squeeze bottles with a 38 mm flip-top cap:
// 250 ml about 58 × 36 × 150 mm, 500 ml about 72 × 45 × 190 mm, 1 L about 90 × 56 × 240 mm (width × depth × height
// without the cap; bottle supplier charts, rule of thumb). The section is a rounded rectangle 62 % as deep as it is
// wide with corners 70 % of the half depth, so it reads as an oval with flat front and back faces. Each label is
// 38 % of the girth, leaving a clear strip down each side (rule of thumb).
// ---------------------------------------------------------------------------------------------------------------
function condimentLabels({ L, W, H }: BuildInput, b: Blank): void {
  const A = L / 2;
  const base: Facets = { sides: 4, aspect: 0.62, corner: 0.7 };
  const rg = girthRadius(base, A);
  const girth = 2 * Math.PI * rg;
  const rn = Math.min(19, 0.27 * L);
  const neckH = clamp(0.06 * H, 8, 14);
  const zn = H - neckH;
  const zs = zn - clamp(0.22 * H, 20, 60);
  const fh = clamp(W, 15, zs - 18);
  const bottom = r05(Math.max(8, (zs - fh) * 0.5));
  const fw = r05(0.38 * girth);
  const front = patchLabel(b, "front", "Front label", 0, fw, fh, 4, bottom, girth);
  const back = patchLabel(b, "back", "Back label", fw + GAP, fw, fh, 4, bottom, girth, girth / 2);
  const capH = clamp(0.1 * H, 12, 26);
  b.container = {
    kind: "bottle",
    profile: [[0, 0], [rg - 5, 0], [rg - 1.5, 1.5], [rg, 5], [rg, zs], ...shoulder(rg, zs, rn, zn, 8).slice(1), [rn, H], [0, H]],
    facets: { ...base, round: [[0, zs], [1, zn]] },
    label: { bottom, top: bottom + fh },
    material: "plastic",
    tint: "#b8261c",
    closure: { radius: rn + 1.8, bottom: zn + 1, top: H + capH, material: "plastic", tint: "#f4f1ea" },
    fittings: [{ radius: rn + 1.8, bottom: H + capH, top: H + capH + 3, material: "plastic", tint: "#f4f1ea", shape: "dome" }],
    at: behind(b, fw / 2, rg),
    wraps: [front, back],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// DM-CON-17 Handled jug front label. HDPE dairy and juice jugs with a 38 mm neck: half gallon (1.89 L) about
// 117 × 117 × 240 mm, gallon (3.78 L) about 152 × 152 × 255 mm, 5 L about 175 × 175 × 290 mm (body width × width ×
// height to the neck; dairy jug charts, rule of thumb). Square body with corners 30 % of the half width; the shoulder
// rises from 60 % of the height into the round neck. The handle is simplified to a round grip on the right side,
// from the top of the straight body to the neck, with 14–26 mm of room for the fingers. The label is one body width
// wide, so it runs from the flat front face round onto the corners (rule of thumb).
// ---------------------------------------------------------------------------------------------------------------
function jugLabel({ L, W, H }: BuildInput, b: Blank): void {
  const A = L / 2;
  const base: Facets = { sides: 4, corner: 0.3 };
  const rg = girthRadius(base, A);
  const girth = 2 * Math.PI * rg;
  const rn = Math.min(19, 0.3 * L);
  const neckH = clamp(0.07 * H, 12, 22);
  const zn = H - neckH;
  const zs = 0.6 * H;
  const fh = clamp(W, 20, zs - 0.1 * H - 6);
  const bottom = r05(Math.max(0.06 * H, (zs - 6 - fh) * 0.55));
  const fw = r05(Math.min(L, 0.32 * girth));
  const front = patchLabel(b, "front", "Front label", 0, fw, fh, 4, bottom, girth);
  const shape: Pick<ContainerSpec, "profile" | "facets"> = {
    profile: [[0, 0], [rg - 6, 0], [rg - 1.8, 1.8], [rg, 6], [rg, zs], ...shoulder(rg, zs, rn + 2, zn - 3, 10).slice(1), [rn, zn], [rn, H], [0, H]],
    facets: { ...base, round: [[0, zs], [1, zn - 3]] },
  };
  // half width of the body towards +x at height z (the middle of the right face)
  const side = (z: number) => {
    const sec = sectionAt(shape, z);
    return sectionPoint(sec, sec.girth / 4).p[0];
  };
  const hr = clamp(0.055 * L, 6, 11);
  const z0 = zs - 0.05 * H;
  const z4 = zn - 0.04 * H;
  const zm = (z0 + z4) / 2;
  b.container = {
    kind: "bottle",
    ...shape,
    label: { bottom, top: bottom + fh },
    material: "plastic",
    tint: "#f3f1ea",
    closure: { radius: rn + 1.8, bottom: zn + 0.3 * neckH, top: H + 5, material: "plastic", tint: "#f07c2a" },
    handle: {
      path: [
        [side(z0) - hr, 0, z0],
        [side(z0) + 0.1 * L, 0, z0 + 0.06 * H],
        [side(zm) + hr + clamp(0.14 * L, 14, 26), 0, zm],
        [side(z4) + 0.12 * L, 0, z4 - 0.02 * H],
        [side(z4) - hr, 0, z4 + 0.02 * H],
      ],
      radius: hr,
      material: "plastic",
      tint: "#f3f1ea",
    },
    at: behind(b, fw / 2, rg),
    wraps: [front],
  };
}

export const CONTAINER_STRUCTURES: StructureDef[] = [
  con(
    {
      id: "can-sleeve",
      name: "Drink can sleeve",
      code: "DM-CON-01",
      blurb: "Full-height shrink sleeve for an aluminium drink can, printed flat at the can's girth plus a solvent seam.",
      dims: { L: dim("Can diameter", 45, 90, 66), W: dim("Sleeve height", 20, 220, 104), H: dim("Can height", 60, 230, 115) },
      materials: FILM_STOCK,
    },
    canSleeve,
  ),
  con(
    {
      id: "bottle-wrap-label",
      name: "Bottle wrap-around label",
      code: "DM-CON-02",
      blurb: "Wrap-around label for glass beer and soda bottles, one girth long plus a glued overlap, on the straight body.",
      dims: { L: dim("Bottle diameter", 40, 110, 62), W: dim("Label height", 20, 160, 70), H: dim("Bottle height", 120, 360, 230) },
      materials: LABEL_STOCK,
    },
    bottleLabel,
  ),
  con(
    {
      id: "wine-labels",
      name: "Wine bottle labels",
      code: "DM-CON-03",
      blurb: "Front label and crescent neck label for a 750 ml wine bottle; the neck label is cut to fit the sloping shoulder.",
      dims: { L: dim("Bottle diameter", 60, 110, 76), W: dim("Front label height", 40, 160, 110), H: dim("Bottle height", 200, 380, 300) },
      materials: LABEL_STOCK,
    },
    wineLabels,
  ),
  con(
    {
      id: "jar-labels",
      name: "Jar label and lid label",
      code: "DM-CON-04",
      blurb: "Wrap-around label for a glass food jar with a round label for the twist-off lid, for jams, honey and sauces.",
      dims: { L: dim("Jar diameter", 40, 130, 72), W: dim("Label height", 15, 150, 55), H: dim("Jar height", 40, 220, 95) },
      materials: LABEL_STOCK,
    },
    jarLabels,
  ),
  con(
    {
      id: "squeeze-tube",
      name: "Squeeze tube",
      code: "DM-CON-05",
      blurb: "Print area of a laminate squeeze tube for creams and gels, with the side seam and the crimp seal at the end.",
      dims: { L: dim("Tube diameter", 13, 60, 35), W: dim("Crimp seal", 3, 15, 5), H: dim("Tube length", 50, 250, 150) },
      materials: FILM_STOCK,
    },
    squeezeTube,
  ),
  con(
    {
      id: "stand-up-pouch",
      name: "Stand-up pouch",
      code: "DM-CON-06",
      blurb: "Flexible stand-up pouch laid out flat: front and back webs with side and top seals, tear notches and a bottom gusset.",
      dims: { L: dim("Pouch width", 80, 300, 160), W: dim("Bottom gusset", 30, 140, 90), H: dim("Pouch height", 100, 400, 230) },
      materials: FILM_STOCK,
    },
    standUpPouch,
  ),
  con(
    {
      id: "pillow-pack",
      name: "Pillow pack flow wrap",
      code: "DM-CON-07",
      blurb: "Flow-wrap film for snack bars, biscuits and sachets: one sheet with a back fin seal and crimped end seals.",
      dims: { L: dim("Pack width", 20, 250, 45), W: dim("Pack thickness", 3, 80, 15), H: dim("Pack length", 40, 350, 140) },
      materials: FILM_STOCK,
    },
    pillowPack,
  ),
  con(
    {
      id: "lip-balm-label",
      name: "Lip balm label",
      code: "DM-CON-08",
      blurb: "Wrap-around label for lip balm tubes and other small cylinders such as glue sticks and roll-ons.",
      dims: { L: dim("Tube diameter", 12, 30, 16), W: dim("Label height", 10, 80, 46), H: dim("Tube height", 40, 110, 68) },
      materials: LABEL_STOCK,
    },
    lipBalm,
  ),
  con(
    {
      id: "candle-jar-wrap",
      name: "Candle jar wrap",
      code: "DM-CON-09",
      blurb: "Wrap-around label for a glass candle tumbler, sized from the jar's diameter with a glued overlap.",
      dims: { L: dim("Jar diameter", 50, 130, 80), W: dim("Label height", 15, 150, 60), H: dim("Jar height", 50, 200, 90) },
      materials: LABEL_STOCK,
    },
    candleWrap,
  ),
  con(
    {
      id: "perfume-atomizer-label",
      name: "Perfume atomizer label",
      code: "DM-CON-10",
      blurb: "Front label for a heavy glass perfume spray bottle with flat faces, a gold collar and an overcap.",
      dims: { L: dim("Bottle width", 30, 100, 56), W: dim("Label height", 8, 90, 34), H: dim("Bottle height", 50, 200, 95) },
      materials: LABEL_STOCK,
    },
    perfumeLabel,
  ),
  con(
    {
      id: "dropper-bottle-label",
      name: "Dropper bottle label",
      code: "DM-CON-11",
      blurb: "Wrap-around label for an amber glass dropper bottle for serums and oils, below the pipette cap.",
      dims: { L: dim("Bottle diameter", 18, 60, 33), W: dim("Label height", 8, 80, 38), H: dim("Bottle height", 40, 150, 72) },
      materials: LABEL_STOCK,
    },
    dropperLabel,
  ),
  con(
    {
      id: "square-jar-label",
      name: "Square jar label",
      code: "DM-CON-12",
      blurb: "Wrap-around label for a square glass jar: it runs flat across the four faces and round the corners.",
      dims: { L: dim("Jar width", 40, 130, 66), W: dim("Label height", 15, 150, 55), H: dim("Jar height", 50, 220, 105) },
      materials: LABEL_STOCK,
    },
    facetedJar(4, 0.16, "#7a2318"),
  ),
  con(
    {
      id: "hex-jar-label",
      name: "Hexagonal jar label",
      code: "DM-CON-13",
      blurb: "Wrap-around label for a six-sided glass jar for honey and preserves, one perimeter long plus an overlap.",
      dims: { L: dim("Across flats", 40, 120, 70), W: dim("Label height", 15, 140, 55), H: dim("Jar height", 45, 180, 92) },
      materials: LABEL_STOCK,
    },
    facetedJar(6, 0.1, "#d48a10"),
  ),
  con(
    {
      id: "food-tin-label",
      name: "Food tin label",
      code: "DM-CON-14",
      blurb: "Full-height paper label for a steel food can, wrapped between the rolled seams at the top and bottom.",
      dims: { L: dim("Can diameter", 50, 160, 73), W: dim("Label height", 20, 200, 98), H: dim("Can height", 50, 200, 110) },
      materials: LABEL_STOCK,
    },
    foodTin,
  ),
  con(
    {
      id: "vial-label",
      name: "Vial label",
      code: "DM-CON-15",
      blurb: "Small wrap-around label for a crimp-sealed glass vial for injections and samples, in ISO 8362 sizes.",
      dims: { L: dim("Vial diameter", 10, 45, 24), W: dim("Label height", 6, 60, 25), H: dim("Vial height", 25, 100, 45) },
      materials: LABEL_STOCK,
    },
    vialLabel,
  ),
  con(
    {
      id: "condiment-bottle-labels",
      name: "Condiment bottle labels",
      code: "DM-CON-16",
      blurb: "Front and back labels for an oval plastic squeeze bottle with a flip cap, for ketchup, sauces and dressings.",
      dims: { L: dim("Bottle width", 45, 120, 72), W: dim("Label height", 15, 160, 80), H: dim("Bottle height", 100, 300, 190) },
      materials: FILM_STOCK,
    },
    condimentLabels,
  ),
  con(
    {
      id: "handled-jug-label",
      name: "Handled jug label",
      code: "DM-CON-17",
      blurb: "Front label for a plastic jug with a carry handle, for milk, juice and water from 2 to 5 litres.",
      dims: { L: dim("Jug width", 80, 200, 152), W: dim("Label height", 20, 200, 110), H: dim("Jug height", 150, 340, 255) },
      materials: FILM_STOCK,
    },
    jugLabel,
  ),
];

type Row = [name: string, L: number, W: number, H: number, note?: string];

const RAW: Record<string, Row[]> = {
  "can-sleeve": [
    ["Can 330 ml", 66, 104, 115, "Standard can 66 × 115 mm"],
    ["Can 355 ml (12 oz)", 66, 111, 122, "US can 66 × 122 mm"],
    ["Can 500 ml", 66, 157, 168, "Tall can 66 × 168 mm"],
    ["Can 330 ml sleek", 58, 136, 146, "Sleek can 58 × 146 mm"],
    ["Can 250 ml slim", 53, 125, 134, "Slim can 53 × 134 mm"],
  ],
  "bottle-wrap-label": [
    ["Beer 330 ml long neck", 61, 70, 230],
    ["Beer 355 ml long neck", 63, 75, 241],
    ["Beer 500 ml", 71, 85, 252],
    ["Soda 250 ml glass", 56, 55, 190],
  ],
  "wine-labels": [
    ["Wine 750 ml Bordeaux", 76, 110, 300],
    ["Wine 750 ml Burgundy", 80, 100, 296],
    ["Wine 375 ml half bottle", 64, 80, 235],
    ["Wine 1.5 L magnum", 104, 140, 350],
  ],
  "jar-labels": [
    ["Jam jar 370 ml", 72, 55, 95, "63 mm twist-off lid"],
    ["Honey jar 250 g", 66, 45, 80],
    ["Baby food 200 ml", 62, 40, 75],
    ["Pickle jar 720 ml", 90, 80, 135],
  ],
  "squeeze-tube": [
    ["Sample tube 15 ml", 19, 4, 85],
    ["Cream tube 50 ml", 30, 4, 120],
    ["Cream tube 100 ml", 35, 5, 150],
    ["Toothpaste 75 ml", 35, 6, 170],
    ["Gel tube 200 ml", 45, 6, 175],
  ],
  "stand-up-pouch": [
    ["Pouch 100 g", 120, 70, 200],
    ["Pouch 250 g", 160, 90, 230, "Coffee or snacks"],
    ["Pouch 500 g", 190, 100, 280],
    ["Pouch 1 kg", 230, 110, 340],
  ],
  "pillow-pack": [
    ["Snack bar", 45, 15, 140],
    ["Candy bar", 50, 20, 155],
    ["Biscuit pack", 70, 35, 200],
    ["Chips bag 40 g", 150, 40, 220],
  ],
  "lip-balm-label": [
    ["Lip balm 4.25 g", 16, 46, 68, "Label 54 × 47.6 mm"],
    ["Glue stick 8 g", 18, 50, 80],
    ["Roll-on 10 ml", 20, 40, 85],
  ],
  "candle-jar-wrap": [
    ["Votive candle 80 g", 60, 40, 65],
    ["Candle 200 g", 80, 60, 90],
    ["Candle 300 g", 85, 70, 100],
    ["Three-wick candle 500 g", 110, 70, 100],
  ],
  "perfume-atomizer-label": [
    ["Travel spray 10 ml", 30, 18, 62],
    ["Perfume 30 ml", 45, 28, 80],
    ["Perfume 50 ml", 56, 34, 95],
    ["Perfume 100 ml", 68, 42, 118],
  ],
  "dropper-bottle-label": [
    ["Dropper 10 ml", 24, 25, 55],
    ["Dropper 30 ml", 33, 38, 72],
    ["Dropper 50 ml", 37, 45, 87],
    ["Dropper 100 ml", 45, 55, 104],
  ],
  "square-jar-label": [
    ["Square jar 212 ml", 58, 45, 90],
    ["Square jar 314 ml", 66, 55, 105],
    ["Square jar 500 ml", 76, 65, 130],
    ["Square jar 750 ml", 86, 80, 150],
  ],
  "hex-jar-label": [
    ["Hex jar 45 ml", 45, 28, 55],
    ["Hex jar 190 ml", 62, 45, 80],
    ["Hex jar 280 ml", 70, 55, 92],
    ["Hex jar 380 ml", 76, 60, 105],
  ],
  "food-tin-label": [
    ["Food can 400 g", 73, 98, 110],
    ["US can 211 × 400", 68, 90, 102, "No. 1 picnic, 68 × 102 mm"],
    ["US can 300 × 407", 76, 100, 113, "76 × 113 mm"],
    ["US can 401 × 411", 103, 106, 119, "No. 2½, 103 × 119 mm"],
    ["US can 603 × 700", 157, 165, 178, "No. 10, 157 × 178 mm"],
  ],
  "vial-label": [
    ["Vial 2R", 16, 18, 35, "13 mm crimp seal"],
    ["Vial 6R", 22, 22, 40],
    ["Vial 10R", 24, 25, 45],
    ["Vial 20R", 30, 30, 55, "20 mm crimp seal"],
    ["Vial 50R", 40, 40, 73],
  ],
  "condiment-bottle-labels": [
    ["Squeeze bottle 250 ml", 58, 60, 150],
    ["Squeeze bottle 500 ml", 72, 80, 190],
    ["Squeeze bottle 750 ml", 82, 95, 215],
    ["Squeeze bottle 1 L", 90, 110, 240],
  ],
  "handled-jug-label": [
    ["Half gallon 1.89 L", 117, 85, 240],
    ["Gallon 3.78 L", 152, 110, 255],
    ["Jug 4 L", 155, 115, 265],
    ["Jug 5 L", 175, 125, 290],
  ],
};

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/\./g, "-")
    .replace(/^-+|-+$/g, "");

/** Named size presets for the container structures, keyed by structure id. */
export const CONTAINER_PRESETS: Record<string, SizePreset[]> = Object.fromEntries(
  Object.entries(RAW).map(([id, rows]) => [id, rows.map(([name, L, W, H, note]) => ({ id: slug(name), name, L, W, H, ...(note ? { note } : {}) }))]),
);

