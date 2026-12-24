import { getBoard } from "./boards";
import { clamp, defineStructure, r05, rect } from "./dieline";
import { FAMILY_STRUCTURES } from "./families";
import { CARTONS_STRUCTURES } from "./styles/cartons";
import { SHAPES_STRUCTURES } from "./styles/shapes";
import { FOOD_STRUCTURES } from "./styles/food";
import { CORRUGATED_STRUCTURES } from "./styles/corrugated";
import { RIGID_STRUCTURES } from "./styles/rigid";
import { CONTAINER_STRUCTURES } from "./styles/containers";
import type { CategoryId, StructureDef, Vec2 } from "./types";

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  tuck: "Tuck-end cartons",
  sleeve: "Sleeves & wraps",
  mailer: "Mailer boxes",
  shipping: "Shipping boxes",
  tray: "Trays & two-piece",
  display: "Display & retail",
  food: "Food & bakery",
  bag: "Bags",
  card: "Cards & flat print",
  rigid: "Rigid-style boxes",
  carrier: "Carriers",
  merchandise: "Merchandise & hanging",
  folder: "Folders & wallets",
  container: "Labels & containers",
  custom: "Custom & imported",
};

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

const reverseTuckEnd = defineStructure(
  {
    id: "reverse-tuck-end",
    name: "Reverse tuck end",
    code: "ECMA A20.20.03.01",
    category: "tuck",
    blurb:
      "Folding carton with tuck lids on opposite walls. The workhorse for retail, pharma and cosmetic packaging.",
    dims: {
      L: { label: "Length", min: 20, max: 400, default: 90 },
      W: { label: "Width", min: 12, max: 300, default: 60 },
      H: { label: "Height", min: 20, max: 500, default: 150 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350", "e-flute-white", "e-flute-kraft"],
  },
  ({ L, W, H }, b) => {
    const g = clamp(r05(W * 0.25), 8, 20);
    const xBack = g;
    const xSideA = g + L;
    const xFront = g + L + W;
    const xSideB = g + 2 * L + W;
    const tuckT = clamp(r05(W * 0.35), 8, 30);
    const tuckInset = Math.min(3, L * 0.06);
    const dustD = clamp(r05(W * 0.45), 6, 40);
    const dustCh = Math.min(dustD * 0.55, W * 0.18);

    b.add({ id: "bottom", name: "Bottom lid", parent: null, hinge: null, polygon: rect(xFront, -W, L, W), foldDeg: 0, role: "bottom" });
    b.add({
      id: "bottom-tuck",
      name: "Bottom tuck",
      parent: "bottom",
      hinge: [[xFront + tuckInset, -W], [xFront + L - tuckInset, -W]],
      polygon: rect(xFront + tuckInset, -W - tuckT, L - 2 * tuckInset, tuckT),
      foldDeg: 90,
      role: "tuck",
      lift: 0.15,
    });

    b.add({ id: "front", name: "Front wall", parent: "bottom", hinge: [[xFront, 0], [xFront + L, 0]], polygon: rect(xFront, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "side-a", name: "Side wall A", parent: "front", hinge: [[xFront, 0], [xFront, H]], polygon: rect(xSideA, 0, W, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back wall", parent: "side-a", hinge: [[xSideA, 0], [xSideA, H]], polygon: rect(xBack, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "glue", name: "Glue flap", parent: "back", hinge: [[xBack, 0], [xBack, H]], polygon: rect(0, 0, g, H), foldDeg: 90, role: "glue", lift: 0.2 });
    b.add({ id: "side-b", name: "Side wall B", parent: "front", hinge: [[xFront + L, 0], [xFront + L, H]], polygon: rect(xSideB, 0, W, H), foldDeg: 90, role: "wall" });

    b.add({ id: "top", name: "Top lid", parent: "back", hinge: [[xBack, H], [xBack + L, H]], polygon: rect(xBack, H, L, W), foldDeg: 90, role: "lid", lift: 0.1 });
    b.add({
      id: "top-tuck",
      name: "Top tuck",
      parent: "top",
      hinge: [[xBack + tuckInset, H + W], [xBack + L - tuckInset, H + W]],
      polygon: rect(xBack + tuckInset, H + W, L - 2 * tuckInset, tuckT),
      foldDeg: 90,
      role: "tuck",
      lift: 0.2,
    });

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

    b.root("bottom");
  },
);

const mailerBox = defineStructure(
  {
    id: "mailer-box",
    name: "Mailer box",
    code: "FEFCO 0427",
    category: "mailer",
    blurb:
      "Roll-end tuck-top mailer with a hinged lid and dust wings. Popular for e-commerce kits and subscription boxes.",
    dims: {
      L: { label: "Length", min: 40, max: 600, default: 200 },
      W: { label: "Width", min: 30, max: 400, default: 140 },
      H: { label: "Height", min: 20, max: 400, default: 80 },
    },
    materials: ["e-flute-white", "e-flute-kraft", "kraft-350", "f-flute", "b-flute", "c-flute"],
  },
  ({ L, W, H }, b) => {
    b.add({ id: "bottom", name: "Bottom", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front wall", parent: "bottom", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back wall", parent: "bottom", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left wall", parent: "bottom", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right wall", parent: "bottom", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });

    const yLid = W + H;
    b.add({ id: "lid", name: "Lid", parent: "back", hinge: [[0, yLid], [L, yLid]], polygon: rect(0, yLid, L, W), foldDeg: 90, role: "lid", lift: 0.15 });
    const tuckT = clamp(r05(H * 0.6), 12, 50);
    const inset = Math.min(4, L * 0.05);
    b.add({
      id: "lid-tuck",
      name: "Lid tuck",
      parent: "lid",
      hinge: [[inset, yLid + W], [L - inset, yLid + W]],
      polygon: rect(inset, yLid + W, L - 2 * inset, tuckT),
      foldDeg: 90,
      role: "tuck",
      lift: 0.2,
    });

    const dustD = clamp(r05(H * 0.55), 8, 45);
    const ch = Math.min(dustD * 0.5, W * 0.12);
    b.add({
      id: "lid-dust-left",
      name: "Lid dust flap (left)",
      parent: "lid",
      hinge: [[0, yLid], [0, yLid + W]],
      polygon: [
        [0, yLid],
        [0, yLid + W],
        [-dustD, yLid + W - ch],
        [-dustD, yLid + ch],
      ],
      foldDeg: 90,
      role: "dust",
      lift: 0.15,
    });
    b.add({
      id: "lid-dust-right",
      name: "Lid dust flap (right)",
      parent: "lid",
      hinge: [[L, yLid], [L, yLid + W]],
      polygon: [
        [L, yLid],
        [L + dustD, yLid + ch],
        [L + dustD, yLid + W - ch],
        [L, yLid + W],
      ],
      foldDeg: 90,
      role: "dust",
      lift: 0.15,
    });

    b.root("bottom");
  },
);

const shippingBox = defineStructure(
  {
    id: "shipping-box",
    name: "Shipping box (RSC)",
    code: "FEFCO 0201",
    category: "shipping",
    blurb:
      "Regular slotted container with four top flaps and four bottom flaps meeting at the centre. The standard shipper.",
    dims: {
      L: { label: "Length", min: 100, max: 1200, default: 300 },
      W: { label: "Width", min: 80, max: 900, default: 200 },
      H: { label: "Height", min: 40, max: 900, default: 150 },
    },
    materials: ["b-flute", "c-flute", "e-flute-white", "e-flute-kraft", "bc-flute", "triple-wall"],
  },
  ({ L, W, H }, b) => {
    const g = clamp(r05(W * 0.16), 15, 35);
    const xSideA = g;
    const xFront = g + W;
    const xSideB = g + W + L;
    const xBack = g + 2 * W + L;
    const fbD = r05(W / 2);
    const sfD = r05(L / 2);

    b.add({ id: "front-bottom", name: "Front bottom flap", parent: null, hinge: null, polygon: rect(xFront, -fbD, L, fbD), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front wall", parent: "front-bottom", hinge: [[xFront, 0], [xFront + L, 0]], polygon: rect(xFront, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "front-top", name: "Front top flap", parent: "front", hinge: [[xFront, H], [xFront + L, H]], polygon: rect(xFront, H, L, fbD), foldDeg: 90, role: "top", lift: 0.15 });

    b.add({ id: "side-a", name: "Side wall A", parent: "front", hinge: [[xFront, 0], [xFront, H]], polygon: rect(xSideA, 0, W, H), foldDeg: 90, role: "wall" });
    b.add({ id: "glue", name: "Glue flap", parent: "side-a", hinge: [[xSideA, 0], [xSideA, H]], polygon: rect(0, 0, g, H), foldDeg: 90, role: "glue", lift: 0.2 });
    b.add({ id: "side-a-top", name: "Side A top flap", parent: "side-a", hinge: [[xSideA, H], [xSideA + W, H]], polygon: rect(xSideA, H, W, sfD), foldDeg: 90, role: "top", lift: 0.3 });
    b.add({ id: "side-a-bottom", name: "Side A bottom flap", parent: "side-a", hinge: [[xSideA, 0], [xSideA + W, 0]], polygon: rect(xSideA, -sfD, W, sfD), foldDeg: 90, role: "bottom", lift: 0.15 });

    b.add({ id: "side-b", name: "Side wall B", parent: "front", hinge: [[xFront + L, 0], [xFront + L, H]], polygon: rect(xSideB, 0, W, H), foldDeg: 90, role: "wall" });
    b.add({ id: "side-b-top", name: "Side B top flap", parent: "side-b", hinge: [[xSideB, H], [xSideB + W, H]], polygon: rect(xSideB, H, W, sfD), foldDeg: 90, role: "top", lift: 0.2 });
    b.add({ id: "side-b-bottom", name: "Side B bottom flap", parent: "side-b", hinge: [[xSideB, 0], [xSideB + W, 0]], polygon: rect(xSideB, -sfD, W, sfD), foldDeg: 90, role: "bottom", lift: 0.25 });

    b.add({ id: "back", name: "Back wall", parent: "side-b", hinge: [[xSideB + W, 0], [xSideB + W, H]], polygon: rect(xBack, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back-top", name: "Back top flap", parent: "back", hinge: [[xBack, H], [xBack + L, H]], polygon: rect(xBack, H, L, fbD), foldDeg: 90, role: "top", lift: 0.25 });
    b.add({ id: "back-bottom", name: "Back bottom flap", parent: "back", hinge: [[xBack, 0], [xBack + L, 0]], polygon: rect(xBack, -fbD, L, fbD), foldDeg: 90, role: "bottom", lift: 0.35 });

    b.root("front-bottom");
  },
);

const autoLockBottom = defineStructure(
  {
    id: "auto-lock-bottom",
    name: "Auto-lock bottom carton",
    code: "DM-AUTO-LOCK-01",
    category: "tuck",
    blurb:
      "Tuck-top carton with a four-flap interlocking base that snaps open when the blank is squared up.",
    dims: {
      L: { label: "Length", min: 30, max: 500, default: 80 },
      W: { label: "Width", min: 20, max: 400, default: 50 },
      H: { label: "Height", min: 40, max: 500, default: 120 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350", "e-flute-white"],
  },
  ({ L, W, H }, b) => {
    const g = clamp(r05(W * 0.18), 8, 20);
    const xBack = g;
    const xSideA = g + L;
    const xFront = g + L + W;
    const xSideB = g + 2 * L + W;
    const fbD = clamp(r05(W * 0.5), 8, 50);
    const sfD = clamp(r05(W * 0.42), 8, 45);
    const tuckT = clamp(r05(W * 0.35), 8, 30);
    const tuckInset = Math.min(3, L * 0.06);
    const dustD = clamp(r05(W * 0.45), 6, 40);
    const dustCh = Math.min(dustD * 0.55, W * 0.18);

    b.add({ id: "back-bottom", name: "Back bottom lock", parent: null, hinge: null, polygon: rect(xBack, -fbD, L, fbD), foldDeg: 0, role: "bottom" });
    b.add({ id: "back", name: "Back wall", parent: "back-bottom", hinge: [[xBack, 0], [xBack + L, 0]], polygon: rect(xBack, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "side-a", name: "Side wall A", parent: "back", hinge: [[xSideA, 0], [xSideA, H]], polygon: rect(xSideA, 0, W, H), foldDeg: 90, role: "wall" });
    b.add({ id: "front", name: "Front wall", parent: "side-a", hinge: [[xFront, 0], [xFront, H]], polygon: rect(xFront, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "glue", name: "Glue flap", parent: "back", hinge: [[xBack, 0], [xBack, H]], polygon: rect(0, 0, g, H), foldDeg: 90, role: "glue", lift: 0.2 });
    b.add({ id: "side-b", name: "Side wall B", parent: "front", hinge: [[xFront + L, 0], [xFront + L, H]], polygon: rect(xSideB, 0, W, H), foldDeg: 90, role: "wall" });

    b.add({ id: "top", name: "Top lid", parent: "back", hinge: [[xBack, H], [xBack + L, H]], polygon: rect(xBack, H, L, W), foldDeg: 90, role: "lid", lift: 0.1 });
    b.add({
      id: "top-tuck",
      name: "Top tuck",
      parent: "top",
      hinge: [[xBack + tuckInset, H + W], [xBack + L - tuckInset, H + W]],
      polygon: rect(xBack + tuckInset, H + W, L - 2 * tuckInset, tuckT),
      foldDeg: 90,
      role: "tuck",
      lift: 0.2,
    });

    b.add({ id: "front-bottom", name: "Front bottom lock", parent: "front", hinge: [[xFront, 0], [xFront + L, 0]], polygon: rect(xFront, -fbD, L, fbD), foldDeg: 90, role: "bottom", lift: 0.15 });

    for (const side of [
      { id: "side-a", x: xSideA },
      { id: "side-b", x: xSideB },
    ]) {
      b.add({
        id: `${side.id}-bottom`,
        name: "Side bottom lock",
        parent: side.id,
        hinge: [[side.x, 0], [side.x + W, 0]],
        polygon: rect(side.x, -sfD, W, sfD),
        foldDeg: 90,
        role: "bottom",
        lift: side.id === "side-a" ? 0.25 : 0.35,
      });
      b.add({
        id: `${side.id}-dust-top`,
        name: "Top dust flap",
        parent: side.id,
        hinge: [[side.x, H], [side.x + W, H]],
        polygon: dustTop(side.x, side.x + W, H, dustD, dustCh),
        foldDeg: 90,
        role: "dust",
      });
    }

    b.root("back-bottom");
  },
);

const telescopeBox = defineStructure(
  {
    id: "telescope-box",
    name: "Telescope box",
    code: "FEFCO 0415",
    category: "tray",
    blurb:
      "Two-piece tray-and-lid set: a shallow base tray and a separate slightly larger lid that slides over it.",
    dims: {
      L: { label: "Length", min: 40, max: 600, default: 200 },
      W: { label: "Width", min: 30, max: 500, default: 150 },
      H: { label: "Height", min: 30, max: 300, default: 80 },
    },
    materials: ["e-flute-white", "e-flute-kraft", "f-flute", "sbs-350", "kraft-350", "b-flute"],
  },
  ({ L, W, H, board }, b) => {
    const hb = r05(H * 0.55);
    const hl = r05(H * 0.45);
    const clr = board.caliper + 0.4;
    const L2 = r05(L + 2 * clr);
    const W2 = r05(W + 2 * clr);

    b.add({ id: "base-bottom", name: "Base bottom", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "base-front", name: "Base front wall", parent: "base-bottom", hinge: [[0, 0], [L, 0]], polygon: rect(0, -hb, L, hb), foldDeg: 90, role: "wall" });
    b.add({ id: "base-back", name: "Base back wall", parent: "base-bottom", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, hb), foldDeg: 90, role: "wall" });
    b.add({ id: "base-left", name: "Base left wall", parent: "base-bottom", hinge: [[0, 0], [0, W]], polygon: rect(-hb, 0, hb, W), foldDeg: 90, role: "wall" });
    b.add({ id: "base-right", name: "Base right wall", parent: "base-bottom", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, hb, W), foldDeg: 90, role: "wall" });

    const xo = L + hb + 120 + hl;
    b.add({ id: "lid-top", name: "Lid top", parent: null, hinge: null, polygon: rect(xo, 0, L2, W2), foldDeg: 0, role: "lid" });
    b.add({ id: "lid-front", name: "Lid front wall", parent: "lid-top", hinge: [[xo, 0], [xo + L2, 0]], polygon: rect(xo, -hl, L2, hl), foldDeg: 90, role: "wall" });
    b.add({ id: "lid-back", name: "Lid back wall", parent: "lid-top", hinge: [[xo, W2], [xo + L2, W2]], polygon: rect(xo, W2, L2, hl), foldDeg: 90, role: "wall" });
    b.add({ id: "lid-left", name: "Lid left wall", parent: "lid-top", hinge: [[xo, 0], [xo, W2]], polygon: rect(xo - hl, 0, hl, W2), foldDeg: 90, role: "wall" });
    b.add({ id: "lid-right", name: "Lid right wall", parent: "lid-top", hinge: [[xo + L2, 0], [xo + L2, W2]], polygon: rect(xo + L2, 0, hl, W2), foldDeg: 90, role: "wall" });

    b.root("base-bottom");
    b.root("lid-top", { target: [L / 2, W / 2, hb + 0.3], flip: true });
  },
);

const drawerBox = defineStructure(
  {
    id: "drawer-box",
    name: "Drawer box",
    code: "DM-DRAWER-01",
    category: "tray",
    blurb:
      "Sleeve-and-tray set. The open-ended sleeve is folded flat; the telescoping tray slides in along the length.",
    dims: {
      L: { label: "Length", min: 40, max: 600, default: 180 },
      W: { label: "Width", min: 30, max: 400, default: 120 },
      H: { label: "Height", min: 20, max: 250, default: 60 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350", "e-flute-white", "f-flute"],
  },
  ({ L, W, H, board }, b) => {
    const c = board.caliper;
    const g = clamp(r05(W * 0.2), 8, 20);

    b.add({ id: "sleeve-top", name: "Sleeve top", parent: null, hinge: null, polygon: rect(0, H, L, W), foldDeg: 0, role: "top" });
    b.add({ id: "sleeve-left", name: "Sleeve wall (left)", parent: "sleeve-top", hinge: [[0, H], [L, H]], polygon: rect(0, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "sleeve-right", name: "Sleeve wall (right)", parent: "sleeve-top", hinge: [[0, H + W], [L, H + W]], polygon: rect(0, H + W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "sleeve-bottom", name: "Sleeve bottom", parent: "sleeve-right", hinge: [[0, 2 * H + W], [L, 2 * H + W]], polygon: rect(0, 2 * H + W, L, W), foldDeg: 90, role: "bottom" });
    b.add({ id: "sleeve-glue", name: "Sleeve glue flap", parent: "sleeve-bottom", hinge: [[0, 2 * H + 2 * W], [L, 2 * H + 2 * W]], polygon: rect(0, 2 * H + 2 * W, L, g), foldDeg: 90, role: "glue", lift: 0.25 });

    const Lin = Math.max(10, r05(L - 2 * c - 1));
    const Win = Math.max(10, r05(W - 2 * c - 1));
    const hIn = Math.max(5, r05(H - 2 * c - 0.5));
    const X0 = L + hIn + 100;
    const Y0 = hIn;

    b.add({ id: "tray-bottom", name: "Tray bottom", parent: null, hinge: null, polygon: rect(X0, Y0, Lin, Win), foldDeg: 0, role: "bottom" });
    b.add({ id: "tray-front", name: "Tray front wall", parent: "tray-bottom", hinge: [[X0, Y0], [X0 + Lin, Y0]], polygon: rect(X0, Y0 - hIn, Lin, hIn), foldDeg: 90, role: "wall" });
    b.add({ id: "tray-back", name: "Tray back wall", parent: "tray-bottom", hinge: [[X0, Y0 + Win], [X0 + Lin, Y0 + Win]], polygon: rect(X0, Y0 + Win, Lin, hIn), foldDeg: 90, role: "wall" });
    b.add({ id: "tray-left", name: "Tray left wall", parent: "tray-bottom", hinge: [[X0, Y0], [X0, Y0 + Win]], polygon: rect(X0 - hIn, Y0, hIn, Win), foldDeg: 90, role: "wall" });
    b.add({ id: "tray-right", name: "Tray right wall", parent: "tray-bottom", hinge: [[X0 + Lin, Y0], [X0 + Lin, Y0 + Win]], polygon: rect(X0 + Lin, Y0, hIn, Win), foldDeg: 90, role: "wall" });

    b.root("sleeve-top");
    b.root("tray-bottom", { target: [L / 2 + L * 0.3, H + W / 2, c + 0.2] });
  },
);

const cakeBox = defineStructure(
  {
    id: "cake-box",
    name: "Cake box",
    code: "DM-CAKE-01",
    category: "food",
    blurb:
      "One-piece bakery box with a hinged lid and three fold-down skirts. Rear-hinged so the lid opens away from the customer.",
    dims: {
      L: { label: "Length", min: 80, max: 600, default: 250 },
      W: { label: "Width", min: 80, max: 500, default: 200 },
      H: { label: "Height", min: 40, max: 400, default: 120 },
    },
    materials: ["e-flute-white", "e-flute-kraft", "f-flute", "kraft-350", "b-flute"],
  },
  ({ L, W, H }, b) => {
    const ls = clamp(r05(H * 0.4), 15, 80);

    b.add({ id: "bottom", name: "Bottom", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front wall", parent: "bottom", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back wall", parent: "bottom", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left wall", parent: "bottom", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right wall", parent: "bottom", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });

    const yLid = W + H;
    b.add({ id: "lid", name: "Lid", parent: "back", hinge: [[0, yLid], [L, yLid]], polygon: rect(0, yLid, L, W), foldDeg: 90, role: "lid", lift: 0.2 });
    b.add({ id: "lid-front", name: "Lid front skirt", parent: "lid", hinge: [[0, yLid + W], [L, yLid + W]], polygon: rect(0, yLid + W, L, ls), foldDeg: 90, role: "wall", lift: 0.3 });
    b.add({ id: "lid-left", name: "Lid left skirt", parent: "lid", hinge: [[0, yLid], [0, yLid + W]], polygon: rect(-ls, yLid, ls, W), foldDeg: 90, role: "wall", lift: 0.3 });
    b.add({ id: "lid-right", name: "Lid right skirt", parent: "lid", hinge: [[L, yLid], [L, yLid + W]], polygon: rect(L, yLid, ls, W), foldDeg: 90, role: "wall", lift: 0.3 });

    b.root("bottom");
  },
);

const pizzaBox = defineStructure(
  {
    id: "pizza-box",
    name: "Pizza box",
    code: "DM-PIZZA-01",
    category: "food",
    blurb:
      "Classic square-corner pizza box: one-piece blank with a hinged lid, front tuck and side dust flaps.",
    dims: {
      L: { label: "Length", min: 150, max: 700, default: 330 },
      W: { label: "Width", min: 150, max: 700, default: 330 },
      H: { label: "Height", min: 20, max: 150, default: 40 },
    },
    materials: ["e-flute-kraft", "e-flute-white", "f-flute", "b-flute"],
  },
  ({ L, W, H }, b) => {
    b.add({ id: "bottom", name: "Bottom", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front wall", parent: "bottom", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back wall", parent: "bottom", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left wall", parent: "bottom", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right wall", parent: "bottom", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });

    const yLid = W + H;
    const tuckH = r05(H * 0.9);
    const inset = Math.min(6, L * 0.04);
    b.add({ id: "lid", name: "Lid", parent: "back", hinge: [[0, yLid], [L, yLid]], polygon: rect(0, yLid, L, W), foldDeg: 90, role: "lid", lift: 0.2 });
    b.add({
      id: "lid-tuck",
      name: "Front tuck",
      parent: "lid",
      hinge: [[inset, yLid + W], [L - inset, yLid + W]],
      polygon: dustTop(inset, L - inset, yLid + W, tuckH, 0),
      foldDeg: 90,
      role: "tuck",
      lift: 0.25,
    });
    b.add({
      id: "lid-dust-left",
      name: "Lid dust flap (left)",
      parent: "lid",
      hinge: [[0, yLid], [0, yLid + W]],
      polygon: [
        [0, yLid],
        [0, yLid + W],
        [-tuckH, yLid + W - 8],
        [-tuckH, yLid + 8],
      ],
      foldDeg: 90,
      role: "dust",
      lift: 0.25,
    });
    b.add({
      id: "lid-dust-right",
      name: "Lid dust flap (right)",
      parent: "lid",
      hinge: [[L, yLid], [L, yLid + W]],
      polygon: [
        [L, yLid],
        [L + tuckH, yLid + 8],
        [L + tuckH, yLid + W - 8],
        [L, yLid + W],
      ],
      foldDeg: 90,
      role: "dust",
      lift: 0.25,
    });

    b.root("bottom");
  },
);

const straightTuckEnd = defineStructure(
  {
    id: "straight-tuck-end",
    name: "Straight tuck end",
    code: "ECMA A20.20.03.03",
    category: "tuck",
    blurb:
      "Folding carton whose top and bottom tuck lids both hinge from the front wall, so it opens from one side like a book.",
    dims: {
      L: { label: "Length", min: 20, max: 400, default: 90 },
      W: { label: "Width", min: 12, max: 300, default: 60 },
      H: { label: "Height", min: 20, max: 500, default: 150 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350", "e-flute-white"],
  },
  ({ L, W, H }, b) => {
    const g = clamp(r05(W * 0.25), 8, 20);
    const xBack = g;
    const xSideA = g + L;
    const xFront = g + L + W;
    const xSideB = g + 2 * L + W;
    const tuckT = clamp(r05(W * 0.35), 8, 30);
    const tuckInset = Math.min(3, L * 0.06);
    const dustD = clamp(r05(W * 0.45), 6, 40);
    const dustCh = Math.min(dustD * 0.55, W * 0.18);

    b.add({ id: "bottom", name: "Bottom lid", parent: null, hinge: null, polygon: rect(xFront, -W, L, W), foldDeg: 0, role: "bottom" });
    b.add({
      id: "bottom-tuck",
      name: "Bottom tuck",
      parent: "bottom",
      hinge: [[xFront + tuckInset, -W], [xFront + L - tuckInset, -W]],
      polygon: rect(xFront + tuckInset, -W - tuckT, L - 2 * tuckInset, tuckT),
      foldDeg: 90,
      role: "tuck",
      lift: 0.15,
    });

    b.add({ id: "front", name: "Front wall", parent: "bottom", hinge: [[xFront, 0], [xFront + L, 0]], polygon: rect(xFront, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "side-a", name: "Side wall A", parent: "front", hinge: [[xFront, 0], [xFront, H]], polygon: rect(xSideA, 0, W, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back wall", parent: "side-a", hinge: [[xSideA, 0], [xSideA, H]], polygon: rect(xBack, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "glue", name: "Glue flap", parent: "back", hinge: [[xBack, 0], [xBack, H]], polygon: rect(0, 0, g, H), foldDeg: 90, role: "glue", lift: 0.2 });
    b.add({ id: "side-b", name: "Side wall B", parent: "front", hinge: [[xFront + L, 0], [xFront + L, H]], polygon: rect(xSideB, 0, W, H), foldDeg: 90, role: "wall" });

    b.add({ id: "top", name: "Top lid", parent: "front", hinge: [[xFront, H], [xFront + L, H]], polygon: rect(xFront, H, L, W), foldDeg: 90, role: "lid", lift: 0.1 });
    b.add({
      id: "top-tuck",
      name: "Top tuck",
      parent: "top",
      hinge: [[xFront + tuckInset, H + W], [xFront + L - tuckInset, H + W]],
      polygon: rect(xFront + tuckInset, H + W, L - 2 * tuckInset, tuckT),
      foldDeg: 90,
      role: "tuck",
      lift: 0.2,
    });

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

    b.root("bottom");
  },
);

const paperSleeve = defineStructure(
  {
    id: "paper-sleeve",
    name: "Paper sleeve",
    code: "DM-SLEEVE-01",
    category: "sleeve",
    blurb:
      "Open-ended tubular sleeve that wraps a product, a tray or a stack of cards. One glue joint, two visible faces, no closing flaps.",
    dims: {
      L: { label: "Length", min: 30, max: 600, default: 120 },
      W: { label: "Width", min: 20, max: 400, default: 80 },
      H: { label: "Height", min: 10, max: 200, default: 30 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350", "e-flute-white"],
  },
  ({ L, W, H }, b) => {
    const g = clamp(r05(W * 0.2), 8, 20);
    b.add({ id: "sleeve-top", name: "Sleeve top", parent: null, hinge: null, polygon: rect(0, H, L, W), foldDeg: 0, role: "top" });
    b.add({ id: "sleeve-left", name: "Sleeve wall (left)", parent: "sleeve-top", hinge: [[0, H], [L, H]], polygon: rect(0, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "sleeve-right", name: "Sleeve wall (right)", parent: "sleeve-top", hinge: [[0, H + W], [L, H + W]], polygon: rect(0, H + W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "sleeve-bottom", name: "Sleeve bottom", parent: "sleeve-right", hinge: [[0, 2 * H + W], [L, 2 * H + W]], polygon: rect(0, 2 * H + W, L, W), foldDeg: 90, role: "bottom" });
    b.add({ id: "glue", name: "Glue flap", parent: "sleeve-bottom", hinge: [[0, 2 * H + 2 * W], [L, 2 * H + 2 * W]], polygon: rect(0, 2 * H + 2 * W, L, g), foldDeg: 90, role: "glue", lift: 0.25 });
    b.root("sleeve-top");
  },
);

const bellyBand = defineStructure(
  {
    id: "belly-band",
    name: "Belly band",
    code: "DM-BAND-01",
    category: "sleeve",
    blurb:
      "Open band that wraps around a box or gift to carry a printed message. Uses a single glue overlap at the back and has no top or bottom.",
    dims: {
      L: { label: "Length", min: 30, max: 600, default: 140 },
      W: { label: "Width", min: 20, max: 400, default: 90 },
      H: { label: "Band height", min: 10, max: 200, default: 35 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350", "e-flute-white"],
  },
  ({ L, W, H }, b) => {
    const g = clamp(r05(L * 0.12), 8, 25);
    b.add({ id: "front", name: "Band front", parent: null, hinge: null, polygon: rect(0, 0, L, H), foldDeg: 0, role: "wall" });
    b.add({ id: "side-a", name: "Band side A", parent: "front", hinge: [[L, 0], [L, H]], polygon: rect(L, 0, W, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Band back", parent: "side-a", hinge: [[L + W, 0], [L + W, H]], polygon: rect(L + W, 0, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "side-b", name: "Band side B", parent: "back", hinge: [[2 * L + W, 0], [2 * L + W, H]], polygon: rect(2 * L + W, 0, W, H), foldDeg: 90, role: "wall" });
    b.add({ id: "glue", name: "Glue tab", parent: "side-b", hinge: [[2 * L + 2 * W, 0], [2 * L + 2 * W, H]], polygon: rect(2 * L + 2 * W, 0, g, H), foldDeg: 90, role: "glue", lift: 0.2 });
    b.root("front");
  },
);

const counterDisplay = defineStructure(
  {
    id: "counter-display",
    name: "Counter display unit",
    code: "DM-CDISP-01",
    category: "display",
    blurb:
      "Open-front counter display that folds up from one flat blank: a low front lip, tall back with a fold-down header, and full-height sides.",
    dims: {
      L: { label: "Length", min: 60, max: 600, default: 180 },
      W: { label: "Depth", min: 60, max: 500, default: 120 },
      H: { label: "Back height", min: 80, max: 600, default: 180 },
    },
    materials: ["e-flute-white", "e-flute-kraft", "f-flute", "sbs-350", "b-flute", "kraft-350"],
  },
  ({ L, W, H }, b) => {
    const hFront = clamp(r05(H * 0.22), 15, 80);
    const hSide = clamp(r05(H * 0.5), 25, 400);
    const hHeader = clamp(r05(H * 0.18), 15, 80);
    b.add({ id: "base", name: "Base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front lip", parent: "base", hinge: [[0, 0], [L, 0]], polygon: rect(0, -hFront, L, hFront), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back panel", parent: "base", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left wall", parent: "base", hinge: [[0, 0], [0, W]], polygon: rect(-hSide, 0, hSide, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right wall", parent: "base", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, hSide, W), foldDeg: 90, role: "wall" });
    b.add({ id: "header", name: "Header canopy", parent: "back", hinge: [[0, W + H], [L, W + H]], polygon: rect(0, W + H, L, hHeader), foldDeg: 90, role: "flap", lift: 0.2 });
    b.root("base");
  },
);

const shelfTray = defineStructure(
  {
    id: "shelf-tray",
    name: "Shelf display tray",
    code: "DM-SHELF-01",
    category: "display",
    blurb:
      "Wide shelf-ready tray with a tall back riser, low front lip and tapered side walls so products sit angled toward the shopper.",
    dims: {
      L: { label: "Length", min: 100, max: 800, default: 240 },
      W: { label: "Depth", min: 80, max: 600, default: 150 },
      H: { label: "Back height", min: 40, max: 400, default: 110 },
    },
    materials: ["e-flute-white", "e-flute-kraft", "f-flute", "b-flute", "kraft-350"],
  },
  ({ L, W, H }, b) => {
    const hFront = clamp(r05(H * 0.25), 20, 70);
    const hSide = clamp(r05(H * 0.7), 30, 300);
    const taper = r05(W * 0.18);
    const sideL: Vec2[] = [
      [0, 0],
      [0, W],
      [-hSide, W - taper],
      [-hSide, taper],
    ];
    const sideR: Vec2[] = [
      [L, 0],
      [L + hSide, taper],
      [L + hSide, W - taper],
      [L, W],
    ];
    b.add({ id: "base", name: "Base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "back", name: "Back riser", parent: "base", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "front", name: "Front lip", parent: "base", hinge: [[0, 0], [L, 0]], polygon: rect(0, -hFront, L, hFront), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left tapered wall", parent: "base", hinge: [[0, 0], [0, W]], polygon: sideL, foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right tapered wall", parent: "base", hinge: [[L, 0], [L, W]], polygon: sideR, foldDeg: 90, role: "wall" });
    b.root("base");
  },
);

const paperBag = defineStructure(
  {
    id: "paper-bag",
    name: "Paper bag",
    code: "DM-BAG-01",
    category: "bag",
    blurb:
      "Open-top carrier bag with a square bottom and two side gussets that fold flat for storage and open out to hold the contents.",
    dims: {
      L: { label: "Width", min: 60, max: 600, default: 200 },
      W: { label: "Gusset depth", min: 30, max: 400, default: 100 },
      H: { label: "Height", min: 80, max: 700, default: 280 },
    },
    materials: ["kraft-350", "sbs-350", "fbb-400", "e-flute-kraft", "e-flute-white"],
  },
  ({ L, W, H }, b) => {
    b.add({ id: "bottom", name: "Bottom", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front panel", parent: "bottom", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back panel", parent: "bottom", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left gusset", parent: "bottom", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right gusset", parent: "bottom", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });
    b.root("bottom");
  },
);

const foldTopBag = defineStructure(
  {
    id: "fold-top-bag",
    name: "Fold-over top bag",
    code: "DM-BAG-02",
    category: "bag",
    blurb:
      "Gusseted paper bag with an attached fold-over flap that closes the top and doubles as a print panel for bakery and gift items.",
    dims: {
      L: { label: "Width", min: 60, max: 600, default: 180 },
      W: { label: "Gusset depth", min: 30, max: 400, default: 90 },
      H: { label: "Height", min: 80, max: 700, default: 240 },
    },
    materials: ["kraft-350", "sbs-350", "fbb-400", "e-flute-kraft", "e-flute-white"],
  },
  ({ L, W, H }, b) => {
    const flap = clamp(r05(W * 0.9), 30, 150);
    b.add({ id: "bottom", name: "Bottom", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front panel", parent: "bottom", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back panel", parent: "bottom", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left gusset", parent: "bottom", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right gusset", parent: "bottom", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "top-flap", name: "Fold-over flap", parent: "back", hinge: [[0, W + H], [L, W + H]], polygon: rect(0, W + H, L, flap), foldDeg: 90, role: "lid", lift: 0.15 });
    b.root("bottom");
  },
);

const greetingCard = defineStructure(
  {
    id: "greeting-card",
    name: "Greeting card",
    code: "DM-CARD-01",
    category: "card",
    blurb:
      "Bi-fold card blank with one scored spine. Print the outside pair on one face, the inside pair on the other, and fold once.",
    dims: {
      L: { label: "Inside width", min: 40, max: 400, default: 148 },
      W: { label: "Card height", min: 40, max: 400, default: 105 },
      H: { label: "Cover width", min: 40, max: 400, default: 148 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350"],
  },
  ({ L, W, H }, b) => {
    b.add({ id: "inside", name: "Inside panel", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "cover", name: "Front cover", parent: "inside", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 180, role: "flap", lift: 0.05 });
    b.root("inside");
  },
);

const postcard = defineStructure(
  {
    id: "postcard",
    name: "Postcard",
    code: "DM-POST-01",
    category: "card",
    blurb: "Single flat card blank for postcards, inserts and backing cards. Artwork is trimmed straight from the panel edge.",
    dims: {
      L: { label: "Width", min: 40, max: 500, default: 148 },
      W: { label: "Height", min: 40, max: 500, default: 105 },
      H: { label: "Thickness", min: 0.2, max: 4, default: 0.4 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350"],
  },
  ({ L, W }, b) => {
    b.add({ id: "card", name: "Card", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "flap" });
    b.root("card");
  },
);

const rigidTray = defineStructure(
  {
    id: "rigid-tray",
    name: "Rigid-style tray",
    code: "DM-RIGID-01",
    category: "rigid",
    blurb:
      "Single-wall tray with four corner flaps that fold in and lock the walls square, giving the crisp look of a rigid box base.",
    dims: {
      L: { label: "Length", min: 40, max: 600, default: 180 },
      W: { label: "Width", min: 40, max: 500, default: 130 },
      H: { label: "Wall height", min: 15, max: 200, default: 40 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350"],
  },
  ({ L, W, H }, b) => {
    b.add({ id: "base", name: "Base", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front wall", parent: "base", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back wall", parent: "base", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left wall", parent: "base", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right wall", parent: "base", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "front-corner-left", name: "Front left corner", parent: "front", hinge: [[0, -H], [0, 0]], polygon: rect(-H, -H, H, H), foldDeg: 90, role: "flap", lift: 0.1 });
    b.add({ id: "front-corner-right", name: "Front right corner", parent: "front", hinge: [[L, -H], [L, 0]], polygon: rect(L, -H, H, H), foldDeg: 90, role: "flap", lift: 0.1 });
    b.add({ id: "back-corner-left", name: "Back left corner", parent: "back", hinge: [[0, W], [0, W + H]], polygon: rect(-H, W, H, H), foldDeg: 90, role: "flap", lift: 0.15 });
    b.add({ id: "back-corner-right", name: "Back right corner", parent: "back", hinge: [[L, W], [L, W + H]], polygon: rect(L, W, H, H), foldDeg: 90, role: "flap", lift: 0.15 });
    b.root("base");
  },
);

const bottleCarrier = defineStructure(
  {
    id: "bottle-carrier",
    name: "Bottle carrier",
    code: "DM-CARRIER-01",
    category: "carrier",
    blurb:
      "Open-top tote with tall front and back panels that act as built-in handles and low side walls that keep bottles from sliding out.",
    dims: {
      L: { label: "Length", min: 60, max: 500, default: 160 },
      W: { label: "Width", min: 40, max: 300, default: 110 },
      H: { label: "Handle height", min: 80, max: 500, default: 200 },
    },
    materials: ["e-flute-white", "e-flute-kraft", "f-flute", "kraft-350", "sbs-350"],
  },
  ({ L, W, H }, b) => {
    const hLow = clamp(r05(H * 0.45), 20, H * 0.6);
    b.add({ id: "bottom", name: "Bottom", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front carry panel", parent: "bottom", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back carry panel", parent: "bottom", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left wall", parent: "bottom", hinge: [[0, 0], [0, W]], polygon: rect(-hLow, 0, hLow, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right wall", parent: "bottom", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, hLow, W), foldDeg: 90, role: "wall" });
    b.root("bottom");
  },
);

const gableBox = defineStructure(
  {
    id: "gable-box",
    name: "Gable box",
    code: "DM-GABLE-01",
    category: "carrier",
    blurb:
      "Carry box with a pitched roof formed by two tapered panels that meet at the centre, plus twin handle flaps that fold up to lock them together.",
    dims: {
      L: { label: "Width", min: 60, max: 500, default: 140 },
      W: { label: "Depth", min: 50, max: 400, default: 100 },
      H: { label: "Wall height", min: 50, max: 400, default: 110 },
    },
    materials: ["e-flute-white", "e-flute-kraft", "sbs-350", "fbb-400", "kraft-350", "f-flute"],
  },
  ({ L, W, H }, b) => {
    const half = r05(W / 2);
    const hh = clamp(r05(H * 0.35), 20, 70);
    const inset = Math.min(20, L * 0.15);
    b.add({ id: "bottom", name: "Bottom", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front wall", parent: "bottom", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back wall", parent: "bottom", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left wall", parent: "bottom", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right wall", parent: "bottom", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({
      id: "roof-front",
      name: "Front roof panel",
      parent: "front",
      hinge: [[0, -H], [L, -H]],
      polygon: [
        [0, -H],
        [inset, -H - half],
        [L - inset, -H - half],
        [L, -H],
      ],
      foldDeg: 90,
      role: "lid",
      lift: 0.1,
    });
    b.add({
      id: "roof-back",
      name: "Back roof panel",
      parent: "back",
      hinge: [[0, W + H], [L, W + H]],
      polygon: [
        [0, W + H],
        [L, W + H],
        [L - inset, W + H + half],
        [inset, W + H + half],
      ],
      foldDeg: 90,
      role: "lid",
      lift: 0.1,
    });
    b.add({
      id: "handle-front",
      name: "Front handle flap",
      parent: "roof-front",
      hinge: [[inset, -H - half], [L - inset, -H - half]],
      polygon: rect(inset, -H - half - hh, L - 2 * inset, hh),
      foldDeg: 90,
      role: "flap",
      lift: 0.2,
    });
    b.add({
      id: "handle-back",
      name: "Back handle flap",
      parent: "roof-back",
      hinge: [[inset, W + H + half], [L - inset, W + H + half]],
      polygon: rect(inset, W + H + half, L - 2 * inset, hh),
      foldDeg: 90,
      role: "flap",
      lift: 0.15,
    });
    b.root("bottom");
  },
);

const hangingBox = defineStructure(
  {
    id: "hanging-box",
    name: "Hanging box",
    code: "DM-HANG-01",
    category: "merchandise",
    blurb:
      "Tuck-lid retail carton with a long front header flap that folds down from the lid, giving shelf-peg and counter displays a wider print face.",
    dims: {
      L: { label: "Width", min: 30, max: 300, default: 100 },
      W: { label: "Depth", min: 20, max: 200, default: 40 },
      H: { label: "Box height", min: 50, max: 400, default: 140 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350"],
  },
  ({ L, W, H }, b) => {
    const hHeader = clamp(r05(H * 0.7), 30, 140);
    b.add({ id: "bottom", name: "Bottom", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "front", name: "Front wall", parent: "bottom", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "back", name: "Back wall", parent: "bottom", hinge: [[0, W], [L, W]], polygon: rect(0, W, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "left", name: "Left wall", parent: "bottom", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "right", name: "Right wall", parent: "bottom", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "lid", name: "Top lid", parent: "back", hinge: [[0, W + H], [L, W + H]], polygon: rect(0, W + H, L, W), foldDeg: 90, role: "lid", lift: 0.1 });
    b.add({ id: "header", name: "Header flap", parent: "lid", hinge: [[0, W + H + W], [L, W + H + W]], polygon: rect(0, W + H + W, L, hHeader), foldDeg: 90, role: "flap", lift: 0.2 });
    b.root("bottom");
  },
);

const documentFolder = defineStructure(
  {
    id: "document-folder",
    name: "Document folder",
    code: "DM-FOLDER-01",
    category: "folder",
    blurb:
      "Gusseted wallet folder: back and front covers joined by three gusset walls so paperwork, samples and booklets slide in from the open top edge.",
    dims: {
      L: { label: "Folder width", min: 100, max: 600, default: 230 },
      W: { label: "Folder height", min: 100, max: 600, default: 310 },
      H: { label: "Gusset depth", min: 3, max: 40, default: 12 },
    },
    materials: ["sbs-350", "fbb-400", "sbs-300", "kraft-350"],
  },
  ({ L, W, H }, b) => {
    b.add({ id: "back-cover", name: "Back cover", parent: null, hinge: null, polygon: rect(0, 0, L, W), foldDeg: 0, role: "bottom" });
    b.add({ id: "gusset-bottom", name: "Bottom gusset", parent: "back-cover", hinge: [[0, 0], [L, 0]], polygon: rect(0, -H, L, H), foldDeg: 90, role: "wall" });
    b.add({ id: "front-cover", name: "Front cover", parent: "gusset-bottom", hinge: [[0, -H], [L, -H]], polygon: rect(0, -H - W, L, W), foldDeg: 90, role: "lid", lift: 0.15 });
    b.add({ id: "gusset-left", name: "Left gusset", parent: "back-cover", hinge: [[0, 0], [0, W]], polygon: rect(-H, 0, H, W), foldDeg: 90, role: "wall" });
    b.add({ id: "gusset-right", name: "Right gusset", parent: "back-cover", hinge: [[L, 0], [L, W]], polygon: rect(L, 0, H, W), foldDeg: 90, role: "wall" });
    b.root("back-cover");
  },
);

export const STRUCTURES: StructureDef[] = [
  reverseTuckEnd,
  straightTuckEnd,
  paperSleeve,
  bellyBand,
  mailerBox,
  shippingBox,
  autoLockBottom,
  telescopeBox,
  drawerBox,
  counterDisplay,
  shelfTray,
  cakeBox,
  pizzaBox,
  paperBag,
  foldTopBag,
  greetingCard,
  postcard,
  rigidTray,
  bottleCarrier,
  gableBox,
  hangingBox,
  documentFolder,
  ...FAMILY_STRUCTURES,
  ...CARTONS_STRUCTURES,
  ...SHAPES_STRUCTURES,
  ...FOOD_STRUCTURES,
  ...CORRUGATED_STRUCTURES,
  ...RIGID_STRUCTURES,
  ...CONTAINER_STRUCTURES,
];

const STRUCTURE_MAP = new Map(STRUCTURES.map((s) => [s.id, s]));

export function getStructure(id: string): StructureDef | undefined {
  return STRUCTURE_MAP.get(id);
}

export function defaultDieline(structure: StructureDef, boardId = structure.materials[0]) {
  const { L, W, H } = structure.dims;
  return structure.build({
    L: L.default,
    W: W.default,
    H: H.default,
    board: boardFor(structure, boardId),
  });
}

function boardFor(structure: StructureDef, boardId: string) {
  const id = structure.materials.includes(boardId) ? boardId : structure.materials[0];
  return getBoard(id);
}
